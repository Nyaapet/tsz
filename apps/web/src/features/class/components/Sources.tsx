"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type {
  ClassSource,
  SourceEdit,
  ClassSources,
  ClassTarget
} from "@tsz/types";
import { randomUuid } from "@tsz/shared";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import {
  Heart,
  Bookmark,
  Coins,
  Plus,
  Ellipsis,
  ArrowLeft,
  BookOpen,
  ListChecks
} from "@/icons";
import { Pager, panelClass } from "@/features/shell/Page";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { PlanSourcePicker } from "@/features/task/components/PlanSourcePicker";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { WordListDetail } from "@/features/wordlist/components/WordListDetail";
import { useWordlistInteractions } from "@/features/wordlist/hooks/useWordlistInteractions";
import { WordlistInteractions } from "@/features/wordlist/components/WordlistInteractions";
import { Units } from "./Members";
import {
  type ClassContext,
  useDrilldownAccess,
  type Filters,
  Search,
  ClassEmptyState,
  Load,
  Blank,
  Problem,
  Range,
  hint,
  useRefresh,
  loadOptions,
  httpStatus
} from "./classroom-ui";

export type Selection = {
  id: string;
  name: string;
  author_name?: string;
  is_private?: boolean;
  item_count?: number;
  custom_count?: number;
  available?: boolean;
};
export function ChooseSources({
  userId,
  existing,
  limit,
  confirm,
  close
}: {
  userId: string;
  existing: string[];
  limit: number;
  confirm: (items: Selection[]) => void;
  close: () => void;
}) {
  const t = useWebText(webClass);
  return (
    <PlanSourcePicker
      userId={userId}
      selected={[]}
      teaching={{
        existing,
        limit,
        hint: t("webClass:limit", { n: limit }),
        disabledReason: (w) => {
          if (existing.includes(w.id)) return t("webClass:already");
          if (
            !w.item_count ||
            !(
              w.state === "published" ||
              (w.owner_user_id === userId && w.state === "draft")
            )
          )
            return t("webClass:unshareable");
        }
      }}
      onConfirm={(items) =>
        confirm(
          items.map(({ wordlist: w }) => ({
            id: w.id,
            name: w.name,
            author_name: w.owner_name,
            is_private: w.state !== "published",
            item_count: w.item_count
          }))
        )
      }
      onClose={close}
    />
  );
}

type Edit = {
  input: SourceEdit;
  names: string[];
  removed?: ClassSource;
  retainedPrivate: number;
};
const size = 12;
export function Sources({
  room,
  userId,
  filters: f
}: ClassContext & { filters: Filters }) {
  const [sourceId, setSourceId] = useState(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("source")
  );
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("source") === sourceId) return;
    url.searchParams.set("tab", "sources");
    if (sourceId) url.searchParams.set("source", sourceId);
    else url.searchParams.delete("source");
    window.history.replaceState(null, "", url);
  }, [sourceId]);
  const t = useWebText(webClass);
  const [picker, pick] = useState<ClassSources>();
  const [edit, setEdit] = useState<Edit>();
  const query = useQuery({
    queryKey: ["teacher-classes", userId, "sources", room.id],
    queryFn: ({ signal }) => api.teacherClasses.sources(room.id, { signal }),
    ...loadOptions
  });
  const { data } = query;
  // 仅从当前班级授权的完整列表恢复，避免搜索条件或分页遮住目标。
  const view = sourceId
    ? data?.items.find((w) => w.id === sourceId && w.available)
    : undefined;
  if (sourceId !== null && query.isSuccess && !query.isFetching && !view)
    setSourceId(null);
  const empty = query.isSuccess && query.data.items.length === 0;
  const loadingEmpty = query.isPending && room.wordlist_count === 0;
  const { page, setPage } = f;
  useEffect(() => {
    if (empty && page > 1) setPage(1);
  }, [empty, page, setPage]);
  const found =
    data?.items.filter((w) =>
      w.name.toLocaleLowerCase().includes(f.q.toLocaleLowerCase())
    ) ?? [];
  const current = found.slice((f.page - 1) * size, f.page * size);
  const social = useWordlistInteractions(
    (view ? [view] : current)
      .filter((w) => w.available && !w.is_private && w.interaction)
      .map((w) => w.id)
  );
  const previous = useRef({ scroll: 0, id: "" });
  function close() {
    setSourceId(null);
    requestAnimationFrame(() => {
      document
        .getElementById("source-" + previous.current.id)
        ?.focus({ preventScroll: true });
      if (window.scrollY !== previous.current.scroll)
        window.scrollTo(0, previous.current.scroll);
    });
  }
  if (view && !query.isError)
    return (
      <SourceView
        room={room}
        userId={userId}
        source={view}
        close={close}
        social={social}
      />
    );
  function update(
    data: ClassSources,
    addition: Selection[],
    removed?: ClassSource,
    sync?: ClassSource
  ) {
    const ids = data.items.filter((w) => w.id !== removed?.id).map((w) => w.id);
    setEdit({
      retainedPrivate: data.items.filter(
        (w) => w.is_private && w.id !== sync?.id && w.id !== removed?.id
      ).length,
      input: {
        wordlist_ids: [...ids, ...addition.map((w) => w.id)],
        revision: data.revision,
        refresh_ids: sync ? [sync.id] : []
      },
      names: removed
        ? [removed.name]
        : sync
          ? [sync.name]
          : addition.map((w) => w.name),
      removed
    });
    pick(undefined);
  }
  const add = (
    <Button
      type="button"
      className={cn("max-w-full", !empty && "ml-auto")}
      disabled={!data || query.isError || data.items.length >= 100}
      onClick={() => pick(data)}
    >
      <Plus aria-hidden className="size-4" />
      {t("webClass:add")}
    </Button>
  );
  return (
    <>
      {!empty && !loadingEmpty && (
        <Search
          filters={f}
          label={t("webClass:source_query")}
          actions={
            <>
              {data && data.revision > 0 && data.items.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={query.isError}
                  onClick={() => update(data, [])}
                >
                  {t("webClass:starter_check")}
                </Button>
              )}
              {add}
            </>
          }
          compact
        />
      )}
      {!query.isError && data && data.items.length >= 100 && (
        <p className={hint}>{t("webClass:max_sources")}</p>
      )}
      {query.isError || !data || f.waiting ? (
        <Load
          classScope
          query={query}
          waiting={f.waiting}
          compact={!f.waiting}
        />
      ) : (
        <>
          {empty ? (
            <ClassEmptyState title={t("webClass:no_sources")}>
              {add}
            </ClassEmptyState>
          ) : !current.length ? (
            <Blank filters={f} label={t("webClass:no_sources")} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {current.map((w) => (
                <li
                  key={w.id}
                  className={cn(
                    panelClass,
                    "relative flex min-w-0 flex-col gap-1 rounded-2xl p-4 transition-shadow focus-within:ring-2 focus-within:ring-primary sm:p-5",
                    w.available && "hover:shadow-md"
                  )}
                >
                  <div className="flex items-start gap-2">
                    <h3 className="min-w-0 text-lg font-semibold leading-7 tracking-tight">
                      {w.available ? (
                        <button
                          id={"source-" + w.id}
                          type="button"
                          title={w.name}
                          className="line-clamp-2 text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl hover:text-primary"
                          onClick={() => {
                            previous.current = {
                              id: w.id,
                              scroll: window.scrollY
                            };
                            setSourceId(w.id);
                          }}
                        >
                          {w.name}
                        </button>
                      ) : (
                        w.name
                      )}
                    </h3>
                    {w.available && w.custom_count > 0 && (
                      <span className="mt-0.5 shrink-0 rounded-md bg-primary-muted px-2 py-1 text-xs font-medium text-primary">
                        {t("webClass:custom_tag")}
                      </span>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="relative -mr-2 -my-2 ml-auto size-11 shrink-0"
                          aria-label={t("webClass:source_actions")}
                        >
                          <Ellipsis aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {w.changed && (
                          <DropdownMenuItem
                            onSelect={() => update(data, [], undefined, w)}
                          >
                            {t("webClass:sync")}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          className="text-danger"
                          onSelect={() => update(data, [], w)}
                        >
                          {t("webClass:drop")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {w.available ? (
                    <>
                      <SourceByline source={w} />
                      {w.changed && (
                        <p className={hint}>{t("webClass:sync_notice")}</p>
                      )}
                      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 pt-2">
                        <div className="space-y-2 text-sm tabular-nums text-foreground-muted">
                          <p className="flex items-center gap-2">
                            <BookOpen className="size-4" aria-hidden />
                            {t("webClass:words")} {w.item_count}
                          </p>
                          <p className="flex items-center gap-2">
                            <ListChecks className="size-4" aria-hidden />
                            <Range
                              min={w.min_questions}
                              max={w.max_questions}
                            />
                          </p>
                        </div>
                        <Social source={w} social={social} />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-danger">
                      {t("webClass:unavailable_source")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!empty && (
            <Pager
              page={page}
              total={Math.ceil(found.length / size)}
              onChange={setPage}
            />
          )}
          {picker && (
            <ChooseSources
              userId={userId}
              existing={picker.items.map((w) => w.id)}
              limit={100 - picker.items.length}
              confirm={(items) => update(picker, items)}
              close={() => pick(undefined)}
            />
          )}
          {edit && (
            <SourceConfirmation
              room={room}
              userId={userId}
              edit={edit}
              close={() => setEdit(undefined)}
              saved={() => {
                if (edit.removed && current.length === 1 && f.page > 1)
                  f.setPage(f.page - 1);
                if (!edit.removed && !edit.input.refresh_ids.length)
                  f.change("");
                setEdit(undefined);
              }}
            />
          )}
        </>
      )}
    </>
  );
}
type SocialData = ReturnType<typeof useWordlistInteractions>;
function SourceByline({ source: w }: { source: ClassSource }) {
  const t = useWebText(webClass);
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-foreground-muted">
      <span className="min-w-0 break-words">
        {t("webClass:source_author", { name: w.author_name })}
      </span>
      <span
        className={cn(
          "rounded-md px-2 py-0.5 text-xs font-medium",
          w.is_private
            ? "bg-foreground text-background"
            : "bg-primary text-white"
        )}
      >
        {t(w.is_private ? "webClass:private" : "webClass:public")}
      </span>
    </p>
  );
}
function Social({
  source: w,
  social: { stats, states, tips }
}: {
  source: ClassSource;
  social: SocialData;
}) {
  const t = useWebText(webClass);
  if (!w.available || w.is_private) return null;
  const kind = w.interaction;
  const state = states.data?.items.find((i) => i.wordlist_id === w.id);
  return (
    <div className="relative flex items-center gap-3 text-sm tabular-nums text-foreground-muted">
      {kind === "public" || kind === "own" || kind === "platform" ? (
        <WordlistInteractions
          list={{ id: w.id, owner_name: w.author_name, interaction: kind }}
          stats={
            stats.data?.items.find((i) => i.wordlist_id === w.id) ?? {
              ...w,
              wordlist_id: w.id
            }
          }
          state={state}
          tipState={tips.data?.items.find((i) => i.wordlist_id === w.id)}
          tipFailed={tips.isError}
          failed={states.isError || (states.isSuccess && !state)}
          onRetry={() => {
            void stats.refetch();
            void states.refetch();
            void tips.refetch();
          }}
        />
      ) : (
        <>
          <Heart className="size-4" aria-label={t("webClass:likes")} />
          {w.like_count}
          <Coins className="size-4" aria-label={t("webClass:coins")} />
          {w.tip_amount}
          <Bookmark className="size-4" aria-label={t("webClass:favourites")} />
          {w.favorite_count}
        </>
      )}
    </div>
  );
}
function SourceItemsError({
  error,
  refetch,
  userId,
  classId,
  close
}: {
  error: unknown;
  refetch: () => Promise<unknown>;
  userId: string;
  classId: string;
  close: () => void;
}) {
  useDrilldownAccess(error, userId, classId, close);
  return <Load query={{ error, refetch }} />;
}

function SourceView({
  room,
  userId,
  source,
  close,
  social
}: ClassContext & {
  source: ClassSource;
  close: () => void;
  social: SocialData;
}) {
  const [show, setShow] = useState(false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus();
    back.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  const t = useWebText(webClass);
  const q = useQuery({
    queryKey: ["teacher-classes", userId, "source", room.id, source.id],
    queryFn: ({ signal }) =>
      api.teacherClasses.source(room.id, source.id, { signal }),
    ...loadOptions,
    gcTime: 0
  });
  useDrilldownAccess(q.error, userId, room.id, close);
  return (
    <section className="space-y-4">
      <button
        ref={back}
        type="button"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"
        onClick={close}
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t("webClass:reader_back")}
      </button>
      {q.isError || !q.data ? (
        <Load query={q} />
      ) : !q.data.source.available ? (
        <p>{t("webClass:unavailable_source")}</p>
      ) : (
        <>
          <WordListDetail
            id={source.id}
            classMode={{
              role: "teacher",
              classId: room.id,
              source: q.data.source,
              overview: (
                <Social
                  source={{ ...q.data.source, interaction: source.interaction }}
                  social={social}
                />
              ),
              renderError: (error, refetch) => (
                <SourceItemsError
                  error={error}
                  refetch={refetch}
                  userId={userId}
                  classId={room.id}
                  close={close}
                />
              )
            }}
          />
          <details onToggle={(e) => setShow(e.currentTarget.open)}>
            <summary className="cursor-pointer py-3 font-medium">
              {t("webClass:reader_stats")}
            </summary>
            {show && <Units list={q.data} />}
          </details>
        </>
      )}
    </section>
  );
}

export function Grants({
  targets,
  count,
  partial,
  children
}: {
  targets: Pick<ClassTarget, "id" | "name">[];
  count: number;
  partial?: boolean;
  children: (ok: boolean) => ReactNode;
}) {
  const t = useWebText(webClass);
  const [confirmed, set] = useState<string[]>([]);
  const requirements = count
    ? targets.map((c) => ({
        id: c.id,
        text: t("webClass:private_grant", { name: c.name, n: count })
      }))
    : [];
  if (partial)
    requirements.push({ id: "partial", text: t("webClass:partial") });
  return (
    <>
      {requirements.map(({ id, text }) => (
        <label key={id} className="flex items-start gap-3 text-sm leading-6">
          <input
            className="mt-1 size-4 shrink-0 accent-primary"
            type="checkbox"
            checked={confirmed.includes(id)}
            onChange={(e) =>
              set(
                e.target.checked
                  ? [...confirmed, id]
                  : confirmed.filter((v) => v !== id)
              )
            }
          />
          {text}
        </label>
      ))}
      {children(requirements.every((c) => confirmed.includes(c.id)))}
    </>
  );
}
function SourceConfirmation({
  room,
  userId,
  edit: { input, names, removed, retainedPrivate },
  close,
  saved
}: ClassContext & { edit: Edit; close: () => void; saved: () => void }) {
  const t = useWebText(webClass);
  const refresh = useRefresh(userId);
  const [key] = useState(randomUuid);
  const q = useQuery({
    queryKey: ["class-preview", userId, "sources", room.id, key],
    queryFn: ({ signal }) =>
      api.teacherClasses.previewSources(room.id, input, { signal }),
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false
  });
  const save = useMutation({
    mutationFn: (fingerprint: string) =>
      api.teacherClasses.saveSources(room.id, {
        ...input,
        fingerprint,
        idempotency_key: key
      }),
    onSuccess: () => {
      saved();
      void refresh();
    },
    onError: (error) => {
      if ([403, 409].includes(httpStatus(error))) void refresh();
    }
  });
  const { data: p } = q;
  const checking = names.length === 0 && !removed && !input.refresh_ids.length;
  const stale = [403, 404, 409].includes(httpStatus(save.error ?? q.error));
  return (
    <LibraryDialog
      title={t(
        checking
          ? "webClass:starter_check"
          : removed
            ? "webClass:drop"
            : input.refresh_ids.length
              ? "webClass:sync"
              : "webClass:add"
      )}
      busy={save.isPending}
      onClose={close}
    >
      <div className="space-y-4">
        <p className="break-words font-semibold">{names.join(" · ")}</p>
        {stale ? (
          <>
            <Problem error={save.error ?? q.error} />
            <Button
              type="button"
              onClick={() => {
                close();
                void refresh();
              }}
            >
              {t("webClass:refresh")}
            </Button>
          </>
        ) : q.isError || !p ? (
          <Load query={q} />
        ) : (
          <>
            <p className="rounded-2xl bg-muted/70 p-4 text-sm leading-6">
              {t("webClass:source_impact", {
                n: p.member_count,
                add: p.added,
                drop: p.removed
              })}
              <br />
              <Range min={p.min_questions} max={p.max_questions} />
            </p>
            {!!p.missing_starter_students && (
              <p role="alert" className="text-sm text-danger">
                {t("webClass:starter_blocked", {
                  n: p.missing_starter_students
                })}
              </p>
            )}
            {checking && !p.missing_starter_students && (
              <p className={hint}>
                {t(
                  p.added
                    ? "webClass:starter_ready"
                    : "webClass:starter_unchanged"
                )}
              </p>
            )}
            {removed && (
              <p className={hint}>
                {t("webClass:drop_hint", { n: removed.other_task_count })}
              </p>
            )}
            {!input.wordlist_ids.length && (
              <p className="text-sm text-danger">{t("webClass:pause")}</p>
            )}
            <Problem error={save.error} />
            <Grants
              targets={[room]}
              count={
                removed ? 0 : Math.max(0, p.private_count - retainedPrivate)
              }
              key={p.fingerprint}
            >
              {(ok) => (
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={save.isPending}
                    onClick={close}
                  >
                    {t("webClass:cancel")}
                  </Button>
                  <Button
                    type="button"
                    variant={removed ? "destructive" : "default"}
                    disabled={
                      save.isPending ||
                      !ok ||
                      !!p.missing_starter_students ||
                      (checking && !p.added)
                    }
                    onClick={() => save.mutate(p.fingerprint)}
                  >
                    {t(
                      save.isPending
                        ? "webClass:posting"
                        : checking
                          ? "webClass:starter_confirm"
                          : removed
                            ? "webClass:confirm_drop"
                            : "webClass:confirm_edit"
                    )}
                  </Button>
                </div>
              )}
            </Grants>
          </>
        )}
      </div>
    </LibraryDialog>
  );
}
