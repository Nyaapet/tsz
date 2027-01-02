"use client";
import {
  RecoverPublication,
  unresolvedPublication,
  publicationConflict,
  ConflictDialog
} from "./AssignmentPublication";
import { NewAssignment } from "./NewAssignment";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { useState, useRef } from "react";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input, Label } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { randomUuid } from "@tsz/shared";
import type {
  ClassQuestionType,
  TaskDraft,
  ClassTaskQuestionTypes,
  ClassTaskQuestionTypesV2
} from "@tsz/types";
import { X } from "@/icons";
import {
  PageHeader,
  PageShell,
  Pager,
  Segmented,
  panelClass
} from "@/features/shell/Page";
import { SearchField } from "@/features/shell/SearchField";
import {
  PlanDateRange,
  type PlanDates
} from "@/features/task/components/PlanDateRange";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { useSearch, useCurrentSession } from "./shared";
import { ChooseSources, Grants } from "./Sources";
import { taskBack } from "./TeacherTasks";
import { assignmentQuestionTypes } from "./assignment-question-types";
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
  const client = useQueryClient();
  const [pending, clear] = useState(() =>
    unresolvedPublication(client, userId)
  );
  const formats = useQuery({
    enabled: !pending,
    queryKey: ["teacher-classes", userId, "task-question-types", "v2"],
    queryFn: ({ signal }) => api.teacherClasses.taskQuestionTypes({ signal }),
    retry: false,
    staleTime: Infinity,
    gcTime: 0
  });
  if (pending)
    return <RecoverPublication item={pending} close={() => clear(undefined)} />;
  if (formats.isSuccess && "assignment_version" in formats.data)
    return (
      <NewAssignment
        userId={userId}
        classId={classId}
        formats={formats.data as ClassTaskQuestionTypesV2}
      />
    );
  if (!formats.isSuccess && httpStatus(formats.error) !== 404)
    return (
      <PageShell>
        <Load query={formats} />
      </PageShell>
    );
  return (
    <LegacyEditor
      userId={userId}
      classId={classId}
      formats={
        formats.isSuccess && !("assignment_version" in formats.data)
          ? formats.data
          : undefined
      }
    />
  );
}
function LegacyEditor({
  userId,
  classId,
  formats
}: Context & { formats?: ClassTaskQuestionTypes }) {
  const availableTypes = formats?.question_types;
  const legacyTypes = !formats;
  const t = useWebText(webClass);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("daily");
  const [question, setQuestion] = useState("spelling");
  const [questionTypes, setQuestionTypes] = useState<ClassQuestionType[]>([
    "spelling"
  ]);
  const maxDailyCount = legacyTypes ? 200 : 999;
  const [count, setCount] = useState("20");
  const [dates, setDates] = useState<PlanDates | null>(null);
  const [countBlurred, setCountBlurred] = useState(false);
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
      questionTypes.length !== 1 ||
      questionTypes[0] !== "spelling" ||
      count !== "20" ||
      dates ||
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
    Number(count) > maxDailyCount;
  const showCountError = countBlurred && invalidCount;
  const selectedTypes = availableTypes?.filter((type) =>
    questionTypes.includes(type)
  );
  const ready =
    !!name.trim() &&
    selected.length > 0 &&
    sources.length > 0 &&
    (legacyTypes || !!selectedTypes?.length) &&
    (!daily || !invalidCount);
  function openPreview() {
    if (!ready) return;
    preview({
      name: name.trim(),
      class_ids: selected.map((c) => c.id),
      wordlist_ids: sources.map((w) => w.id),
      kind,
      question_type: legacyTypes ? question : "configured",
      ...(legacyTypes ? {} : { question_types: selectedTypes }),
      daily_count: daily ? Number(count) : null,
      start_date: daily ? (dates?.start_date ?? null) : null,
      end_date: daily ? (dates?.end_date ?? null) : null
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
                      max={maxDailyCount}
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
                          : "webClass:count_help",
                        { max: maxDailyCount }
                      )}
                    </p>
                  </div>
                  <fieldset className="min-w-0 space-y-2 md:col-span-2">
                    <legend className="mb-2 text-sm font-medium">
                      {t("webClass:task_dates")}
                    </legend>
                    <PlanDateRange
                      value={dates}
                      disabled={false}
                      ariaDescribedBy="task-dates-message"
                      onChange={setDates}
                    />
                    <p id="task-dates-message" className={hint}>
                      {t("webClass:date_help")}
                    </p>
                  </fieldset>
                </div>
              )}
              <fieldset>
                <legend className="mb-2 text-sm font-medium">
                  {t("webClass:format")}
                </legend>
                {availableTypes ? (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(
                        Object.keys(
                          assignmentQuestionTypes
                        ) as ClassQuestionType[]
                      ).map((type) => {
                        const [label, description] =
                          assignmentQuestionTypes[type];
                        const disabled = !availableTypes.includes(type);
                        return (
                          <label
                            key={type}
                            className="flex min-h-16 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 has-checked:border-primary has-checked:bg-primary-muted has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                          >
                            <input
                              type="checkbox"
                              className="size-4 shrink-0 accent-primary"
                              disabled={disabled}
                              checked={
                                !disabled && questionTypes.includes(type)
                              }
                              onChange={(e) =>
                                setQuestionTypes(
                                  e.target.checked
                                    ? [...questionTypes, type]
                                    : questionTypes.filter(
                                        (item) => item !== type
                                      )
                                )
                              }
                            />
                            <span>
                              <span className="block text-sm font-medium">
                                {t(label)}
                              </span>
                              <span className="block text-xs text-foreground-muted">
                                {disabled
                                  ? t("webClass:format_unavailable")
                                  : t(description)}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {!selectedTypes?.length && (
                      <p role="status" className="mt-2 text-sm text-danger">
                        {t("webClass:choose_formats")}
                      </p>
                    )}
                  </>
                ) : (
                  <Segmented
                    label={t("webClass:format")}
                    value={question}
                    options={[
                      { value: "spelling", label: t("webClass:spelling") },
                      { value: "mixed", label: t("webClass:mixed") }
                    ]}
                    onChange={setQuestion}
                  />
                )}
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
  if (publicationConflict(publish.error)) return <ConflictDialog />;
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
          {!!p.missing_question_types?.length && (
            <p className={hint}>
              {t("webClass:missing_formats", {
                formats: p.missing_question_types
                  .map((type) => t(assignmentQuestionTypes[type][0]))
                  .join(t("webClass:format_separator"))
              })}
            </p>
          )}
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
