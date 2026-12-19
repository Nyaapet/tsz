"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReloadProtection } from "@tsz/shared/recovery";
import type {
  ClassTaskQuestionTypesV2,
  TeacherClass,
  ClassQuestionTypeV2 as Format,
  TaskDraftV2
} from "@tsz/types";
import { Button, Input, Label } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { PageShell, PageHeader, panelClass } from "@/features/shell/Page";
import {
  PlanDateRange,
  firstEndDate,
  currentLearningDay,
  type PlanDates
} from "@/features/task/components/PlanDateRange";
import { api } from "@/lib/request";
import { webClass } from "@/i18n/messages/class";
import { useWebText } from "@/i18n/client";
import { taskBack } from "./TeacherTasks";
import { Load, loadOptions, hint } from "./classroom-ui";
import type { Selection } from "./Sources";
import { assignmentQuestionTypes } from "./assignment-question-types";
import {
  Recipients,
  AssignmentSources,
  useSourceMetadata,
  relationId,
  type Recipient
} from "./AssignmentTargets";
import {
  AssignmentSummary,
  ConfirmAssignment,
  span,
  type ConfirmDraft
} from "./AssignmentPreview";

type Props = {
  userId: string;
  classId?: string;
  formats: ClassTaskQuestionTypesV2;
};
export function NewAssignment(props: Props) {
  const { classId, userId } = props;
  const t = useWebText(webClass);
  const q = useQuery({
    queryKey: ["teacher-classes", userId, "detail", classId],
    queryFn: ({ signal }) => api.teacherClasses.detail(classId!, { signal }),
    enabled: !!classId,
    ...loadOptions,
    gcTime: 0
  });
  return (
    <PageShell>
      <PageHeader
        back={{
          label: t(classId ? "webClass:tasks" : "webClass:teaching_tasks"),
          href: taskBack(classId)
        }}
        title={t("webClass:assign")}
      />
      {classId && !q.data ? (
        <Load query={q} />
      ) : (
        <Draft {...props} origin={q.data} />
      )}
    </PageShell>
  );
}

function RadioPair({
  label,
  first,
  second,
  value,
  change
}: {
  label: string;
  first: string;
  second: string;
  value: boolean;
  change: (value: boolean) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {[first, second].map((item, index) => (
          <label
            key={item}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-sm has-checked:border-primary has-checked:bg-primary-muted"
          >
            <input
              type="radio"
              name={label}
              checked={value === (index === 0)}
              onChange={() => change(index === 0)}
              className="size-4 accent-primary"
            />
            {item}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function draftDelay(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 250);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true }
    );
  });
}
function dayCount(dates: PlanDates) {
  return (
    (Date.parse(dates.end_date) - Date.parse(dates.start_date)) / 86400000 + 1
  );
}
function Draft({
  userId,
  classId,
  formats,
  origin
}: Props & { origin?: TeacherClass }) {
  const t = useWebText(webClass);
  const [name, setName] = useState("");
  const [daily, setDaily] = useState(true);
  const [whole, setWhole] = useState(true);
  const [classes, setClasses] = useState<Recipient[]>(
    origin ? [{ room: origin }] : []
  );
  const [members, setMembers] = useState<Recipient[]>([]);
  const [sources, setSources] = useState<Selection[]>([]);
  const metadata = useSourceMetadata(userId, sources);
  const [types, setTypes] = useState<Format[]>(["spelling"]);
  const [minimum, requireCount] = useState<Partial<Record<Format, string>>>({});
  const [count, setCount] = useState("20");
  const [dates, setDates] = useState<PlanDates | null>(null);
  const [confirm, open] = useState<ConfirmDraft>();
  const [submitted, validate] = useState(false);
  const [today, setToday] = useState(currentLearningDay);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    function update() {
      setToday(currentLearningDay());
      tick(Date.now());
    }
    const timer = setInterval(update, 60000);
    const boundary = setTimeout(
      update,
      Math.max(1, Date.parse(today + "T20:00:00Z") - Date.now())
    );
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      clearTimeout(boundary);
      window.removeEventListener("focus", update);
    };
  }, [today]);
  const clear = useReloadProtection(
    "class-assignment",
    name ||
      !daily ||
      !whole ||
      sources.length ||
      members.length ||
      classes.length !== Number(!!origin) ||
      classes[0]?.room.id !== origin?.id ||
      count !== "20" ||
      dates ||
      types.join() !== "spelling" ||
      Object.keys(minimum).length
      ? "dirty"
      : "clean"
  );
  const recipients = whole ? classes : members;
  const rooms = Array.from(
    new Map(recipients.map((item) => [item.room.id, item.room])).values()
  );
  const selectedTypes = formats.question_types.filter((type) =>
    types.includes(type)
  );
  const validCount =
    !daily ||
    (/^\d+$/.test(count) &&
      Number(count) >= 1 &&
      Number(count) <= formats.max_daily_count);
  const validMinimum = selectedTypes.every(
    (type) =>
      /^\d*$/.test(minimum[type] ?? "") &&
      Number(minimum[type] ?? 0) <= 2147483647
  );
  const draft: TaskDraftV2 = {
    mode: "estimate",
    kind: daily ? "daily" : "longterm",
    target_type: whole ? "classes" : "members",
    class_ids: whole ? classes.map(relationId) : [],
    member_ids: whole ? [] : members.map(relationId),
    wordlist_ids: sources.map((w) => w.id),
    question_type: "configured",
    question_types: selectedTypes,
    minimum_counts: Object.fromEntries(
      selectedTypes
        .filter((type) => Number(minimum[type]) > 0)
        .map((type) => [type, Number(minimum[type])])
    ),
    daily_count: daily ? Number(count) : null,
    start_date: null,
    end_date: null
  };
  const ready = !!(
    recipients.length &&
    sources.length &&
    !metadata.unavailable.size &&
    selectedTypes.length &&
    validCount &&
    validMinimum
  );
  const q = useQuery({
    queryKey: ["class-preview", userId, "teacher", "v2", today, draft],
    queryFn: async ({ signal }) => {
      await draftDelay(signal);
      signal.throwIfAborted();
      return api.teacherClasses.estimateTask(draft, { signal });
    },
    enabled: ready && !confirm,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: "always"
  });
  const p = ready && !q.isFetching && q.isSuccess ? q.data : undefined;
  const allowed = p && p.participating > 0 && !p.blocking_reasons.length;
  const max = p?.max_questions ?? 0;
  const dailyLimit = daily && validCount && allowed ? Number(count) : null;
  const requiredDays = dailyLimit ? Math.ceil(max / dailyLimit) : 1;
  const days = dailyLimit && dates ? dayCount(dates) : 0;
  const short = days && dailyLimit ? max - days * dailyLimit : 0;
  const suggestion = days ? Math.ceil(max / days) : 0;
  const day = p?.business_day ?? formats.business_day;
  const latest =
    dailyLimit && dates ? firstEndDate(dates.start_date, requiredDays) : "";
  const errors = {
    "assignment-name":
      (!name.trim() ||
        Array.from(name.trim()).length > 50 ||
        /\p{Cc}/u.test(name)) &&
      t("webClass:bad_name"),
    "choose-target": !recipients.length && t("webClass:pick_required"),
    "choose-sources": !sources.length && t("webClass:list_required"),
    "assignment-types":
      (!selectedTypes.length && t("webClass:choose_formats")) ||
      (!validMinimum && t("webClass:bad_minimum")),
    "assignment-count":
      !validCount &&
      t("webClass:count_invalid", { max: formats.max_daily_count }),
    "assignment-dates":
      daily &&
      (!dates
        ? t("webClass:dates_required")
        : dates.start_date < day
          ? t("webClass:past_date")
          : short > 0
            ? t("webClass:short")
            : false)
  };
  const invalid = Object.entries(errors).filter(([, error]) => error);
  const errorText = (field: keyof typeof errors) =>
    (submitted ||
      field === "assignment-count" ||
      field === "assignment-types" ||
      (field === "assignment-dates" && !!dates)) &&
    errors[field] ? (
      <p className="text-sm text-danger">{errors[field]}</p>
    ) : null;
  const remove = (type: Format) =>
    setTypes(types.filter((item) => item !== type));
  function preview() {
    validate(true);
    if (invalid[0]) {
      document.getElementById(invalid[0][0])?.focus();
      return;
    }
    if (!allowed) return;
    const { mode: _, ...input } = draft;
    open({
      ...input,
      name: name.trim(),
      start_date: daily && dates ? dates.start_date : null,
      end_date: daily && dates ? dates.end_date : null
    });
  }
  return (
    <>
      <form
        className="space-y-5"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          preview();
        }}
      >
        <section className={cn(panelClass, "space-y-5")}>
          <div className="space-y-2">
            <div className="flex justify-between">
              <Label htmlFor="assignment-name">{t("webClass:task_name")}</Label>
              <span className="text-xs text-foreground-muted">
                {Array.from(name).length}/50
              </span>
            </div>
            <Input
              id="assignment-name"
              autoComplete="off"
              required
              className="text-base"
              value={name}
              aria-invalid={submitted && !!errors["assignment-name"]}
              onChange={(e) =>
                setName(Array.from(e.target.value).slice(0, 50).join(""))
              }
            />
            {errorText("assignment-name")}
          </div>
          <RadioPair
            label={t("webClass:kind")}
            first={t("webClass:daily")}
            second={t("webClass:longterm")}
            value={daily}
            change={setDaily}
          />
          <RadioPair
            label={t("webClass:audience")}
            first={t("webClass:whole")}
            second={t("webClass:individual")}
            value={whole}
            change={setWhole}
          />
          <Recipients
            key={String(whole)}
            origin={origin}
            userId={userId}
            individual={!whole}
            value={recipients}
            change={whole ? setClasses : setMembers}
            maxClasses={formats.max_classes}
          />
          {errorText("choose-target")}
        </section>
        <section className={cn(panelClass, "space-y-3")}>
          <p className={hint}>{t("webClass:task_lists")}</p>
          <AssignmentSources
            userId={userId}
            rooms={rooms}
            value={metadata.items}
            previewSources={p?.sources}
            unavailable={metadata.unavailable}
            change={setSources}
            limit={formats.max_wordlists}
          />
          {errorText("choose-sources")}
        </section>
        <section
          className={cn(panelClass, "min-w-0 space-y-4")}
          id="assignment-types"
          tabIndex={-1}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">{t("webClass:format")}</h2>
            <Button
              type="button"
              variant="link"
              onClick={() => setTypes(formats.question_types)}
            >
              {t("webClass:all_formats")}
            </Button>
          </div>
          <p className={hint}>{t("webClass:formats_hint")}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(assignmentQuestionTypes) as Format[]).map((type) => {
              const disabled = !formats.question_types.includes(type);
              const [title, description] = assignmentQuestionTypes[type];
              return (
                <label
                  key={type}
                  className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2 has-checked:border-primary has-checked:bg-primary-muted has-disabled:cursor-not-allowed has-disabled:opacity-60"
                >
                  <input
                    className="size-4 shrink-0 accent-primary"
                    type="checkbox"
                    disabled={disabled}
                    checked={selectedTypes.includes(type)}
                    onChange={(e) =>
                      e.target.checked
                        ? setTypes([...types, type])
                        : remove(type)
                    }
                  />
                  <span className="text-sm font-medium">
                    {t(title)}
                    <span className="block text-xs text-foreground-muted">
                      {disabled
                        ? t(
                            type === "dictation"
                              ? "webClass:dictation_disabled"
                              : "webClass:format_unavailable"
                          )
                        : t(description)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <details>
            <summary className="cursor-pointer py-2 text-sm font-medium">
              {t("webClass:minima")}
            </summary>
            <p className={hint}>{t("webClass:minimum_hint")}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {selectedTypes.map((type) => (
                <label key={type} className="space-y-2 text-sm">
                  {t("webClass:minimum_label", {
                    type: t(assignmentQuestionTypes[type][0])
                  })}
                  <Input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={minimum[type] ?? ""}
                    onChange={(e) =>
                      requireCount({ ...minimum, [type]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
          {errorText("assignment-types")}
          <div aria-live="polite">
            {p ? (
              <AssignmentSummary
                p={p}
                userId={userId}
                draft={draft}
                remove={remove}
                onChange={() => void q.refetch()}
              />
            ) : (
              ready &&
              (q.isError ? (
                <Load query={q} />
              ) : (
                <p className={hint}>{t("webClass:estimating")}</p>
              ))
            )}
          </div>
        </section>
        <section className={cn(panelClass, "space-y-3")}>
          {daily ? (
            <>
              <h2 className="text-xl font-semibold">
                {t("webClass:daily_schedule")}
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <Label htmlFor="assignment-count">
                  {t("webClass:daily_count")}
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={formats.max_daily_count}
                  inputMode="numeric"
                  className="w-28 text-base"
                  id="assignment-count"
                  value={count}
                  aria-invalid={!validCount}
                  onChange={(e) => setCount(e.target.value)}
                />
                <span className={hint}>
                  {t("webClass:count_help", { max: formats.max_daily_count })}
                </span>
              </div>
              {errorText("assignment-count")}
              {allowed && (
                <p className="text-sm font-medium">
                  {t("webClass:daily_summary", {
                    count: Number(count),
                    days: span(
                      Math.ceil(p.min_questions / Number(count)),
                      requiredDays
                    )
                  })}
                </p>
              )}
              <div className="space-y-2">
                <PlanDateRange
                  allowShortRange
                  triggerId="assignment-dates"
                  today={day}
                  key={day}
                  value={dates}
                  onChange={setDates}
                  disabled={!allowed}
                  minimumDays={requiredDays}
                  invalid={
                    !!errors["assignment-dates"] && (submitted || !!dates)
                  }
                  ariaDescribedBy="assignment-date-note"
                />
                <p id="assignment-date-note" className={hint}>
                  {t("webClass:date_help")} {t("webClass:daily_carry")}
                </p>
                {errorText("assignment-dates")}
                {dates && allowed && dates.start_date >= day && (
                  <>
                    <p className={hint}>
                      {t("webClass:days_span", { n: days })} ·{" "}
                      {t("webClass:due_time", {
                        date: firstEndDate(dates.end_date, 2)
                      })}
                    </p>
                    <p className={hint}>
                      {dates.start_date === day
                        ? t("webClass:today_remaining", {
                            n: Math.max(
                              0,
                              Math.ceil(
                                (Date.parse(day + "T20:00:00Z") - now) / 60000
                              )
                            )
                          })
                        : t("webClass:future_start")}
                    </p>
                    {short > 0 ? (
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-danger">
                          {t("webClass:gap_count", { n: short })}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setDates({ ...dates, end_date: latest })
                          }
                        >
                          {t("webClass:extend_day", { date: latest })}
                        </Button>
                        {suggestion <= formats.max_daily_count && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setCount(String(suggestion))}
                          >
                            {t("webClass:raise_count", { n: suggestion })}
                          </Button>
                        )}
                      </div>
                    ) : (
                      dates.end_date === latest && (
                        <p className={hint}>{t("webClass:no_buffer")}</p>
                      )
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <p className={hint}>{t("webClass:one_round")}</p>
          )}
        </section>
        <div className="glass sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-float">
          {submitted && invalid.length > 0 && (
            <div role="alert" className="flex w-full flex-wrap gap-2">
              {invalid.map(([id]) => (
                <button
                  type="button"
                  className="text-sm text-danger underline"
                  key={id}
                  onClick={() => document.getElementById(id)?.focus()}
                >
                  {t(
                    id === "assignment-name"
                      ? "webClass:task_name"
                      : id === "choose-target"
                        ? "webClass:audience"
                        : id === "choose-sources"
                          ? "webClass:sources"
                          : id === "assignment-types"
                            ? "webClass:format"
                            : "webClass:daily_schedule"
                  )}
                </button>
              ))}
            </div>
          )}
          <div aria-live="polite" className="text-sm">
            {allowed ? (
              <>
                {t("webClass:send_count", { n: p.participating })} ·{" "}
                {t("webClass:coverage_summary", {
                  n: span(p.min_questions, p.max_questions)
                })}
                {p.excluded > 0 && (
                  <p className="text-xs text-foreground-muted">
                    {t("webClass:excluded")} {p.excluded}
                  </p>
                )}
              </>
            ) : p ? (
              t("webClass:not_ready")
            ) : null}
          </div>
          <Button
            className="ml-auto"
            type="submit"
            disabled={!!metadata.unavailable.size || (ready && !allowed)}
          >
            {t("webClass:preview")}
          </Button>
        </div>
      </form>
      {confirm && (
        <ConfirmAssignment
          today={today}
          day={day}
          userId={userId}
          classId={classId}
          draft={confirm}
          members={whole ? [] : members}
          onPublished={clear}
          close={() => {
            open(undefined);
            void q.refetch();
          }}
        />
      )}
    </>
  );
}
