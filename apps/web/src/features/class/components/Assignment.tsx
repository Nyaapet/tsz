"use client";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { useState, useRef } from "react";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Input, Label } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { randomUuid } from "@tsz/shared";
import type { TaskDraft } from "@tsz/types";
import { X } from "lucide-react";
import {
  PageHeader,
  PageShell,
  Pager,
  Segmented,
  panelClass
} from "@/features/shell/Page";
import { SearchField } from "@/features/shell/SearchField";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { useSearch, useCurrentSession } from "./shared";
import { ChooseSources, Grants } from "./Sources";
import { taskBack } from "./TeacherTasks";
import {
  Load,
  Problem,
  Range,
  Metrics,
  TaskKind,
  hint,
  loadOptions,
  useRefresh,
  httpStatus
} from "./classroom-ui";

type Context = { userId: string; classId?: string };
type Selection = { id: string; name: string };
const size = 8;
export function Assignment({ classId }: { classId?: string }) {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? (
    <Editor key={userId + classId} userId={userId} classId={classId} />
  ) : null;
}
function Editor({ userId, classId }: Context) {
  const t = useWebText(webClass);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("daily");
  const [question, setQuestion] = useState("spelling");
  const [count, setCount] = useState("20");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [countBlurred, setCountBlurred] = useState(false);
  const [datesBlurred, setDatesBlurred] = useState(false);
  const [targets, setTargets] = useState<Selection[]>([]);
  const [excluded, setExcluded] = useState(false);
  const [sources, setSources] = useState<Selection[]>([]);
  const [picker, pick] = useState(false);
  const [draft, preview] = useState<TaskDraft>();
  const clearProtection = useReloadProtection(
    "class-assignment",
    name ||
      kind !== "daily" ||
      question !== "spelling" ||
      count !== "20" ||
      start ||
      end ||
      targets.length ||
      excluded ||
      sources.length
      ? "dirty"
      : "clean"
  );
  // 预览可反复开关。只有草稿或预览指纹变化，才算一次新的分发。
  const attempts = useRef(new Map<string, string>());
  function publicationKey(draft: TaskDraft, fingerprint: string) {
    const identity = JSON.stringify([draft, fingerprint]);
    const existing = attempts.current.get(identity);
    if (existing) return existing;
    const key = randomUuid();
    attempts.current.set(identity, key);
    return key;
  }
  const { input, change, page, q, waiting, setPage } = useSearch();
  const origin = useQuery({
    queryKey: ["teacher-classes", userId, "detail", classId],
    queryFn: ({ signal }) => api.teacherClasses.detail(classId!, { signal }),
    enabled: !!classId,
    ...loadOptions,
    gcTime: 0
  });
  const classes = useQuery({
    queryKey: ["teacher-classes", userId, "list", q, page, size],
    queryFn: ({ signal }) =>
      api.teacherClasses.list({ q, page, page_size: size }, { signal }),
    enabled: !waiting,
    ...loadOptions,
    gcTime: 0
  });
  const selected =
    origin.data && !excluded ? [origin.data, ...targets] : targets;
  function toggleTarget(item: Selection) {
    if (item.id === classId) {
      setExcluded(!excluded);
      return;
    }
    setTargets(
      targets.some((c) => c.id === item.id)
        ? targets.filter((c) => c.id !== item.id)
        : [...targets, item]
    );
  }
  const [preferred, setPreferred] = useState("");
  const scope = selected.find((c) => c.id === preferred) ?? selected[0];
  const lists = useQuery({
    queryKey: ["teacher-classes", userId, "sources", scope?.id],
    queryFn: ({ signal }) => api.teacherClasses.sources(scope!.id, { signal }),
    enabled: !!scope,
    ...loadOptions,
    gcTime: 0
  });
  const daily = kind === "daily";
  const invalidCount =
    !Number.isInteger(Number(count)) ||
    Number(count) < 1 ||
    Number(count) > 200;
  const missingStart = !start && !!end;
  const endError =
    !end && start
      ? "webClass:end_missing"
      : end && end < start
        ? "webClass:end_before_start"
        : null;
  const invalid = daily && (invalidCount || missingStart || !!endError);
  const showCountError = countBlurred && invalidCount;
  const showStartError = datesBlurred && missingStart;
  const showEndError = datesBlurred && endError;
  const ready =
    !!name.trim() && selected.length > 0 && sources.length > 0 && !invalid;
  function openPreview() {
    if (!ready) return;
    preview({
      name: name.trim(),
      class_ids: selected.map((c) => c.id),
      wordlist_ids: sources.map((w) => w.id),
      kind,
      question_type: question,
      daily_count: daily ? Number(count) : null,
      start_date: daily && start ? start : null,
      end_date: daily && end ? end : null
    });
  }
  const choices = classes.data?.items.map((c) => (
    <label
      key={c.id}
      className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-muted has-checked:bg-primary-muted"
    >
      <input
        type="checkbox"
        checked={selected.some((item) => item.id === c.id)}
        onChange={() => toggleTarget(c)}
        className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span className="min-w-0 break-words">
        {[c.name, c.campus_name].filter(Boolean).join(" · ")}
      </span>
    </label>
  ));
  return (
    <PageShell>
      <PageHeader
        back={{
          label: t(classId ? "webClass:tasks" : "webClass:teaching_tasks"),
          href: taskBack(classId)
        }}
        title={t("webClass:assign")}
      />
      {classId && (origin.isError || !origin.data) ? (
        <Load query={origin} />
      ) : (
        <>
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              openPreview();
            }}
          >
            <section className={cn(panelClass, "space-y-5")}>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label htmlFor="task-name">{t("webClass:task_name")}</Label>
                  <span className="text-xs text-foreground-muted">
                    {Array.from(name).length}/50
                  </span>
                </div>
                <Input
                  id="task-name"
                  className="text-base"
                  autoComplete="off"
                  required
                  value={name}
                  onChange={(e) =>
                    setName(Array.from(e.target.value).slice(0, 50).join(""))
                  }
                />
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">
                  {t("webClass:kind")}
                </legend>
                <Segmented
                  label={t("webClass:kind")}
                  value={kind}
                  options={[
                    { value: "daily", label: t("webClass:daily") },
                    { value: "longterm", label: t("webClass:longterm") }
                  ]}
                  onChange={setKind}
                />
              </fieldset>
              {daily && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="count">{t("webClass:daily_count")}</Label>
                    <Input
                      id="count"
                      className="min-w-0 text-base"
                      aria-invalid={showCountError}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={200}
                      required
                      value={count}
                      onChange={(e) => setCount(e.target.value)}
                      onBlur={() => setCountBlurred(true)}
                      aria-describedby="count-message"
                    />
                    <p
                      id="count-message"
                      aria-live="polite"
                      className={cn(hint, showCountError && "text-danger")}
                    >
                      {t(
                        showCountError
                          ? "webClass:count_invalid"
                          : "webClass:count_help"
                      )}
                    </p>
                  </div>
                  <div
                    className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 md:col-span-2"
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget))
                        setDatesBlurred(true);
                    }}
                  >
                    <div className="min-w-0 space-y-2">
                      <Label htmlFor="start">{t("webClass:starts")}</Label>
                      <Input
                        type="date"
                        id="start"
                        className="box-border min-w-0 max-w-full appearance-none text-base"
                        aria-invalid={showStartError}
                        max={end || undefined}
                        value={start}
                        onChange={(e) => {
                          setDatesBlurred(false);
                          setStart(e.target.value);
                        }}
                        aria-describedby={
                          showStartError ? "start-error" : "date-help"
                        }
                      />
                      {showStartError && (
                        <p
                          id="start-error"
                          role="alert"
                          className="text-sm text-danger"
                        >
                          {t("webClass:start_missing")}
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <Label htmlFor="end">{t("webClass:ends")}</Label>
                      <Input
                        type="date"
                        id="end"
                        className="box-border min-w-0 max-w-full appearance-none text-base"
                        aria-invalid={!!showEndError}
                        min={start || undefined}
                        value={end}
                        onChange={(e) => {
                          setDatesBlurred(false);
                          setEnd(e.target.value);
                        }}
                        aria-describedby={
                          showEndError ? "end-error" : "date-help"
                        }
                      />
                      {showEndError && (
                        <p
                          id="end-error"
                          role="alert"
                          className="text-sm text-danger"
                        >
                          {t(showEndError)}
                        </p>
                      )}
                    </div>
                    <p id="date-help" className={cn(hint, "col-span-full")}>
                      {t("webClass:date_help")}
                    </p>
                  </div>
                </div>
              )}
              <fieldset>
                <legend className="mb-2 text-sm font-medium">
                  {t("webClass:format")}
                </legend>
                <Segmented
                  label={t("webClass:format")}
                  value={question}
                  options={[
                    { value: "spelling", label: t("webClass:spelling") },
                    { value: "mixed", label: t("webClass:mixed") }
                  ]}
                  onChange={setQuestion}
                />
              </fieldset>
            </section>
            <section className={cn(panelClass, "space-y-4")}>
              <h2 className="text-xl font-semibold">
                {t("webClass:targets")} · {selected.length}
              </h2>
              <Selected
                label={t("webClass:selected_classes")}
                items={selected}
                remove={toggleTarget}
              />
              <SearchField
                className="[&_input]:text-base"
                aria-label={t("webClass:search")}
                placeholder={t("webClass:search")}
                value={input}
                onValueChange={change}
                maxLength={100}
              />
              {waiting || classes.isError || !classes.data ? (
                <Load query={classes} waiting={waiting} />
              ) : (
                <>
                  {choices?.length ? (
                    <div className="grid gap-2 sm:grid-cols-2">{choices}</div>
                  ) : (
                    <ListEmpty
                      variant="compact"
                      description={t(q ? "webClass:missing" : "webClass:empty")}
                    >
                      {!q && (
                        <Button variant="link" asChild>
                          <Link href="/teacher/classes">
                            {t("webClass:create")}
                          </Link>
                        </Button>
                      )}
                    </ListEmpty>
                  )}
                  <Pager
                    page={page}
                    total={Math.ceil(classes.data.total / size)}
                    onChange={setPage}
                  />
                </>
              )}
            </section>
            <section className={cn(panelClass, "space-y-4")}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">
                  {t("webClass:sources")} · {sources.length}/5
                </h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={sources.length >= 5}
                  onClick={() => pick(true)}
                >
                  {t("webClass:choose")}
                </Button>
              </div>
              <p className={hint}>{t("webClass:task_lists")}</p>
              <Selected
                label={t("webClass:selected_sources")}
                items={sources}
                remove={(item) =>
                  setSources(sources.filter((w) => w.id !== item.id))
                }
              />
              {scope && (
                <>
                  <div className="flex flex-wrap gap-2">
                    {selected.map((c) => (
                      <Button
                        key={c.id}
                        type="button"
                        size="compact"
                        variant={c.id === scope.id ? "secondary" : "ghost"}
                        className="max-w-full whitespace-normal break-words"
                        aria-pressed={c.id === scope.id}
                        onClick={() => setPreferred(c.id)}
                      >
                        {c.name}
                      </Button>
                    ))}
                  </div>
                  {lists.isError || !lists.data ? (
                    <Load query={lists} />
                  ) : !lists.data.items.length ? (
                    <p className={hint}>{t("webClass:no_sources")}</p>
                  ) : (
                    <div className="grid max-h-64 gap-2 overflow-auto sm:grid-cols-2">
                      {lists.data.items.map((w) => {
                        const checked = sources.some(
                          (item) => item.id === w.id
                        );
                        return (
                          <label
                            className="flex items-start gap-3 rounded-xl p-3 text-sm hover:bg-muted has-checked:bg-primary-muted"
                            key={w.id}
                          >
                            <input
                              className="mt-0.5 size-4 shrink-0 accent-primary"
                              type="checkbox"
                              checked={checked}
                              disabled={
                                !checked &&
                                (!w.available || sources.length >= 5)
                              }
                              onChange={() =>
                                setSources(
                                  checked
                                    ? sources.filter((item) => item.id !== w.id)
                                    : [...sources, w]
                                )
                              }
                            />
                            <span className="min-w-0 break-words">
                              {w.name} ·{" "}
                              {t(
                                w.is_private
                                  ? "webClass:private"
                                  : "webClass:public"
                              )}
                              {!w.available && (
                                <span className="block text-danger">
                                  {t("webClass:blocked")}
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
            <div className="flex justify-end">
              <Button type="submit" disabled={!ready}>
                {t("webClass:preview")}
              </Button>
            </div>
          </form>
          {picker && (
            <ChooseSources
              userId={userId}
              existing={sources.map((w) => w.id)}
              limit={5 - sources.length}
              close={() => pick(false)}
              confirm={(items) => {
                setSources([...sources, ...items]);
                pick(false);
              }}
            />
          )}
          {draft && (
            <Preview
              userId={userId}
              draft={draft}
              onPublished={clearProtection}
              publicationKey={publicationKey}
              classId={classId}
              close={() => preview(undefined)}
            />
          )}
        </>
      )}
    </PageShell>
  );
}
function Selected({
  items,
  remove,
  label
}: {
  items: Selection[];
  remove: (item: Selection) => void;
  label: string;
}) {
  const t = useWebText(webClass);
  return items.length ? (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Button
          type="button"
          key={item.id}
          variant="secondary"
          size="sm"
          className="max-w-full"
          aria-label={t("webClass:deselect", { name: item.name })}
          onClick={() => remove(item)}
        >
          <span className="truncate">{item.name}</span>
          <X aria-hidden className="size-4" />
        </Button>
      ))}
    </div>
  ) : null;
}
function Preview({
  draft,
  publicationKey,
  onPublished,
  userId,
  classId,
  close
}: Context & {
  draft: TaskDraft;
  publicationKey: (draft: TaskDraft, fingerprint: string) => string;
  onPublished: () => void;
  close: () => void;
}) {
  const t = useWebText(webClass);
  const router = useRouter();
  const current = useCurrentSession(userId);
  const refresh = useRefresh(userId);
  const [previewId, renew] = useState(randomUuid);
  const q = useQuery({
    queryKey: ["class-preview", userId, "task", previewId],
    queryFn: ({ signal }) => api.teacherClasses.previewTask(draft, { signal }),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false
  });
  const publish = useMutation({
    mutationFn: (fingerprint: string) =>
      api.teacherClasses.publish({
        ...draft,
        fingerprint,
        idempotency_key: publicationKey(draft, fingerprint)
      }),
    onSuccess: (task) => {
      onPublished();
      void refresh();
      if (current())
        router.push(
          "/teacher/tasks/" +
            task.id +
            (classId && draft.class_ids.includes(classId)
              ? "?class_id=" + encodeURIComponent(classId)
              : "")
        );
    }
  });
  const p = q.data;
  const busy = publish.isPending || publish.isSuccess;
  useReloadProtection(
    "class-assignment-publish",
    publish.isPending ? "saving" : "clean"
  );
  const stale = httpStatus(publish.error) === 409;
  const error =
    p && !p.participating
      ? t("webClass:no_eligible")
      : p?.insufficient_days
        ? t("webClass:short")
        : "";
  return (
    <LibraryDialog title={t("webClass:preview")} onClose={close} busy={busy}>
      {q.isError || !p ? (
        <Load query={q} />
      ) : (
        <div className="space-y-5">
          <p className="break-words font-semibold">
            {draft.name} · <TaskKind kind={draft.kind} />
          </p>
          <ul className="divide-y divide-border/60">
            {p.classes.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="break-words">{c.name}</span>
                <span className="shrink-0 text-foreground-muted">
                  {t("webClass:members")} {c.member_count}
                </span>
              </li>
            ))}
          </ul>
          <Metrics
            stats={[
              [t("webClass:participating"), p.participating],
              [t("webClass:excluded"), p.excluded]
            ]}
          />
          {p.excluded > 0 && (
            <p className={hint}>
              {t("webClass:exclude_reasons", {
                settings: p.missing_settings,
                empty: p.excluded - p.missing_settings
              })}
            </p>
          )}
          <p className={hint}>
            <Range min={p.min_questions} max={p.max_questions} />
            {draft.kind === "daily" && !error && (
              <> · {t("webClass:schedule_ok")}</>
            )}
          </p>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Problem error={publish.error} />
          {stale ? (
            <Button
              type="button"
              onClick={() => {
                publish.reset();
                renew(randomUuid());
              }}
            >
              {t("webClass:repeat_preview")}
            </Button>
          ) : (
            <Grants
              key={previewId}
              count={p.private_count}
              targets={p.classes}
              partial={p.excluded > 0}
            >
              {(ok) => (
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={close}
                  >
                    {t("webClass:change")}
                  </Button>
                  <Button
                    type="button"
                    disabled={!!error || busy || !ok}
                    onClick={() => publish.mutate(p.fingerprint)}
                  >
                    {t(busy ? "webClass:posting" : "webClass:publish")}
                  </Button>
                </div>
              )}
            </Grants>
          )}
        </div>
      )}
    </LibraryDialog>
  );
}
