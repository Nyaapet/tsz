"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type {
  ClassSource,
  SourceEdit,
  ClassSources,
  ClassTarget
} from "@tsz/types";
import { randomUuid } from "@tsz/shared";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { Heart, Bookmark, Coins, Plus, LockKeyhole, Globe } from "@/icons";
import { Pager, panelClass } from "@/features/shell/Page";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { PlanSourcePicker } from "@/features/task/components/PlanSourcePicker";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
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
  const t = useWebText(webClass);
  const [picker, pick] = useState<ClassSources>();
  const [edit, setEdit] = useState<Edit>();
  const [view, open] = useState<ClassSource>();
  const query = useQuery({
    queryKey: ["teacher-classes", userId, "sources", room.id],
    queryFn: ({ signal }) => api.teacherClasses.sources(room.id, { signal }),
    ...loadOptions
  });
  const { data } = query;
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
          actions={add}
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
            <ul className="grid gap-3 md:grid-cols-2">
              {current.map((w) => (
                <li
                  key={w.id}
                  className={cn(
                    panelClass,
                    "flex min-w-0 flex-col gap-2 p-4 sm:gap-3 sm:p-6"
                  )}
                >
                  <div>
                    <h3 className="break-words text-lg font-semibold tracking-tight sm:text-xl">
                      {w.name}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 break-words text-xs text-foreground-muted">
                      <span className="min-w-0">{w.author_name}</span>
                      {w.is_private ? (
                        <LockKeyhole className="size-3.5" aria-hidden />
                      ) : (
                        <Globe className="size-3.5" aria-hidden />
                      )}
                      {t(w.is_private ? "webClass:private" : "webClass:public")}
                    </p>
                  </div>
                  {!w.available ? (
                    <p className="text-sm text-danger">
                      {t("webClass:unavailable_source")}
                    </p>
                  ) : (
                    w.changed && (
                      <p className={hint}>{t("webClass:sync_notice")}</p>
                    )
                  )}
                  <p className={hint}>
                    {t("webClass:words")} {w.item_count} ·{" "}
                    {t("webClass:custom")} {w.custom_count} ·{" "}
                    <Range min={w.min_questions} max={w.max_questions} />
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-11 sm:min-h-8"
                      onClick={() => open(w)}
                    >
                      {t("webClass:view_source")}
                    </Button>
                    {w.changed && (
                      <Button
                        size="sm"
                        type="button"
                        variant="secondary"
                        className="min-h-11 sm:min-h-8"
                        onClick={() => update(data, [], undefined, w)}
                      >
                        {t("webClass:sync")}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="ml-auto min-h-11 sm:min-h-8"
                      onClick={() => update(data, [], w)}
                    >
                      {t("webClass:drop")}
                    </Button>
                  </div>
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
          {view && (
            <SourceView
              room={room}
              userId={userId}
              source={view}
              close={() => open(undefined)}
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
function SourceView({
  room,
  userId,
  source,
  close
}: ClassContext & { source: ClassSource; close: () => void }) {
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
    <LibraryDialog title={source.name} onClose={close}>
      {q.isError || !q.data ? (
        <Load query={q} />
      ) : (
        <>
          {!q.data.source.is_private && (
            <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm tabular-nums text-foreground-muted">
              <li className="flex items-center gap-1.5">
                <Heart className="size-4" aria-label={t("webClass:likes")} />
                {q.data.source.like_count}
              </li>
              <li className="flex items-center gap-1.5">
                <Coins className="size-4" aria-label={t("webClass:coins")} />
                {q.data.source.tip_amount}
              </li>
              <li className="flex items-center gap-1.5">
                <Bookmark
                  className="size-4"
                  aria-label={t("webClass:favourites")}
                />
                {q.data.source.favorite_count}
              </li>
            </ul>
          )}
          <Units list={q.data} />
        </>
      )}
    </LibraryDialog>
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
  const stale = [403, 404, 409].includes(httpStatus(save.error ?? q.error));
  return (
    <LibraryDialog
      title={t(
        removed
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
                    disabled={save.isPending || !ok}
                    onClick={() => save.mutate(p.fingerprint)}
                  >
                    {t(
                      save.isPending
                        ? "webClass:posting"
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
