"use client";
import {
  DictationAudio,
  DictationPrompt
} from "@/features/task/components/DictationPrompt";
import { firstEndDate } from "@/features/task/components/PlanDateRange";
import { NextStudyTask } from "@/features/task/components/StudyBoard";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { studentClassPath } from "../student-membership";
import { useState, type MouseEventHandler } from "react";
import { UpdatingList } from "@/features/shell/Loading";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input, Label } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { randomUuid } from "@tsz/shared";
import type { ClassAnswer, ClassExercise, ClassWork } from "@tsz/types";
import { RefreshCw } from "@/icons";
import {
  PageShell,
  PageHeader,
  PageNotice,
  Pager,
  panelClass
} from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webShell } from "@/i18n/messages/shell";
import { webClass } from "@/i18n/messages/class";
import { webTask } from "@/i18n/messages/task";
import { useAdvanceClickGuard } from "@/features/practice/useAdvanceClickGuard";
import {
  ClassSpokenAnswer,
  submitClassAnswer,
  ClassTranslationAnswer
} from "./ClassAdvancedExercise";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import {
  TaskSectionHeader,
  TaskWaterCard,
  taskGrid
} from "@/features/task/components/TaskWaterCard";
import {
  Load,
  Problem,
  useTaskStatusLabel,
  TaskKind,
  TaskHistorySwitch,
  hint,
  loadOptions,
  httpStatus
} from "./classroom-ui";

const WORK_PAGE_SIZE = 8;
export function useStudentClassList(
  userId: string,
  initial?: { page: number; history: boolean }
) {
  const [page, setPage] = useState(initial?.page ?? 1);
  const [history, setHistory] = useState(initial?.history ?? false);
  const client = useQueryClient();
  const refresh = () =>
    void client.invalidateQueries({ queryKey: ["class-student", userId] });
  const work = useQuery({
    queryKey: ["class-student", userId, "work", history, page],
    queryFn: ({ signal }) =>
      api.teacherClasses.work(
        { signal },
        { page, page_size: WORK_PAGE_SIZE, history }
      ),
    ...loadOptions,
    placeholderData: (data, prev) =>
      prev?.queryKey[1] === userId ? keepNonEmptyPage(data) : undefined,
    gcTime: 0
  });
  if (work.isSuccess && !work.isPlaceholderData && !work.isFetching) {
    const lastPage = Math.max(1, Math.ceil(work.data.total / WORK_PAGE_SIZE));
    if (page > lastPage) setPage(lastPage);
  }
  return { page, setPage, history, setHistory, refresh, work };
}

export function StudentClasses({
  list,
  onTaskOpen
}: {
  list: ReturnType<typeof useStudentClassList>;
  onTaskOpen?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const t = useWebText(webClass);
  const { page, setPage, history, setHistory, refresh, work } = list;
  return (
    <section
      className="space-y-3 sm:space-y-4"
      aria-label={t("webClass:class_tasks")}
    >
      <TaskSectionHeader
        title={t("webClass:class_tasks")}
        tone="classroom"
        count={work.data?.total}
      >
        <TaskHistorySwitch
          history={history}
          onChange={(value) => {
            setHistory(value);
            setPage(1);
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="touch-target"
          aria-label={t("webClass:refresh")}
          disabled={work.isFetching}
          onClick={refresh}
        >
          <RefreshCw aria-hidden className="size-4" />
        </Button>
      </TaskSectionHeader>
      <UpdatingList busy={work.isPlaceholderData}>
        {work.isError || !work.data ? (
          <Load query={work} compact />
        ) : work.data.items.length > 0 ? (
          <ul className={taskGrid}>
            {work.data.items.map((w) => (
              <ClassWorkCard key={w.id} work={w} onTaskOpen={onTaskOpen} />
            ))}
          </ul>
        ) : (
          <ListEmpty
            variant="compact"
            description={t(
              history ? "webClass:no_history_tasks" : "webClass:no_tasks"
            )}
          />
        )}
        {work.isSuccess && (
          <Pager
            page={page}
            total={Math.ceil(work.data.total / WORK_PAGE_SIZE)}
            onChange={setPage}
          />
        )}
      </UpdatingList>
    </section>
  );
}
function ClassWorkCard({
  work: w,
  onTaskOpen
}: {
  work: ClassWork;
  onTaskOpen?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const t = useWebText(webClass);
  const names = Array.from(new Set(w.class_names));
  const { daily, value, total } = workProgress(w);
  const statusLabel = useTaskStatusLabel(w.status, true);
  const label = t(daily ? "webClass:today" : "webClass:coverage");
  return (
    <TaskWaterCard
      action={
        w.status === "ready" && w.progress.total > 0
          ? {
              href: "/student/class-tasks/" + w.id,
              label: t(
                w.progress.answered ? "webClass:resume" : "webClass:start"
              ),
              onClick: onTaskOpen
            }
          : w.assignment_version === 2
            ? {
                href: "/student/class-tasks/" + w.id + "/details",
                label: t("webClass:view_task"),
                onClick: onTaskOpen
              }
            : undefined
      }
      title={w.kind === "fixed" ? t("webClass:fixed") : w.name}
      tone={w.status === "expired" ? "inactive" : "classroom"}
      status={statusLabel}
      completed={w.status === "completed" || w.status === "today_completed"}
      subtitle={
        (names.length > 0 || w.end_date || w.blocked) && (
          <p className="flex flex-wrap gap-x-3 text-xs leading-5">
            {names.length > 0 && (
              <span className="min-w-0 break-words">
                {names[0]}
                {names.length < w.class_names.length
                  ? t("webClass:class_count", { n: w.class_names.length })
                  : names.length > 1 &&
                    ` · ${t("webClass:other_classes", { n: names.length - 1 })}`}
              </span>
            )}
            {w.end_date && (
              <span>
                {t("webClass:ends")} {w.end_date}
              </span>
            )}
            {w.blocked && (
              <span className="font-semibold">{t("webClass:blocked")}</span>
            )}
          </p>
        )
      }
      progress={{ value, max: total, label }}
      summary={
        total > 0 ? (
          <span>
            {label} {value} / {total}
          </span>
        ) : w.status === "empty" && w.kind === "fixed" ? (
          <span>{t("webClass:starter_wait")}</span>
        ) : w.status === "ready" && !w.progress.total ? (
          <span>{t("webClass:no_goals")}</span>
        ) : null
      }
    >
      {w.status === "expired" && <p>{t("webClass:expired_hint")}</p>}
      <p>
        <TaskKind kind={w.kind} />
      </p>
      {names.length > 1 && <p>{names.join(" · ")}</p>}
      {daily && w.progress.total > 0 && (
        <p>
          {t("webClass:total_progress")} {w.progress.covered} /{" "}
          {w.progress.total}
        </p>
      )}
      {w.wordlists.length > 0 && (
        <p>
          {t("webClass:sources")} · {w.wordlists.join(" · ")}
        </p>
      )}
      {w.revision > 1 && (w.added > 0 || w.removed > 0) && (
        <p>{t("webClass:updated", { added: w.added, removed: w.removed })}</p>
      )}
    </TaskWaterCard>
  );
}

function workProgress(w: ClassWork) {
  const daily =
    w.kind === "daily" &&
    !["ended", "partial", "completed", "expired"].includes(w.status);
  return {
    daily,
    value: daily ? w.today_answered : w.progress.covered,
    total: daily ? w.today_total : w.progress.total
  };
}

function WorkInfo({
  work: w,
  back
}: {
  work: ClassWork;
  back: { href: string; label: string };
}) {
  const t = useWebText(webClass);
  const names = Array.from(new Set(w.class_names));
  const status = useTaskStatusLabel(w.status, true);
  const { daily, value, total } = workProgress(w);
  const label = t(daily ? "webClass:today" : "webClass:total_progress");
  const kind = t(
    w.kind === "fixed"
      ? "webClass:fixed"
      : w.kind === "daily"
        ? "webClass:daily"
        : "webClass:longterm"
  );
  const classes =
    names.join(" · ") +
    (names.length < w.class_names.length
      ? t("webClass:class_count", { n: w.class_names.length })
      : "");
  return (
    <>
      <div className="col-span-full -mb-4 min-w-0 [overflow-wrap:anywhere]">
        <PageHeader
          back={back}
          eyebrow={[classes, w.kind === "fixed" ? null : kind]
            .filter(Boolean)
            .join(" · ")}
          title={w.kind === "fixed" ? kind : w.name}
        />
      </div>
      <div className="min-w-0 space-y-3">
        <TaskWaterCard
          as="article"
          heading="h2"
          compact
          detail={daily ? "count" : "percent"}
          title={label}
          subtitle={null}
          tone={w.status === "expired" ? "inactive" : "classroom"}
          status={status}
          completed={w.status === "completed" || w.status === "today_completed"}
          progress={{ value, max: total, label }}
          summary={
            w.progress.total > 0 && (
              <span>
                {t("webClass:total_progress")} {w.progress.covered} /{" "}
                {w.progress.total}
              </span>
            )
          }
        />
        {w.kind === "daily" && !daily && (
          <p className={hint}>
            {t("webClass:today")} {w.today_answered} / {w.today_total}
          </p>
        )}
        {!!w.batch_total && w.status === "ready" && (
          <p className={hint}>
            {t("webClass:batch")} {w.batch_answered} / {w.batch_total}
          </p>
        )}
        {!!w.shortfall && (
          <p className={hint}>{t("webClass:gap_count", { n: w.shortfall })}</p>
        )}
        {!!w.invalid_count && (
          <p className={hint}>
            {t("webClass:unavailable_count", { n: w.invalid_count })}
          </p>
        )}
        {w.end_date && (
          <p className={hint}>
            {w.assignment_version === 2
              ? t("webClass:due_time", { date: firstEndDate(w.end_date, 2) })
              : t("webClass:ends") + " " + w.end_date}
          </p>
        )}
        {w.wordlists.length > 0 && (
          <details className="break-words text-sm text-foreground-muted">
            <summary className="cursor-pointer py-1 font-medium">
              {t("webClass:task_information")} · {t("webClass:sources")}{" "}
              {w.wordlists.length}
            </summary>
            <p className="mt-2">{w.wordlists.join(" · ")}</p>
          </details>
        )}
        {w.blocked && (
          <p className="text-sm text-danger">{t("webClass:blocked")}</p>
        )}

        {w.revision > 1 && (w.added > 0 || w.removed > 0) && (
          <p className={hint}>
            {t("webClass:updated", { added: w.added, removed: w.removed })}
          </p>
        )}
        {w.status === "ready" && !w.progress.total && (
          <p className={hint}>{t("webClass:no_goals")}</p>
        )}
      </div>
    </>
  );
}
export function StudentWorkDetails({ id }: { id: string }) {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? (
    <WorkDetails key={userId + id} userId={userId} id={id} />
  ) : null;
}
function WorkDetails({ id, userId }: { id: string; userId: string }) {
  const t = useWebText(webClass),
    task = useWebText(webTask);
  const q = useQuery({
    queryKey: ["class-student", userId, "detail", id],
    queryFn: ({ signal }) => api.teacherClasses.workDetail(id, { signal }),
    refetchOnMount: "always"
  });
  const w = q.data;
  const [practicing, setPracticing] = useState(false);
  // can_remedy 控制进入。最后一题交卷后的后台回读不能提前卸载本题反馈。
  if (w && practicing && ![401, 403, 404].includes(httpStatus(q.error)))
    return (
      <RemedySession
        key={userId + id}
        work={w}
        userId={userId}
        back={{ href: "/student/practice", label: t("webClass:my_tasks") }}
        exit={() => {
          setPracticing(false);
          void q.refetch();
        }}
      />
    );
  return (
    <PageShell>
      <div className="grid gap-6">
        {q.isError ? (
          <PageNotice tone="error">
            {task("webTask:request_failed_try_again")}
            <Button variant="link" onClick={() => void q.refetch()}>
              {task("webTask:retry")}
            </Button>
          </PageNotice>
        ) : !w ? (
          <p role="status">{task("webTask:loading_tasks")}</p>
        ) : (
          <>
            <WorkInfo
              work={w}
              back={{
                href: "/student/practice",
                label: t("webClass:my_tasks")
              }}
            />
            {w.can_remedy && (
              <RemedyLink work={w} start={() => setPracticing(true)} />
            )}
            {w.status === "ready" && w.progress.total > 0 && (
              <Button asChild>
                <Link prefetch={false} href={"/student/class-tasks/" + id}>
                  {task(
                    workProgress(w).value
                      ? "webTask:continue_practice"
                      : "webTask:start_practice"
                  )}
                </Link>
              </Button>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}

export function StudentExercise({
  id,
  classId,
  fromHome
}: {
  id: string;
  classId?: string;
  fromHome?: boolean;
}) {
  const user = useUserStore((s) => s.user);
  const t = useWebText(webClass);
  if (user && !user.roles.includes("student"))
    return (
      <PageShell>
        <PageNotice tone="error">{t("webClass:teacher_limit")}</PageNotice>
      </PageShell>
    );
  return user ? (
    <Exercise
      key={user.id + id}
      userId={user.id}
      id={id}
      classId={classId}
      fromHome={fromHome}
    />
  ) : null;
}
function Exercise({
  id,
  userId,
  classId,
  fromHome
}: {
  id: string;
  userId: string;
  classId?: string;
  fromHome?: boolean;
}) {
  const t = useWebText(webClass);
  const shell = useWebText(webShell);
  const back = classId
    ? {
        label: t("webClass:detail"),
        href: studentClassPath(classId) + "?tab=tasks"
      }
    : fromHome
      ? {
          label: shell("webShell:learning_home"),
          href: "/student/home?panel=tasks"
        }
      : { label: t("webClass:my_tasks"), href: "/student/practice" };
  const [round, advance] = useState(0);
  const advanceClick = useAdvanceClickGuard();
  const [practicing, setPracticing] = useState(false);
  const [resumed, continueBatch] = useState(0);
  const q = useQuery({
    queryKey: ["class-turn", userId, id, round],
    queryFn: ({ signal }) => api.teacherClasses.next(id, { signal }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });
  const data = q.isError ? undefined : q.data;
  const advanceQuestion = () => advance((n) => n + 1);
  const exercise = data?.question;
  const fallback = <PageHeader back={back} title={t("webClass:class_tasks")} />;
  if (!data)
    return (
      <PageShell>
        {fallback}
        <Load query={q} />
      </PageShell>
    );
  const { work } = data;
  const ready = exercise && work.status === "ready";
  const batchDone =
    ready &&
    round > resumed &&
    work.batch_answered === 0 &&
    (work.kind === "daily" ? work.today_answered : work.progress.answered) > 0;
  if (practicing && work.can_remedy)
    return (
      <RemedySession
        key={work.id}
        work={work}
        userId={userId}
        back={back}
        exit={() => {
          setPracticing(false);
          advanceQuestion();
        }}
      />
    );
  if (ready && !batchDone)
    return (
      <QuestionSession
        advanceClick={advanceClick}
        work={work}
        userId={userId}
        back={back}
        exercise={exercise}
        next={advanceQuestion}
      />
    );
  const completed =
    work.status === "completed" || work.status === "today_completed";
  return (
    <PageShell size="lg">
      <section className={exerciseGrid}>
        <WorkInfo work={work} back={back} />
        <div className="glass min-w-0 space-y-5 rounded-3xl p-6 text-center">
          {batchDone && (
            <>
              <h2 className="text-xl font-bold">{t("webClass:batch_done")}</h2>
              <Button type="button" onClick={() => continueBatch(round)}>
                {t("webClass:next_batch")}
              </Button>
            </>
          )}
          {completed && (
            <h2 className="text-xl font-bold">
              {t(
                work.status === "completed"
                  ? "webClass:completed"
                  : "webClass:done_today"
              )}
            </h2>
          )}
          {work.can_remedy && (
            <RemedyLink work={work} start={() => setPracticing(true)} />
          )}
          {completed && (
            <NextStudyTask
              key={id}
              userId={userId}
              exclude={id}
              showBack={false}
            />
          )}
          {work.status === "expired" && (
            <p className={hint}>{t("webClass:expired_hint")}</p>
          )}
          {!batchDone && work.status === "ready" && work.progress.total > 0 && (
            <p className={hint}>{t("webClass:no_goals")}</p>
          )}
          <Button variant="outline" asChild>
            <Link href={back.href}>{back.label}</Link>
          </Button>
        </div>
      </section>
    </PageShell>
  );
}

const exerciseGrid =
  "grid items-start gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-6";
type SessionContext = {
  work: ClassWork;
  userId: string;
  back: { href: string; label: string };
};
function RemedyLink({ work, start }: { work: ClassWork; start: () => void }) {
  const t = useWebText(webClass);
  return (
    <div className="space-y-2">
      <p className={hint}>
        {t("webClass:remedy_note")}{" "}
        {work.remedy_days_left != null &&
          work.remedy_days_left > 0 &&
          t("webClass:remedy_remaining", { n: work.remedy_days_left })}
      </p>
      <Button type="button" variant="outline" onClick={start}>
        {t("webClass:remedy")}
      </Button>
    </div>
  );
}
function RemedySession({
  work,
  userId,
  back,
  exit
}: SessionContext & { exit: () => void }) {
  const t = useWebText(webClass);
  const [key, renew] = useState(randomUuid);
  const advanceClick = useAdvanceClickGuard();
  const q = useQuery({
    queryKey: ["class-remedy", userId, work.id, key],
    queryFn: ({ signal }) =>
      api.teacherClasses.nextRemedy(
        work.id,
        { idempotency_key: key },
        { signal }
      ),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false
  });
  const data = q.isSuccess ? q.data : undefined;
  if (data?.status === "ready" && data.question && data.remedy_id)
    return (
      <QuestionSession
        advanceClick={advanceClick}
        work={work}
        userId={userId}
        exercise={data.question}
        back={back}
        next={() => renew(randomUuid())}
        remedy
      />
    );
  return (
    <PageShell>
      <PageHeader back={back} title={work.name} />
      {!data ? (
        <Load query={q} />
      ) : (
        <p className={hint}>
          {t(
            data.status === "waiting"
              ? "webClass:remedy_wait"
              : "webClass:remedy_done"
          )}
        </p>
      )}
      <Button type="button" variant="outline" onClick={exit}>
        {t("webClass:remedy_back")}
      </Button>
    </PageShell>
  );
}

function QuestionSession({
  work,
  userId,
  back,
  exercise,
  next,
  remedy,
  advanceClick
}: SessionContext & {
  advanceClick: ReturnType<typeof useAdvanceClickGuard>;
  exercise: ClassExercise;
  next: () => void;
  remedy?: boolean;
}) {
  const t = useWebText(webClass);
  const fallback = <PageHeader back={back} title={t("webClass:class_tasks")} />;
  const common = { work, userId, questionId: exercise.id, next, remedy };
  const spoken = exercise.follow_along;
  return (
    <PageShell size={spoken ? "sm" : "lg"}>
      {spoken && fallback}
      {remedy && <p className={hint}>{t("webClass:remedy_note")}</p>}
      <section
        className={spoken ? cn(panelClass, "space-y-5") : exerciseGrid}
        onClickCapture={advanceClick.guard}
      >
        {spoken ? (
          <ClassSpokenAnswer
            key={exercise.id}
            {...common}
            canSkip={exercise.can_skip}
            question={spoken}
            rememberAdvance={advanceClick.remember}
          />
        ) : exercise.translation ? (
          <ClassTranslationAnswer
            key={exercise.id}
            {...common}
            question={exercise.translation}
            fallback={<div className="col-span-full">{fallback}</div>}
            renderProgress={(current) => (
              <WorkInfo back={back} work={current} />
            )}
          />
        ) : (
          <Answer
            key={exercise.id}
            work={work}
            userId={userId}
            id={work.id}
            question={exercise}
            next={next}
            back={back}
            remedy={remedy}
          />
        )}
      </section>
    </PageShell>
  );
}
// 每次都从取题时的快照推导反馈，重试或重渲染不会重复累计。下一次取题使用服务端进度。
function answeredWork(work: ClassWork, result: ClassAnswer): ClassWork {
  const p = work.progress;
  const covered = Math.min(p.total, p.covered + 1);
  const daily = work.kind === "daily" && work.today_total > 0;
  const today = daily
    ? Math.min(work.today_total, work.today_answered + 1)
    : work.today_answered;
  const done = p.total > 0 && covered === p.total && !work.blocked;
  return {
    ...work,
    status: done
      ? "completed"
      : daily && today === work.today_total
        ? "today_completed"
        : work.status,
    today_answered: today,
    batch_answered:
      work.batch_answered === undefined ? undefined : work.batch_answered + 1,
    progress: {
      ...p,
      covered,
      answered: p.answered + 1,
      graded: p.graded + Number(result.graded !== false),
      correct: p.correct + Number(result.correct)
    }
  };
}
function Answer({
  id,
  userId,
  work,
  question: q,
  remedy,
  back,
  next
}: {
  id: string;
  userId: string;
  work: ClassWork;
  question: ClassExercise;
  remedy?: boolean;
  back: { label: string; href: string };
  next: () => void;
}) {
  const t = useWebText(webClass);
  const questionText = useWebText(webTask);
  const [answer, set] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const dictation = q.question_type === "dictation";
  const [heard, setHeard] = useState(false);
  const meaning = q.meaning_choice;
  const multi = q.multi_select;
  const choices =
    (meaning ?? multi)?.options ??
    q.options.map((option) => ({ option_id: option, definition: option }));
  const characters = Array.from(multi?.text ?? "");
  const [key, renew] = useState(randomUuid);
  const client = useQueryClient();
  const result = useMutation({
    mutationFn: () =>
      submitClassAnswer(
        id,
        {
          question_id: q.id,
          answer: answer.trim(),
          ...(multi ? { selected_option_ids: selectedIds } : {}),
          idempotency_key: key
        },
        remedy
      ),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["class-student", userId] });
      void client.invalidateQueries({ queryKey: ["study", userId] });
    }
  });
  const invalid = httpStatus(result.error) === 400;
  const length = Array.from(answer.trim()).length;
  const tooLong = !choices.length && length > 200;
  function edit(value: string) {
    if (invalid) {
      result.reset();
      renew(randomUuid());
    }
    set(value);
  }
  const feedback =
    result.data && !remedy ? answeredWork(work, result.data) : work;
  const finished =
    !remedy &&
    (feedback.status === "completed" || feedback.status === "today_completed");
  const canSubmit =
    (multi ? selectedIds.length > 0 : !!answer.trim()) &&
    (!dictation || heard) &&
    !tooLong &&
    !invalid &&
    !result.isPending &&
    !result.data;
  if ([403, 404, 409, 422].includes(httpStatus(result.error)))
    return (
      <>
        <div className="col-span-full">
          <PageHeader back={back} title={t("webClass:class_tasks")} />
        </div>
        {httpStatus(result.error) === 422 ? (
          <p role="alert" className="text-sm text-danger">
            {t("webClass:answer_invalid")}
          </p>
        ) : (
          <Problem error={result.error} />
        )}
        <Button type="button" onClick={next}>
          {t("webClass:refresh")}
        </Button>
      </>
    );
  return (
    <>
      <WorkInfo back={back} work={feedback} />
      <form
        className="glass min-w-0 space-y-5 rounded-3xl p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) result.mutate();
        }}
      >
        <fieldset
          disabled={!result.isIdle && !invalid}
          className="min-w-0 space-y-4"
        >
          <legend className="mb-4 break-words text-2xl font-semibold">
            {multi ? (
              <>
                {characters.slice(0, multi.highlight_start).join("")}
                <span className="text-primary underline">
                  {characters
                    .slice(multi.highlight_start, multi.highlight_end)
                    .join("")}
                </span>
                {characters.slice(multi.highlight_end).join("")}
              </>
            ) : dictation ? (
              <DictationPrompt text={q.definition} />
            ) : (
              (meaning?.spelling ?? q.definition)
            )}{" "}
            <span className={hint}>{q.part_of_speech}</span>
          </legend>
          {dictation && (
            <DictationAudio
              classMode={remedy ? "remedy" : "main"}
              runId={id}
              questionId={q.id}
              autoplay={!result.data}
              onHeard={() => setHeard(true)}
            />
          )}
          {(meaning || multi) && (
            <p className={hint}>
              {questionText(
                multi
                  ? "webTask:choose_all_meanings"
                  : "webTask:choose_correct_meaning"
              )}
            </p>
          )}
          {choices.length ? (
            <div
              className={cn(
                "grid gap-3",
                choices.every((option) => option.definition.length <= 12)
                  ? "grid-cols-2"
                  : "sm:grid-cols-2"
              )}
            >
              {choices.map((option) => (
                <label
                  className="flex min-w-0 cursor-pointer items-center gap-2 rounded-2xl border border-border p-3 sm:p-4 has-checked:border-primary has-checked:bg-primary-muted"
                  key={option.option_id}
                >
                  <input
                    type={multi ? "checkbox" : "radio"}
                    name="choice"
                    className="size-4 shrink-0 accent-primary"
                    checked={
                      multi
                        ? selectedIds.includes(option.option_id)
                        : answer === option.option_id
                    }
                    onChange={(e) => {
                      if (!multi) {
                        edit(option.option_id);
                        return;
                      }
                      edit("");
                      setSelectedIds(
                        e.target.checked
                          ? [...selectedIds, option.option_id]
                          : selectedIds.filter((id) => id !== option.option_id)
                      );
                    }}
                  />
                  <span
                    className={cn(
                      "min-w-0 break-words",
                      !meaning && !multi && "tsz-words"
                    )}
                  >
                    {option.definition}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="class-answer">{t("webClass:answer")}</Label>
                {length > 0 && (
                  <span
                    id="class-answer-length"
                    className={cn(
                      "text-xs tabular-nums",
                      tooLong ? "text-danger" : "text-foreground-muted"
                    )}
                  >
                    {length} / 200
                  </span>
                )}
              </div>
              <Input
                id="class-answer"
                className="tsz-words"
                value={answer}
                onChange={(e) => edit(e.target.value)}
                aria-invalid={invalid || tooLong}
                aria-describedby={length ? "class-answer-length" : undefined}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                autoCorrect="off"
              />
            </div>
          )}
        </fieldset>
        {invalid ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-danger">
              {t("webClass:answer_invalid")}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={next}>
              {t("webClass:refresh")}
            </Button>
          </div>
        ) : (
          <Problem error={result.error} />
        )}
        {result.data ? (
          <>
            <div role="status" className="rounded-2xl bg-muted/70 p-4">
              <span
                className={
                  result.data.graded === false
                    ? "text-foreground-muted"
                    : result.data.correct
                      ? "text-success"
                      : "text-danger"
                }
              >
                {t(
                  result.data.graded === false
                    ? "webClass:ungraded"
                    : result.data.correct
                      ? "webClass:correct"
                      : "webClass:wrong"
                )}
              </span>{" "}
              <strong className="tsz-words break-words">
                {result.data.answer}
              </strong>
            </div>
            {finished && work.assignment_version !== 2 && (
              <NextStudyTask userId={userId} exclude={id} showBack={false} />
            )}
            {finished && work.assignment_version !== 2 ? (
              <Button className="min-h-12 w-full" asChild>
                <Link href={back.href}>{back.label}</Link>
              </Button>
            ) : (
              <Button className="min-h-12 w-full" type="button" onClick={next}>
                {t(finished ? "webClass:view_task" : "webClass:next")}
              </Button>
            )}
          </>
        ) : (
          <Button
            className="min-h-12 w-full"
            type="submit"
            disabled={!canSubmit}
          >
            {t(result.isPending ? "webClass:posting" : "webClass:submit")}
          </Button>
        )}
      </form>
    </>
  );
}
