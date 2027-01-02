"use client";

import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { getReloadProtection, useReloadProtection } from "@tsz/shared/recovery";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton, UpdatingList } from "@/features/shell/Loading";
import { webClass } from "@/i18n/messages/class";
import {
  StudentClasses,
  useStudentClassList
} from "@/features/class/components/StudentClasses";
import { randomUuid } from "@tsz/shared";

import { localText, type WebNotice } from "@/i18n/catalog";
import { useWebLocale, useWebText } from "@/i18n/client";

import { webShell } from "@/i18n/messages/shell";
import { SkillPractice } from "./SkillPractice";
import { webTask } from "@/i18n/messages/task";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type MouseEventHandler,
  type ReactNode
} from "react";
import { onlineManager, useQuery, useQueryClient } from "@tanstack/react-query";
import { flushSync } from "react-dom";
import Link from "next/link";
import { isStartBusy, useFirstPage } from "./usePlanStart";
import { learningError, useOperation, useTaskAction } from "./useTaskAction";
export { learningError } from "./useTaskAction";
import { StudyBoard, NextStudyTask } from "./StudyBoard";
import {
  ArrowRight,
  CalendarCheck,
  Clock3,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Plus,
  X
} from "@/icons";
import {
  Button,
  Popover,
  PopoverTrigger,
  PopoverContent
} from "@nyaapet/ui/components";
import {
  ClientResponseError,
  RequestTimeoutError,
  HttpError
} from "@tsz/api-client";
import type {
  LearningPlan,
  LearningRunState,
  LearningQuestion,
  LearningQuestionPageResponse,
  LearningQuestionType,
  LearningTranslationAction,
  SubmitLearningAnswer,
  SubmitLearningTranslation
} from "@tsz/types";
import { api } from "@/lib/request";
import { cn } from "@nyaapet/ui/lib/cn";
import { LearningProgressBar as ProgressBar } from "./LearningProgressBar";
import {
  TaskSectionHeader,
  TaskWaterCard,
  taskGrid,
  personalTaskTone
} from "./TaskWaterCard";
import { LearningPlanCreator } from "./LearningPlanCreator";
import {
  SingleChoiceQuestion,
  ChoiceHistoryExplanation
} from "./SingleChoiceQuestion";
import { SpellingFeedback } from "./SpellingFeedback";
import { SpellingPart } from "./SpellingPart";
import { usePracticeViewport } from "./usePracticeViewport";
import {
  ChoiceAnswerField,
  HighlightedUsage,
  choiceInstruction
} from "./ChoiceAnswerField";
import { AnswerDetails } from "./AnswerDetails";
import {
  HandwritingAnswerField,
  type SpellingInputState
} from "./HandwritingAnswerField";
import {
  TranslationQuestion,
  translationMeaning,
  translationVerdicts
} from "./TranslationQuestion";
import { FollowAlongQuestion } from "@/features/practice/components/FollowAlongQuestion";
import { useAdvanceClickGuard } from "@/features/practice/useAdvanceClickGuard";
import { FollowAlongRecap } from "@/features/practice/components/FollowAlongRecap";
import {
  PracticeStage,
  PracticeStageAction,
  PracticeStagePrompt,
  SummaryRatioCard
} from "@/features/practice/components/PracticeStage";
import { PlanCoverage, planStatusLabels } from "./PlanCoverage";
import { listPlans, detailPlan, historyPlans } from "./plan-api";
import {
  LearningAnswerAudio,
  LearningReadings,
  LearningPronunciationButton
} from "./LearningAnswerAudio";
import { LearningRewardSummary } from "@/features/coins/LearningRewardSummary";
import { useUserStore } from "@/stores/user";
import { buttonClass, primaryButtonClass } from "@/features/wordlist/reading";
import {
  PageHeader,
  PageNotice,
  PageShell,
  Pager,
  Segmented,
  panelClass
} from "@/features/shell/Page";
const adaptiveLabels = {
  independent: "webTask:adaptive_independent",
  corrected: "webTask:adaptive_corrected",
  partial: "webTask:adaptive_partial",
  weak: "webTask:adaptive_weak",
  insufficient: "webTask:adaptive_insufficient",
  spoken: "webTask:adaptive_spoken"
} as const;
const phaseMessageKeys = {
  follow_along: "webTask:phase_follow_along",
  single_choice: "webTask:phase_single_choice",
  dictation: "webTask:phase_dictation",
  multi_select: "webTask:phase_multi_select",
  translation: "webTask:phase_translation"
} as const;
const field =
  "mt-2 block min-h-11 w-full rounded-2xl border border-border bg-surface px-4 text-sm text-foreground transition-shadow placeholder:text-foreground-subtle focus:outline-2 focus:outline-offset-2 focus:outline-primary focus-visible:border-primary/50 focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-50";
const box = `${panelClass} space-y-6`;
const sectionTitle = "text-lg font-bold tracking-tight text-foreground";
const alertText = "text-sm text-danger";
const hintText = "text-sm leading-6 text-foreground-muted";
const retryLink =
  "ml-1 font-medium text-primary underline-offset-4 hover:underline";
function isSpellingPrompt(q?: LearningQuestion) {
  return (
    !!q &&
    !q.follow_along &&
    !q.translation &&
    !q.meaning_choice &&
    !q.options &&
    !q.multi_select
  );
}
function isSpellingQuestionType(type: LearningQuestionType) {
  return type === "spelling_zh_to_en" || type === "form_spelling_zh_to_en";
}
function questionTypeLabel(type?: string, types?: LearningQuestionType[]) {
  if (
    types?.includes("translation_zh_to_en") ||
    type === "translation_zh_to_en"
  ) {
    return localText(
      webTask,
      types && types.length > 1
        ? "webTask:translation_mixed"
        : "webTask:translation"
    );
  }
  const followAlong = types?.includes("follow_along");
  const spelling = types?.some(isSpellingQuestionType);
  const single =
    types?.includes("choice_en_to_zh") || types?.includes("choice_zh_to_en");
  if (
    type === "multi_select_en_to_zh" ||
    types?.includes("multi_select_en_to_zh")
  ) {
    return localText(
      webTask,
      followAlong
        ? single
          ? spelling
            ? "webTask:meaning_multi_single_spelling_and_follow_along"
            : "webTask:meaning_multi_single_and_follow_along"
          : spelling
            ? "webTask:meaning_multi_spelling_and_follow_along"
            : "webTask:meaning_multi_and_follow_along"
        : single
          ? spelling
            ? "webTask:meaning_multi_single_spelling"
            : "webTask:meaning_multi_single"
          : spelling
            ? "webTask:meaning_multi_spelling"
            : "webTask:meaning_multi"
    );
  }
  if (followAlong || type === "follow_along") {
    return localText(
      webTask,
      single && spelling
        ? "webTask:choice_spelling_and_follow_along"
        : single
          ? "webTask:choice_and_follow_along"
          : spelling
            ? "webTask:spelling_and_follow_along"
            : "webTask:follow_along"
    );
  }
  if (type === "choice_en_to_zh" || types?.includes("choice_en_to_zh")) {
    return localText(
      webTask,
      spelling
        ? "webTask:english_meaning_choice_and_spelling"
        : "webTask:english_meaning_choice"
    );
  }
  if (types?.includes("choice_zh_to_en") && spelling)
    return localText(
      webTask,
      "webTask:chinese_definition_multiple_choice_and_spelling"
    );
  return type === "choice_zh_to_en"
    ? localText(webTask, "webTask:chinese_definition_multiple_choice")
    : localText(webTask, "webTask:chinese_definition_spelling");
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl bg-muted/70 px-4 py-3">
      <dt className="text-xs text-foreground-muted">{label}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums tracking-tight text-foreground">
        {value}
      </dd>
    </div>
  );
}

export const runLabels: Record<LearningRunState, WebNotice> = {
  active: localText(webTask, "webTask:in_progress"),
  completed: localText(webTask, "webTask:completed"),
  expired: localText(webTask, "webTask:expired"),
  invalidated: localText(webTask, "webTask:source_invalidated"),
  cancelled: localText(webTask, "webTask:cancelled")
};
/** 恢复动作只读传输类型和稳定错误码，不依赖后端 detail 的语言。 */
export function learningReloadSuggested(error: unknown): boolean {
  return (
    error instanceof ClientResponseError ||
    (error instanceof RequestTimeoutError &&
      !["GET", "HEAD"].includes(error.method)) ||
    (error instanceof HttpError &&
      ["learning_task_conflict", "learning_run_unavailable"].includes(
        error.code ?? ""
      ))
  );
}

function Student({ children }: { children: (id: string) => ReactNode }) {
  const uiText = useWebText(webTask);
  const user = useUserStore((s) => s.user);
  if (!user) return null;
  if (!user.roles.includes("student"))
    return (
      <PageShell>
        <PageNotice tone="error">
          {uiText("webTask:you_need_a_student_role_to_use_learning_tasks")}
        </PageNotice>
      </PageShell>
    );
  return children(user.id);
}
function translationAdvanced(
  question: LearningQuestion | undefined,
  action: LearningTranslationAction["action"]
) {
  if (!question) return false;
  if (question.answered || !question.content_available) return true;
  const translation = question.translation;
  if (!translation) return false;
  switch (action) {
    case "submit":
      return translation.first_answer !== undefined;
    case "rewrite":
      return translation.rewrite_answer !== undefined;
    case "retry":
      return translation.stage !== "review" || !translation.can_retry;
    case "reveal":
      return false;
  }
}

export function LearningTaskList() {
  return (
    <Student>
      {(id) => (
        <StudyBoard key={id} userId={id} fallback={<TaskList userId={id} />} />
      )}
    </Student>
  );
}
function TaskList({ userId }: { userId: string }) {
  const classText = useWebText(webClass);
  const shellText = useWebText(webShell);
  const uiText = useWebText(webTask);
  const client = useQueryClient();
  const [returnKey] = useState(() => [
    "class-view",
    userId,
    "student-task-return"
  ]);
  const [saved] = useState(() =>
    client.getQueryData<{
      page: number;
      archived: boolean;
      classes: { page: number; history: boolean };
      scroll: number;
    }>(returnKey)
  );
  const [page, setPage] = useState(saved?.page ?? 1);
  const [archived, setArchived] = useState(saved?.archived ?? false);
  const classList = useStudentClassList(userId, saved?.classes);
  const restoreScroll = useRef(saved?.scroll);
  const q = useQuery({
    queryKey: [
      "learning-plans",
      userId,
      "v1-with-legacy",
      "tasks",
      page,
      archived
    ],
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) =>
      listPlans({ page, state: archived ? "archived" : "active" }, { signal }),
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === userId ? keepNonEmptyPage(data) : undefined
  });

  useEffect(() => {
    if (
      restoreScroll.current === undefined ||
      !q.isSuccess ||
      !classList.work.isSuccess
    )
      return;
    const frame = window.requestAnimationFrame(() => {
      const scroll = restoreScroll.current;
      if (scroll === undefined) return;
      restoreScroll.current = undefined;
      client.removeQueries({ queryKey: returnKey, exact: true });
      window.scrollTo(0, scroll);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [classList.work.isSuccess, client, q.isSuccess, returnKey]);

  function remember(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    restoreScroll.current = undefined;
    client.setQueryDefaults(returnKey, { gcTime: Infinity });
    client.setQueryData(returnKey, {
      page,
      archived,
      classes: { page: classList.page, history: classList.history },
      scroll: window.scrollY
    });
  }

  return (
    <PageShell size="lg">
      <PageHeader
        title={uiText("webTask:my_tasks")}
        actions={
          <>
            <Popover>
              <PopoverTrigger
                aria-label={uiText("webTask:progress_rules")}
                className="touch-target inline-flex size-9 items-center justify-center rounded-full text-foreground-muted hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
              >
                <CircleHelp aria-hidden className="size-5" />
              </PopoverTrigger>
              <PopoverContent
                aria-label={uiText("webTask:progress_rules")}
                className="p-4 text-sm leading-6"
              >
                {uiText("webTask:task_list_progress_help")}
              </PopoverContent>
            </Popover>
            <Button asChild size="sm" variant="outline">
              <Link href="/student/check-ins">
                <CalendarCheck aria-hidden className="size-4" />
                {shellText("webShell:check_ins")}
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/student/tasks/new">
                <Plus className="size-4" aria-hidden />
                {uiText("webTask:create_task")}
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-7 sm:space-y-9">
        <LearningRewardSummary key={userId} userId={userId} taskList />
        <StudentClasses list={classList} onTaskOpen={remember} />
        <section
          className="space-y-3 sm:space-y-4"
          aria-label={classText("webClass:personal")}
        >
          <TaskSectionHeader
            title={classText("webClass:personal")}
            tone="personal"
            count={q.data?.pagination.total}
          >
            <Segmented
              label={uiText("webTask:task_status")}
              value={archived}
              options={[
                { value: false, label: uiText("webTask:in_progress") },
                { value: true, label: uiText("webTask:archived") }
              ]}
              onChange={(value) => {
                setArchived(value);
                setPage(1);
              }}
            />
          </TaskSectionHeader>
          {q.isError ? (
            <PageNotice tone="error">
              {uiText(learningError(q.error))}
              <button className={retryLink} onClick={() => void q.refetch()}>
                {uiText("webTask:retry")}
              </button>
            </PageNotice>
          ) : q.isPending ? (
            <ListSkeleton rows={1}>
              {uiText("webTask:loading_tasks")}
            </ListSkeleton>
          ) : (
            <UpdatingList busy={q.isPlaceholderData}>
              {q.data.items.length === 0 && (
                <ListEmpty
                  variant="compact"
                  description={uiText(
                    archived
                      ? "webTask:no_archived_tasks"
                      : "webTask:no_personal_tasks"
                  )}
                >
                  {!archived && (
                    <Button variant="link" className="min-h-11 gap-1" asChild>
                      <Link href="/student/tasks/new">
                        {uiText("webTask:create_task")}
                        <ArrowRight aria-hidden className="size-4" />
                      </Link>
                    </Button>
                  )}
                </ListEmpty>
              )}
              <ul className={taskGrid}>
                {q.data.items.map((plan) => (
                  <PersonalTaskCard
                    key={plan.task.id}
                    plan={plan}
                    onTaskOpen={remember}
                  />
                ))}
              </ul>
              <Pager
                page={page}
                total={q.data.pagination.total_pages}
                onChange={setPage}
              />
            </UpdatingList>
          )}
        </section>
      </div>
    </PageShell>
  );
}
function PersonalTaskCard({
  plan,
  onTaskOpen
}: {
  plan: LearningPlan;
  onTaskOpen: MouseEventHandler<HTMLAnchorElement>;
}) {
  const uiText = useWebText(webTask);
  const classText = useWebText(webClass);
  const { task, current_run: run, current_cycle: cycle } = plan;
  const daily = task.task_type === "daily";
  const round = !daily || run?.business_day === plan.business_day ? run : null;
  const cycleSummary =
    cycle &&
    `${uiText(
      plan.mastery
        ? "webTask:confirmed_across_days_3"
        : "webTask:covered_this_cycle"
    )} ${cycle.covered_count}/${cycle.total_count} ${uiText(
      plan.mode === "skill_v1"
        ? "webTask:skill_units"
        : plan.mastery
          ? "webTask:meanings"
          : "webTask:questions_2"
    )}`;
  const progress =
    !daily && cycle
      ? {
          value: cycle.covered_count,
          max: cycle.total_count,
          label: uiText("webTask:v0_coverage_progress_this_cycle", {
            v0: task.name
          })
        }
      : round && {
          value: round.answered_count,
          max: round.target_count,
          label: daily
            ? classText("webClass:today")
            : uiText("webTask:v0_progress_this_round", { v0: task.name })
        };
  const summary =
    !daily && cycle
      ? cycleSummary
      : round
        ? uiText(
            daily ? "webTask:answered_today_v0_v1" : "webTask:v0_v1_questions",
            {
              v0: round.answered_count,
              v1: round.target_count
            }
          )
        : daily && task.daily_question_count != null
          ? uiText("webTask:daily_v0_questions", {
              v0: task.daily_question_count
            })
          : null;
  const state = plan.mode === "legacy_v1" ? round?.state : plan.status;
  return (
    <TaskWaterCard
      title={task.name}
      subtitle={uiText(daily ? "webTask:daily_task" : "webTask:long_term_task")}
      action={{
        href: `/student/tasks/${task.id}`,
        label: classText("webClass:view_task"),
        accessibleLabel: classText("webClass:view_named_task", {
          name: task.name
        }),
        onClick: onTaskOpen
      }}
      tone={personalTaskTone(state)}
      completed={
        state === "completed" ||
        state === "cycle_completed" ||
        state === "today_completed"
      }
      progress={progress}
      status={
        plan.mode !== "legacy_v1"
          ? uiText(planStatusLabels[plan.status])
          : round
            ? uiText(runLabels[round.state])
            : uiText(
                daily ? "webTask:not_started_today" : "webTask:not_started"
              )
      }
      summary={
        <span>
          {summary}
          {cycle &&
            cycle.blocked_count > 0 &&
            ` ${uiText("webTask:v0_unavailable_questions", { v0: cycle.blocked_count })}`}
        </span>
      }
    >
      <p>
        {uiText(daily ? "webTask:daily_task" : "webTask:long_term_task")}
        {uiText("webTask:v0_v1_word_lists", {
          v0: uiText(
            questionTypeLabel(task.question_type, plan.question_types)
          ),
          v1: task.wordlist_ids.length
        })}
      </p>
      {daily && cycleSummary && <p>{cycleSummary}</p>}
    </TaskWaterCard>
  );
}

export function LearningTaskCreator({
  wordlistId,
  weakFrom,
  space,
  owned = false,
  directPractice = false
}: {
  wordlistId?: string;
  weakFrom?: string;
  space?: "owned" | "favorites";
  owned?: boolean;
  directPractice?: boolean;
} = {}) {
  return (
    <Student>
      {(id) => (
        <LearningPlanCreator
          key={`${id}:${wordlistId ?? "manual"}:${owned}:${directPractice}`}
          userId={id}
          wordlistId={wordlistId}
          space={space}
          weakFrom={weakFrom}
          owned={owned}
          directPractice={directPractice}
        />
      )}
    </Student>
  );
}
export function LearningTaskPage({ id }: { id: string }) {
  return (
    <Student>
      {(userId) => (
        <TaskDetail key={`${userId}:${id}`} userId={userId} id={id} />
      )}
    </Student>
  );
}
function TaskDetail({ userId, id }: { userId: string; id: string }) {
  const classText = useWebText(webClass);
  const locale = useWebLocale();
  const uiText = useWebText(webTask);

  const op = useOperation(userId);
  const [page, setPage] = useState(1);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WebNotice>("");
  const { launch, waiting } = useTaskAction(userId);
  const q = useQuery({
    queryKey: ["learning-plans", userId, "v1-with-legacy", "task", id],
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) => detailPlan(id, { signal })
  });
  const history = useQuery({
    queryKey: ["learning-plans", userId, "v1-with-legacy", "history", id, page],
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) => historyPlans(id, { page }, { signal }),
    placeholderData: (data, prev) =>
      prev?.queryKey[1] === userId && prev.queryKey[4] === id
        ? keepNonEmptyPage(data)
        : undefined
  });
  async function start(after: string | null) {
    if (!q.data) return;
    setBusy(true);
    setError("");
    try {
      await launch({
        id,
        revision: q.data.task.revision,
        legacy: q.data.mode === "legacy_v1",
        run_id: after
      });
    } catch (e) {
      if (op.current()) {
        setError(learningError(e));
        if (!isStartBusy(e)) await q.refetch();
      }
    } finally {
      if (op.current()) setBusy(false);
    }
  }
  useReloadProtection(
    "learning-task-detail",
    busy
      ? "saving"
      : name.trim() && name.trim() !== q.data?.task.name
        ? "dirty"
        : "clean"
  );
  async function update(archive = false) {
    if (!q.data) return;
    setBusy(true);
    setError("");
    try {
      if (archive)
        await (
          q.data.mode !== "legacy_v1" ? api.learningPlans : api.learning
        ).archive(
          id,
          { expected_revision: q.data.task.revision },
          op.options()
        );
      else
        await (
          q.data.mode !== "legacy_v1" ? api.learningPlans : api.learning
        ).rename(
          id,
          { expected_revision: q.data.task.revision, name },
          op.options()
        );
      if (op.current()) {
        setName("");
        await q.refetch();
        await history.refetch();
      }
    } catch (e) {
      if (op.current()) setError(learningError(e));
    } finally {
      if (op.current()) setBusy(false);
    }
  }
  if (q.isError)
    return (
      <PageShell>
        <PageNotice tone="error">
          {uiText(learningError(q.error))}
          <button className={retryLink} onClick={() => void q.refetch()}>
            {uiText("webTask:retry")}
          </button>
        </PageNotice>
      </PageShell>
    );
  if (!q.data)
    return (
      <PageShell>
        <ListSkeleton>{uiText("webTask:loading_tasks")}</ListSkeleton>
      </PageShell>
    );
  const { task, current_run: r } = q.data;
  const dailySchedule =
    task.task_type === "daily" && task.daily_question_count != null
      ? uiText("webTask:v0_questions_daily_day_changes_at_04_00_beijing_time", {
          v0: task.daily_question_count
        })
      : null;
  const daily = task.task_type === "daily";
  const legacy = q.data.mode === "legacy_v1";
  const today = r?.business_day === q.data.business_day ? r : null;
  const todayTarget =
    today?.target_count ??
    (q.data.can_start ? q.data.today_available_count : 0);
  const actions = (
    <>
      {!daily && !legacy && r?.state === "active" && (
        <p className="text-sm font-medium tabular-nums">
          {uiText("webTask:progress_this_practice")} · {r.answered_count} /{" "}
          {r.target_count}
        </p>
      )}
      <div className="grid gap-3 empty:hidden">
        {r && (
          <Link
            className={
              (r.state === "active" && q.data.can_start) ||
              (daily && q.data.status === "today_completed")
                ? primaryButtonClass
                : buttonClass
            }
            href={`/student/practice/${r.id}`}
          >
            {r.state === "active" && q.data.can_start
              ? uiText("webTask:continue_practice")
              : uiText("webTask:view_records")}
            {r.state === "active" && q.data.can_start && (
              <ArrowRight aria-hidden className="size-4" />
            )}
          </Link>
        )}
        {task.state === "active" &&
          (q.data.mode !== "legacy_v1"
            ? q.data.can_start && r?.state !== "active"
            : !r ||
              (["completed", "expired", "invalidated", "cancelled"].includes(
                r.state
              ) &&
                !(task.task_type === "daily" && r.state === "completed"))) && (
            <button
              className={primaryButtonClass}
              disabled={busy}
              onClick={() => void start(r?.id ?? null)}
            >
              {r
                ? q.data.mode !== "legacy_v1"
                  ? uiText("webTask:start_next_practice")
                  : uiText("webTask:restart_a_round")
                : uiText("webTask:start_practice")}
            </button>
          )}
      </div>
      {waiting}
      {error && (
        <p role="alert" className={alertText}>
          {uiText(error)}
        </p>
      )}
    </>
  );
  return (
    <PageShell size="lg">
      <PageHeader
        back={{ href: "/student/practice", label: uiText("webTask:my_tasks") }}
        eyebrow={`${task.task_type === "daily" ? uiText("webTask:daily_task") : uiText("webTask:long_term_task")} · ${uiText(questionTypeLabel(task.question_type, q.data.question_types))}`}
        title={task.name}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-6">
        <div className="glass min-w-0 space-y-5 rounded-3xl p-4 sm:p-6">
          {daily && (
            <TaskWaterCard
              as="article"
              heading="h2"
              detail="count"
              title={classText("webClass:today")}
              subtitle={null}
              tone={personalTaskTone(legacy ? today?.state : q.data.status)}
              status={
                legacy
                  ? today
                    ? uiText(runLabels[today.state])
                    : uiText("webTask:not_started")
                  : uiText(planStatusLabels[q.data.status])
              }
              completed={today?.state === "completed"}
              progress={{
                value: today?.answered_count ?? 0,
                max: todayTarget,
                label: classText("webClass:today")
              }}
              summary={
                <span>
                  {today
                    ? uiText("webTask:answered_today_v0_v1", {
                        v0: today.answered_count,
                        v1: today.target_count
                      })
                    : todayTarget > 0
                      ? uiText(
                          "webTask:not_started_today_v0_questions_available",
                          { v0: todayTarget }
                        )
                      : q.data.can_start
                        ? uiText("webTask:not_started_today")
                        : uiText("webTask:cannot_start_today_yet")}
                </span>
              }
            />
          )}
          {daily && actions}
          {dailySchedule && (
            <p className="text-center text-sm font-medium text-foreground-muted tabular-nums">
              {dailySchedule}
            </p>
          )}
          <PlanCoverage
            actions={!daily && !legacy ? actions : null}
            plan={q.data}
            userId={userId}
            refresh={() => q.refetch()}
          />
          {q.data.mode === "legacy_v1" && (
            <>
              {!daily && (
                <TaskWaterCard
                  detail="percent"
                  as="article"
                  heading="h2"
                  title={uiText("webTask:progress_this_round")}
                  subtitle={null}
                  tone={personalTaskTone(r?.state)}
                  status={
                    r
                      ? uiText(runLabels[r.state])
                      : uiText("webTask:not_started")
                  }
                  completed={r?.state === "completed"}
                  progress={
                    r && {
                      value: r.answered_count,
                      max: r.target_count,
                      label: r.practice_mode
                        ? uiText("webTask:progress_this_practice")
                        : uiText("webTask:progress_this_round")
                    }
                  }
                  summary={
                    r && (
                      <span>
                        {r.answered_count} / {r.target_count}
                      </span>
                    )
                  }
                />
              )}
              {r ? (
                <>
                  <dl className="grid grid-cols-3 gap-3">
                    <Stat
                      label={uiText("webTask:answered")}
                      value={r.answered_count}
                    />
                    <Stat
                      label={uiText("webTask:target")}
                      value={r.target_count}
                    />
                    <Stat
                      label={uiText("webTask:correct")}
                      value={r.correct_count}
                    />
                  </dl>
                </>
              ) : (
                <p className={hintText}>
                  {uiText(
                    "webTask:progress_and_accuracy_appear_here_after_you_start"
                  )}
                </p>
              )}
              {r?.state === "invalidated" && (
                <p className={hintText}>
                  {uiText(
                    "webTask:entry_or_word_list_sources_changed_so_this_round_cannot_continue_submitt"
                  )}
                </p>
              )}
            </>
          )}
          {!daily && legacy && actions}
        </div>
        <div className="min-w-0 space-y-5">
          <div className="glass space-y-3 rounded-3xl p-5 sm:p-6">
            <h2 className={sectionTitle}>
              {uiText("webTask:learning_history")}
            </h2>
            <UpdatingList busy={history.isPlaceholderData}>
              {history.isPending ? (
                <ListSkeleton>{uiText("webTask:loading_tasks")}</ListSkeleton>
              ) : history.isError ? (
                <p role="alert" className={alertText}>
                  {uiText("webTask:could_not_load_history")}
                </p>
              ) : history.data?.items.length === 0 ? (
                <ListEmpty
                  variant="compact"
                  description={uiText("webTask:no_learning_records_yet")}
                />
              ) : (
                <ul className="divide-y divide-border/60">
                  {history.data?.items.map(({ run: h, cycle_id }) => (
                    <li key={h.id}>
                      <Link
                        className="-mx-3 flex items-center justify-between gap-2 rounded-2xl px-3 py-3.5 transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-primary"
                        href={`/student/practice/${h.id}`}
                      >
                        {h.state === "completed" ? (
                          <CheckCircle2
                            aria-hidden
                            className="size-8 shrink-0 rounded-full bg-success/10 p-1.5 text-success"
                          />
                        ) : (
                          <Clock3
                            aria-hidden
                            className="size-8 shrink-0 rounded-full bg-muted p-1.5 text-foreground-muted"
                          />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium tabular-nums text-foreground">
                            {h.business_day ??
                              new Date(h.started_at).toLocaleDateString(
                                locale,
                                {
                                  timeZone:
                                    Intl.DateTimeFormat().resolvedOptions()
                                      .timeZone
                                }
                              )}
                          </span>
                          <span className="text-xs text-foreground-muted">
                            {uiText(runLabels[h.state])}
                            {cycle_id &&
                              (h.practice_mode
                                ? uiText("webTask:mastery_practice")
                                : uiText("webTask:coverage_plan_batch"))}
                          </span>
                        </span>
                        <span className="max-w-[48%] text-right text-sm tabular-nums text-foreground-muted">
                          {uiText("webTask:v0_v1_answered_v2_correct", {
                            v0: h.answered_count,
                            v1: h.target_count,
                            v2: h.correct_count
                          })}
                        </span>
                        <ChevronRight
                          className="size-4 shrink-0 text-foreground-muted"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {history.data && (
                <Pager
                  page={page}
                  total={history.data.pagination.total_pages}
                  onChange={setPage}
                />
              )}
            </UpdatingList>
          </div>
          <div className="glass space-y-4 rounded-3xl p-5 empty:hidden sm:px-6">
            {(task.ends_at || q.data.mastery || !daily) && (
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                  {uiText("webTask:detail_schedule")}
                  <ChevronRight
                    aria-hidden
                    className="size-4 transition-transform group-open:rotate-90"
                  />
                </summary>
                <p className="mt-3 text-sm leading-6 text-foreground-muted">
                  {task.task_type === "daily" &&
                    q.data.mastery &&
                    q.data.schedule && (
                      <span className="block tabular-nums">
                        {uiText("webTask:learning_dates", {
                          v0: q.data.schedule.start_date.replaceAll("-", "/"),
                          v1: q.data.schedule.end_date.replaceAll("-", "/")
                        })}
                      </span>
                    )}
                  {task.ends_at && (
                    <span className="block">
                      {uiText("webTask:ends")}
                      {new Date(task.ends_at).toLocaleString(locale, {
                        timeZone: "Asia/Shanghai",
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                        hourCycle: "h23"
                      })}
                      {uiText("webTask:beijing_time")}
                    </span>
                  )}
                  {q.data.mode === "skill_v1"
                    ? uiText(
                        q.data.question_types?.includes("translation_zh_to_en")
                          ? "webTask:skill_translation_scope"
                          : "webTask:skill_scope"
                      )
                    : q.data.mastery
                      ? q.data.question_types?.includes("translation_zh_to_en")
                        ? uiText("webTask:translation_review_schedule")
                        : uiText("webTask:mastery_schedule_summary")
                      : task.task_type === "longterm" &&
                        uiText(
                          "webTask:long_term_task_each_cycle_covers_all_eligible_content"
                        )}
                </p>
                {q.data.mastery &&
                  !q.data.question_types?.includes("translation_zh_to_en") && (
                    <p className="text-sm text-foreground-muted">
                      {uiText(
                        q.data.mode === "skill_v1"
                          ? "webTask:skill_rule"
                          : "webTask:up_to_20_new_words_per_practice_and_30_questions_including_retries_corre"
                      )}
                    </p>
                  )}
              </details>
            )}
            {task.state === "active" && (
              <details className="group border-t border-border/60 pt-5 first:border-0 first:pt-0">
                <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground-muted transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
                  {uiText("webTask:manage_task")}
                  <ChevronRight
                    className="size-4 shrink-0 transition-transform group-open:rotate-90"
                    aria-hidden
                  />
                </summary>
                <div className="mt-5 space-y-5">
                  <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
                    <input
                      className={cn(field, "mt-0 flex-1")}
                      maxLength={q.data.mode !== "legacy_v1" ? undefined : 100}
                      aria-label={uiText("webTask:new_task_name")}
                      placeholder={uiText("webTask:new_task_name")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <button
                      disabled={busy || !name.trim()}
                      className={buttonClass}
                      onClick={() => void update()}
                    >
                      {uiText("webTask:rename")}
                    </button>
                  </div>
                  <div className="flex flex-col gap-3 rounded-2xl bg-muted/70 p-4 xl:flex-row xl:items-center xl:justify-between">
                    <p className={hintText}>
                      {uiText(
                        "webTask:archiving_cancels_unfinished_rounds_and_preserves_completed_history"
                      )}
                    </p>
                    <button
                      disabled={busy}
                      className={cn(buttonClass, "text-danger")}
                      onClick={() => void update(true)}
                    >
                      {uiText("webTask:archive_task")}
                    </button>
                  </div>
                </div>
              </details>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
type PracticeProps = {
  id: string;
  space?: "owned" | "favorites";
  origin?: "home" | "tasks" | "starter";
};
export function LearningPractice({ id, origin, space }: PracticeProps) {
  return (
    <Student>
      {(userId) => (
        <Practice
          key={`${userId}:${id}`}
          userId={userId}
          id={id}
          space={space}
          origin={origin}
        />
      )}
    </Student>
  );
}
function Practice({
  userId,
  id,
  origin,
  space
}: PracticeProps & { userId: string }) {
  const locale = useWebLocale();
  const uiText = useWebText(webTask);
  const followAlongText = useWebText(webFollowAlong);
  const client = useQueryClient();
  const op = useOperation(userId);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<{
    questionId: string;
    value: string | string[];
  } | null>(null);
  const [error, updateError] = useState<WebNotice>("");
  const [reloadSuggested, setReloadSuggested] = useState(false);
  const setError = (notice: WebNotice, cause?: unknown) => {
    updateError(notice);
    setReloadSuggested(learningReloadSuggested(cause));
  };
  const [locating, setLocating] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [phaseContinuing, setPhaseContinuing] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [spellingInput, setSpellingInput] = useState<
    (SpellingInputState & { questionId: string }) | null
  >(null);
  const inputLock = useRef<typeof spellingInput>(null);
  const onSpellingState = useCallback(
    (questionId: string, state: SpellingInputState | null) => {
      if (!state && questionId !== inputLock.current?.questionId) return;
      // The confirmation lock belongs to the mounted field. Never restore its text without it.
      if (!state && inputLock.current?.blocked) {
        setDraft((old) => (old?.questionId === questionId ? null : old));
      }
      inputLock.current = state && { questionId, ...state };
      setSpellingInput(inputLock.current);
    },
    []
  );
  const [intent, setIntent] = useState<{
    payload: SubmitLearningAnswer;
    spelling: boolean;
  } | null>(null);
  const pending = intent?.payload;
  const [translationIntent, setTranslationIntent] = useState<{
    questionId: string;
    data?: SubmitLearningTranslation;
  } | null>(null);
  const [adjustment, setAdjustment] = useState<{
    questionId: string;
    before: number;
    after: number;
  } | null>(null);
  const [lastGraded, setLastGraded] = useState<LearningQuestion | null>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const practiceArea = useRef<HTMLDivElement>(null);
  const [preferKeyboard, setPreferKeyboard] = useState<boolean>();
  const [tablet] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia?.(
        "(pointer: coarse) and (min-width: 768px) and (min-height: 600px)"
      ).matches
  );
  const [checkingSource, setCheckingSource] = useState(false);
  const advanceClick = useAdvanceClickGuard();
  const [remedyRun, setRemedyRun] = useState<string | null>(null);
  const [recordFilter, setRecordFilter] = useState<"all" | "wrong" | "correct">(
    "all"
  );
  const [skipDetailsThrough, setSkipDetailsThrough] = useState(-1);
  const first = useFirstPage(userId, id);
  const run = useQuery({
    queryKey: ["learning", userId, "run", id],
    initialData: first?.run,
    refetchOnMount: first ? false : "always",
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) => api.learning.run(id, { signal })
  });
  const capabilities = useQuery({
    queryKey: ["learning", userId, "capabilities"],
    queryFn: ({ signal }) => api.learning.capabilities({ signal }),
    retry: false
  });
  const initialQuestions =
    page === 1 && !run.isFetchedAfterMount ? first?.questions : undefined;
  const ordinaryMastery =
    run.data?.practice_mode === "mastery_v1" &&
    run.data.state === "active" &&
    ["choice_zh_to_en", "choice_en_to_zh", "spelling_zh_to_en"].includes(
      run.data.question_type
    ) &&
    !run.data.translation_summary &&
    page === 1;
  const qs = useQuery<LearningQuestionPageResponse>({
    queryKey: ["learning", userId, "questions", id, page],
    initialData: initialQuestions,
    refetchOnMount: initialQuestions ? false : "always",
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) =>
      api.learning.questions(
        id,
        { page, page_size: 50 },
        { signal, includeCurrentRun: ordinaryMastery }
      )
  });
  const plan = useQuery({
    queryKey: [
      "learning-plans",
      userId,
      "v1-with-legacy",
      "practice",
      run.data?.task_id,
      run.data?.answered_count
    ],
    enabled:
      !!run.data?.task_id &&
      (run.data.state !== "active" ||
        run.data.answered_count > skipDetailsThrough ||
        run.isError ||
        qs.isError) &&
      (!first ||
        run.isFetchedAfterMount ||
        !!run.data.adaptive ||
        !!run.data.skill_progress),
    queryFn: ({ signal }) => detailPlan(run.data!.task_id, { signal }),
    retry: false
  });
  async function locate() {
    if (!qs.data || locating) return;
    // A focus refresh may have made the original page answerable during the scan.
    const stillCurrent = () =>
      op.current() &&
      client.getQueryData(["learning", userId, "questions", id, page]) ===
        qs.data &&
      client.getQueryData(["learning", userId, "run", id]) === run.data;
    setLocating(true);
    setError("");
    try {
      for (let p = 1; p <= qs.data.pagination.total_pages; p++) {
        const result =
          p === page
            ? qs.data
            : await api.learning.questions(
                id,
                { page: p, page_size: 50 },
                op.options()
              );
        if (!stillCurrent()) return;
        if (result.items.some((q) => !q.answered && q.content_available)) {
          client.setQueryData(["learning", userId, "questions", id, p], result);
          setIntent(null);
          setLastGraded(null);
          setDraft(null);
          setPage(p);
          return;
        }
      }
      setError(
        localText(
          webTask,
          "webTask:no_valid_unanswered_content_in_this_batch_progress_is_preserved_check_th"
        )
      );
    } catch (e) {
      if (stillCurrent()) setError(learningError(e), e);
    } finally {
      if (op.current()) setLocating(false);
    }
  }
  const next = qs.data?.items.find((q) => !q.answered && q.content_available);
  const active = run.data?.state === "active";
  const completed = run.data?.state === "completed";
  const awaitingSummary =
    active && run.data?.phase_state === "awaiting_summary";
  const awaitingPhase = run.data?.phases?.find(
    (phase) => phase.state === "awaiting_summary"
  );
  const activePhase = run.data?.phases?.find(
    (phase) => phase.phase_index === run.data?.active_phase_index
  );
  const acceptedPending =
    pending &&
    qs.data?.items.find((q) => q.id === pending.question_id && q.answered);
  const pendingAccepted = !!acceptedPending;
  // A confirmation from a later GET must outlive the current page's query cache.
  if (acceptedPending && intent?.spelling && !busy) {
    if (acceptedPending.content_available && !acceptedPending.feedback_pending)
      setLastGraded(acceptedPending);
    else setDraft(null);
    setIntent(null);
    updateError("");
    setReloadSuggested(false);
  }
  const resolvingSpelling = !!intent?.spelling && !pendingAccepted && active;
  const checkingTranslation =
    !resolvingSpelling && next?.translation?.stage === "checking";
  // A learner can reopen the page while a saved answer is still being checked.
  if (checkingTranslation && !translationIntent) {
    setTranslationIntent({ questionId: next.id });
  }
  const trackedTranslation = qs.data?.items.find(
    (q) => q.id === translationIntent?.questionId
  );
  const acceptedTranslation =
    translationIntent?.data &&
    translationAdvanced(trackedTranslation, translationIntent.data.action);
  const pendingTranslation =
    active && !acceptedTranslation ? translationIntent?.data : undefined;
  // A read-aloud result advances directly. Its receipt must not hide feedback
  // from the following translation.
  const recoveredFeedback =
    lastGraded && !lastGraded.feedback
      ? qs.data?.items.find(
          (q) =>
            q.id === lastGraded.id &&
            q.answered &&
            q.content_available &&
            q.feedback
        )
      : undefined;
  const revealed =
    !awaitingSummary && (active || completed)
      ? [
          recoveredFeedback ?? lastGraded,
          acceptedPending,
          trackedTranslation?.answered ? trackedTranslation : undefined
        ].find(
          (result) =>
            result &&
            !result.feedback_pending &&
            (result.feedback ||
              (result.answered &&
                isSpellingPrompt(result) &&
                (next || completed))) &&
            !result.feedback?.follow_along_outcome &&
            !result.follow_along &&
            qs.data?.items.some(
              (q) => q.id === result.id && q.content_available
            )
        )
      : undefined;
  // The existing single-choice view can show a disabled preview while reconciling.
  const checkingOther =
    resolvingSpelling &&
    pending?.question_id !== next?.id &&
    !next?.options &&
    !next?.meaning_choice;
  if (intent?.spelling && run.data && !active && !busy && !completed) {
    setIntent(null);
    setDraft(null);
    setLastGraded(null);
  }
  // The server only accepts adaptive answers in order, including across pages.
  const resumePage =
    active && run.data?.adaptive && !busy && !revealed && !intent
      ? Math.floor(run.data.answered_count / 50) + 1
      : page;
  if (page !== resumePage) {
    setPage(resumePage);
    setLastGraded(null);
    setDraft(null);
  }
  const current = revealed ?? (active && !checkingOther ? next : undefined);
  const focused = !!current || checkingOther;
  const spelling = isSpellingPrompt(current);
  const draftQuestion = advancing ? next : current;
  const hasAnswerDraft =
    !!draftQuestion &&
    !draftQuestion.answered &&
    draft?.questionId === draftQuestion.id &&
    draft.value.length > 0;
  useReloadProtection(
    "practice-answer",
    busy
      ? "saving"
      : hasAnswerDraft ||
          (pending && !pendingAccepted) ||
          pendingTranslation ||
          spellingInput?.dirty
        ? "dirty"
        : "clean"
  );
  const refreshRun = run.refetch;
  const refreshQuestions = qs.refetch;
  // The two-item opening is only a rendering shortcut. The first grading
  // refresh replaces it with the normal 50-item page and current progress.
  const openingWindow = ordinaryMastery && qs.data?.pagination.page_size === 2;
  const singlePageMastery =
    ordinaryMastery &&
    qs.data &&
    (openingWindow || qs.data.pagination.total_pages === 1) &&
    !qs.data.items.some(
      (q) => q.follow_along || q.translation || q.multi_select || q.skill_kind
    );
  async function refreshPracticePage(combine: boolean) {
    if (!combine || !run.data) {
      const [batch, questions] = await Promise.all([
        refreshRun(),
        refreshQuestions()
      ]);
      return { batch: batch.isSuccess ? batch.data : undefined, questions };
    }

    // Only a new question read can supply progress. A POST receipt cannot see
    // another device archiving this task immediately after the answer.
    const runKey = ["learning", userId, "run", id];
    const pageKey = ["learning", userId, "questions", id, page];
    const updates = client.getQueryState(pageKey)?.dataUpdateCount ?? 0;
    const questions = await refreshQuestions();
    if (!op.current()) return { batch: undefined, questions };
    const latest = questions.data?.current_run;
    const runState = client.getQueryState(runKey);
    const pageState = client.getQueryState(pageKey);
    if (
      questions.isSuccess &&
      latest &&
      latest.id === id &&
      latest.task_id === run.data.task_id &&
      latest.practice_mode === run.data.practice_mode &&
      latest.answered_count >= run.data.answered_count &&
      runState?.data === run.data &&
      runState.status === "success" &&
      runState.fetchStatus === "idle" &&
      !runState.isInvalidated &&
      pageState?.data === questions.data &&
      pageState.dataUpdateCount > updates &&
      !pageState.isInvalidated &&
      pageState.fetchStatus === "idle" &&
      questions.data.pagination.total_pages === 1 &&
      questions.data.items.length === latest.target_count &&
      questions.data.items.filter((q) => q.answered).length ===
        latest.answered_count
    ) {
      client.setQueryData(runKey, latest);
      return { batch: latest, questions };
    }
    // Older servers omit current_run. Also re-read if a concurrent request
    // advanced the cache while the question page was in flight.
    const batch = await refreshRun();
    return { batch: batch.isSuccess ? batch.data : undefined, questions };
  }
  async function refreshSpellingProgress(background = false) {
    if (!background && singlePageMastery) {
      const { batch, questions } = await refreshPracticePage(true);
      return !!batch && questions.isSuccess;
    }
    const batch = refreshRun({ cancelRefetch: !background });
    if (qs.data && qs.data.pagination.total_pages > 1) {
      // A single page cannot be checked against the round's answered count.
      // Start a fresh page read after the batch, not alongside an older read.
      const result = await batch;
      if (!op.current() || !result.isSuccess) return false;
      const questions = await refreshQuestions();
      if (!op.current() || !questions.isSuccess) return false;
      // The last answer can also land after the batch read.
      if (
        result.data.state === "active" &&
        !questions.data.items.some((q) => !q.answered && q.content_available)
      )
        return (await refreshRun()).isSuccess;
      return true;
    }
    const [result, questions] = await Promise.all([
      batch,
      refreshQuestions({ cancelRefetch: !background })
    ]);
    return result.isSuccess && questions.isSuccess;
  }
  const refreshTranslation = useCallback(async () => {
    // Read the round after its questions so a confirmed final answer has its summary.
    const questions = await refreshQuestions();
    await refreshRun();
    return questions;
  }, [refreshQuestions, refreshRun]);
  async function continuePhase() {
    if (!awaitingPhase || phaseContinuing || busy) return;
    setPhaseContinuing(true);
    setError("");
    try {
      const updated = await api.learning.continuePhase(
        id,
        awaitingPhase.id,
        op.options()
      );
      if (!op.current()) return;
      client.setQueryData(["learning", userId, "run", id], updated);
      setPage(1);
      setLastGraded(null);
      setIntent(null);
      setDraft(null);
      await refreshQuestions();
    } catch (e) {
      if (op.current()) setError(learningError(e), e);
    } finally {
      if (op.current()) setPhaseContinuing(false);
    }
  }
  const awaitingFinalQuestion = completed && !!next?.translation;
  const awaitingFinalRun =
    active &&
    !!trackedTranslation?.answered &&
    !next &&
    page === qs.data?.pagination.total_pages;
  useEffect(() => {
    if (busy || !(awaitingFinalQuestion || (active && checkingTranslation))) {
      return;
    }
    const timer = window.setTimeout(() => {
      void refreshTranslation();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    active,
    awaitingFinalQuestion,
    busy,
    checkingTranslation,
    qs.dataUpdatedAt,
    refreshTranslation
  ]);
  useEffect(() => {
    if (awaitingFinalRun && !busy) void refreshRun();
  }, [awaitingFinalRun, busy, refreshRun]);
  useEffect(() => {
    if (focused && !spelling && window.scrollY > 0) window.scrollTo(0, 0);
  }, [focused, spelling]);
  const feedbackId = revealed?.id;
  const readFailed = run.isError || qs.isError;
  // A submission on another device can land between the two reads. Only
  // compare counts when the page contains the entire round, never one slice.
  const progressMismatch =
    !feedbackId &&
    !busy &&
    !intent &&
    !advancing &&
    (active || completed) &&
    !!run.data &&
    !!qs.data &&
    qs.data.pagination.total_pages === 1 &&
    qs.data.items.length === qs.data.pagination.total &&
    qs.data.items.some(isSpellingPrompt) &&
    qs.data.items.filter((q) => q.answered).length !== run.data.answered_count;
  const composing = usePracticeViewport(
    practiceArea,
    spelling && !progressMismatch ? current?.id : undefined,
    "spelling"
  );
  const readingProgress = run.isFetching || qs.isFetching;
  const retriedProgress = useRef(false);
  useEffect(() => {
    if (!progressMismatch) {
      retriedProgress.current = false;
    } else if (!readingProgress && !readFailed && !retriedProgress.current) {
      retriedProgress.current = true;
      void Promise.all([refreshRun(), refreshQuestions()]);
    }
  }, [
    progressMismatch,
    readingProgress,
    readFailed,
    refreshRun,
    refreshQuestions
  ]);
  useEffect(() => {
    if (!feedbackId || busy || readFailed) return;
    if (
      spelling &&
      ((document.activeElement !== document.body &&
        document.activeElement !==
          practiceArea.current?.querySelector("[data-spelling-input]")) ||
        document.querySelector('dialog[open], [aria-modal="true"]'))
    )
      return;
    continueButton.current?.focus({ preventScroll: true });
  }, [feedbackId, busy, readFailed, spelling]);
  const uncertain =
    !!pending && !pendingAccepted && !busy && (!intent?.spelling || active);
  const dirtySpelling = spelling && (hasAnswerDraft || spellingInput?.dirty);
  // Two devices can stay visible at once. Only check an untouched question;
  // feedback stays put until Continue and a draft belongs to its original ID.
  const idleSpelling =
    active &&
    spelling &&
    !feedbackId &&
    !busy &&
    !advancing &&
    !uncertain &&
    !dirtySpelling &&
    !progressMismatch &&
    !readFailed;
  const refreshIdleSpelling = useEffectEvent(() => {
    if (idleSpelling && document.visibilityState === "visible")
      void refreshSpellingProgress(true);
  });
  useEffect(() => {
    if (!idleSpelling || !run.data) return;
    const previous = run.data;
    const refresh = () => refreshIdleSpelling();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };
    const controller = new AbortController();
    let checking = false;
    const timer = window.setInterval(async () => {
      if (
        checking ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      )
        return;
      checking = true;
      try {
        const latest = await api.learning.run(id, {
          signal: controller.signal
        });
        if (
          !controller.signal.aborted &&
          (latest.answered_count !== previous.answered_count ||
            latest.state !== previous.state ||
            latest.target_count !== previous.target_count)
        )
          refresh();
      } catch (error) {
        // A failed probe must not remove an otherwise usable question.
        if (
          !controller.signal.aborted &&
          error instanceof HttpError &&
          [401, 403, 404].includes(error.status)
        )
          refresh();
      } finally {
        checking = false;
      }
    }, 15_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", restore);
    };
  }, [id, idleSpelling, run.data]);
  const translationMayLeave = useRef<(() => boolean) | null>(null);
  function mayLeave() {
    if (translationMayLeave.current) return translationMayLeave.current();
    if (busy) return false;
    if (uncertain && intent?.spelling)
      return window.confirm(uiText("webTask:leave_unconfirmed"));
    if (!dirtySpelling || window.confirm(uiText("webTask:leave_spelling")))
      return true;
    practiceArea.current
      ?.querySelector<HTMLInputElement>("[data-spelling-input]")
      ?.focus({ preventScroll: true });
    return false;
  }
  const accent = run.data?.settings.english_variant === "AmE" ? "us" : "uk";
  const hint = useQuery({
    queryKey: ["learning", userId, "spelling-hint", id, current?.id, accent],
    enabled: false,
    retry: false,
    queryFn: ({ signal }) => {
      if (!current?.form_spelling || current.answered)
        throw new Error("Missing spelling question");
      return api.learning.audio(id, current.id, accent, { signal });
    }
  });
  const readingRows = hint.data?.readings;
  const choiceOptions =
    next?.multi_select?.options ??
    next?.meaning_choice?.options ??
    next?.options;
  function toggleChoice(optionId: string) {
    if (!next?.multi_select?.options.some((o) => o.option_id === optionId))
      return;
    setDraft((old) => {
      const ids =
        old?.questionId === next.id && Array.isArray(old.value)
          ? old.value
          : [];
      return {
        questionId: next.id,
        value: ids.includes(optionId)
          ? ids.filter((id) => id !== optionId)
          : [...ids, optionId]
      };
    });
  }
  function chooseOption(optionId: string) {
    if (busy || uncertain || !next) return;
    if (next.meaning_choice) setDraft({ questionId: next.id, value: optionId });
    else void submit(false, undefined, optionId);
  }
  const chooseByNumber = useEffectEvent((event: KeyboardEvent) => {
    if (
      run.isError ||
      qs.isError ||
      checkingSource ||
      progressMismatch ||
      !active ||
      revealed ||
      !choiceOptions ||
      busy ||
      uncertain
    )
      return;
    if (
      (event.target instanceof HTMLInputElement &&
        event.target.type !== "radio" &&
        event.target.type !== "checkbox") ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable) ||
      event.shiftKey ||
      event.defaultPrevented ||
      event.repeat ||
      event.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return;
    const picked = choiceOptions[Number(event.key) - 1];
    if (!picked) return;
    event.preventDefault();
    if (next?.multi_select) toggleChoice(picked.option_id);
    else chooseOption(picked.option_id);
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => chooseByNumber(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const currentInput =
    spellingInput?.questionId === next?.id ? spellingInput : null;
  const recognizingAnswer = !!currentInput?.working;
  const currentDraft =
    draft?.questionId === next?.id ? draft?.value : undefined;
  const answer = typeof currentDraft === "string" ? currentDraft : "";
  const selectedIds = Array.isArray(currentDraft) ? currentDraft : [];
  const canSubmit = next?.multi_select
    ? selectedIds.length > 0
    : !!answer.trim() && !currentInput?.blocked;
  function retryAnswer() {
    if (uncertain) void submit(false, undefined, undefined, true);
  }
  async function submit(
    unsure = false,
    followAlongAttemptId?: string | null,
    optionId?: string,
    retry = false
  ) {
    const value = optionId ?? answer;
    const followAlong = followAlongAttemptId !== undefined;
    const replaying = !!pending && !pendingAccepted;
    if (
      submitting.current ||
      progressMismatch ||
      advancing ||
      retry !== replaying ||
      revealed ||
      run.isError ||
      qs.isError ||
      (replaying
        ? intent?.spelling && !active
        : !active ||
          next?.translation ||
          hint.isFetching ||
          (inputLock.current &&
            inputLock.current.questionId === next?.id &&
            (inputLock.current.working ||
              (!unsure && inputLock.current.blocked))))
    )
      return;
    if (
      !replaying &&
      (!next ||
        followAlong !== !!next.follow_along ||
        (!followAlong && !unsure && !optionId && !canSubmit))
    )
      return;
    if (!replaying && !unsure && choiceOptions) {
      const validIds = new Set(choiceOptions.map((option) => option.option_id));
      const picked = next?.multi_select ? selectedIds : [value];
      if (picked.some((id) => !validIds.has(id))) return;
    }
    const submission: SubmitLearningAnswer | null = replaying
      ? pending
      : next
        ? {
            idempotency_key: randomUuid(),
            question_id: next.id,
            ...(followAlong
              ? { answer: "", follow_along_attempt_id: followAlongAttemptId }
              : next.multi_select && !unsure
                ? { selected_option_ids: [...selectedIds].sort() }
                : { answer: unsure ? "不确定" : value })
          }
        : null;
    if (!submission) return;
    const previous = run.data;
    async function refreshAfterAnswer(questionId: string, combine = false) {
      const { batch, questions } = await refreshPracticePage(combine);
      if (
        op.current() &&
        !replaying &&
        previous?.practice_mode === "mastery_v1" &&
        isSpellingPrompt(next) &&
        batch &&
        questions.isSuccess &&
        batch.id === previous.id &&
        batch.target_count > previous.target_count &&
        batch.answered_count === previous.answered_count + 1 &&
        questions.data.items.some(
          (q) => q.id === questionId && q.answered && q.content_available
        )
      ) {
        setAdjustment({
          questionId,
          before: previous.target_count,
          after: batch.target_count
        });
      }
      return questions;
    }
    submitting.current = true;
    if (!replaying)
      setIntent({ payload: submission, spelling: isSpellingPrompt(next) });
    setBusy(true);
    setError("");
    try {
      const receipt = await api.learning.answer(id, submission, op.options());
      if (op.current()) {
        if (receipt.phase_completed) setLastGraded(null);
        if (
          receipt?.question?.id === submission.question_id &&
          !receipt.question.feedback_pending &&
          (receipt.question.feedback ||
            (receipt.question.answered && isSpellingPrompt(receipt.question)))
        ) {
          setLastGraded(receipt.question);
        }
        if (!isSpellingPrompt(next)) setDraft(null);
        const combine =
          singlePageMastery &&
          !replaying &&
          receipt?.question_id === submission.question_id &&
          receipt.run?.id === id;
        if (combine && previous && receipt.run.state === "active")
          setSkipDetailsThrough(previous.answered_count + 1);
        const refreshed = await refreshAfterAnswer(
          submission.question_id,
          combine
        );
        if (!op.current()) return;
        if (!receipt?.question?.feedback) {
          const graded = refreshed.data?.items.find(
            (q) =>
              q.id === submission.question_id &&
              !q.feedback_pending &&
              q.answered &&
              q.content_available &&
              (q.feedback || isSpellingPrompt(q))
          );
          if (graded) setLastGraded(graded);
        }
        setIntent(null);
      }
    } catch (e) {
      if (op.current()) {
        setError(learningError(e), e);
        const refreshed = await refreshAfterAnswer(submission.question_id);
        if (!op.current()) return;
        const accepted = refreshed.data?.items.find(
          (q) => q.id === submission.question_id && q.answered
        );
        if (accepted) {
          if (
            accepted.content_available &&
            !accepted.feedback_pending &&
            (accepted.feedback || isSpellingPrompt(accepted))
          )
            setLastGraded(accepted);
          if (!accepted.content_available || !isSpellingPrompt(accepted))
            setDraft(null);
          setError("");
        }
        if (
          (e instanceof HttpError && e.status < 500 && e.status !== 408) ||
          accepted
        ) {
          setIntent(null);
        }
      }
    } finally {
      submitting.current = false;
      if (op.current()) setBusy(false);
    }
  }
  async function submitTranslation(action?: LearningTranslationAction) {
    if (!active || !next?.translation || revealed || submitting.current) return;
    const questionId = next.id;
    const data = action
      ? { ...action, idempotency_key: randomUuid() }
      : translationIntent?.questionId === questionId
        ? pendingTranslation
        : undefined;
    if (!data) return;
    submitting.current = true;
    setTranslationIntent({ questionId, data });
    setBusy(true);
    setError("");
    try {
      const receipt = await api.learning.translation(
        id,
        questionId,
        data,
        op.options()
      );
      if (!op.current()) return;
      const runKey = ["learning", userId, "run", id];
      const questionsKey = ["learning", userId, "questions", id, page];
      await Promise.all([
        client.cancelQueries({ queryKey: runKey, exact: true }),
        client.cancelQueries({ queryKey: questionsKey, exact: true })
      ]);
      if (!op.current()) return;
      const currentQuestion = client
        .getQueryData<typeof qs.data>(questionsKey)
        ?.items.find((q) => q.id === questionId);
      if (
        currentQuestion !== next ||
        client.getQueryData(runKey) !== run.data
      ) {
        // A background read may have observed a newer step while the POST was in flight.
        await refreshTranslation();
        return;
      }
      if (receipt.run.adaptive && receipt.question.answered) {
        await refreshTranslation();
        if (receipt.question.feedback_pending) setTranslationIntent(null);
        return;
      }
      client.setQueryData(runKey, receipt.run);
      client.setQueryData<typeof qs.data>(
        questionsKey,
        (data) =>
          data && {
            ...data,
            items: data.items.map((q) =>
              q.id === questionId ? receipt.question : q
            )
          }
      );
    } catch (e) {
      if (!op.current()) return;
      const refreshed = await refreshTranslation();
      if (!op.current()) return;
      const latest = refreshed.data?.items.find((q) => q.id === questionId);
      if (translationAdvanced(latest, data.action)) return;
      setError(learningError(e), e);
      if (e instanceof HttpError && e.status < 500 && e.status !== 408) {
        setTranslationIntent(null);
      }
    } finally {
      submitting.current = false;
      if (op.current()) setBusy(false);
    }
  }
  const readError = run.error ?? qs.error;
  const transientReadError = [run.error, qs.error].every(
    (reason) =>
      !reason ||
      (reason instanceof HttpError
        ? reason.status >= 500 || reason.status === 408 || reason.status === 429
        : !(reason instanceof ClientResponseError))
  );
  const confirmedSpelling =
    lastGraded?.answered && isSpellingPrompt(lastGraded);
  const canKeepInput =
    spelling &&
    !!qs.data &&
    transientReadError &&
    (!!revealed || (active && !confirmedSpelling));
  const progressPaused = run.isPaused || qs.isPaused;
  const readProblem = (readFailed || progressMismatch) && (
    <PageNotice tone="error">
      {confirmedSpelling && transientReadError && (
        <p>{uiText("webTask:submitted_refresh")}</p>
      )}
      {readFailed
        ? uiText(learningError(readError))
        : uiText(
            progressPaused
              ? "webTask:progress_offline"
              : "webTask:progress_changed"
          )}
      <button
        type="button"
        className={retryLink}
        onClick={() => void Promise.all([run.refetch(), qs.refetch()])}
      >
        {uiText("webTask:retry")}
      </button>
    </PageNotice>
  );
  if ((readFailed && !canKeepInput) || (progressMismatch && !readingProgress))
    return <PageShell>{readProblem}</PageShell>;
  if (
    !run.data ||
    !qs.data ||
    progressMismatch ||
    awaitingFinalQuestion ||
    checkingSource
  )
    return (
      <PageShell>
        <PageNotice>
          {uiText("webTask:restoring_progress_from_the_server")}
        </PageNotice>
      </PageShell>
    );
  const locked = busy || advancing || uncertain || readFailed;
  const r = run.data;
  const translationSummary = r.translation_summary;
  const translationGraded = translationSummary
    ? translationSummary.meaning_correct_count +
      translationSummary.meaning_needs_work_count
    : 0;
  const singleChoice = !!(current?.meaning_choice || current?.options);
  const multi = current?.multi_select;
  const source = plan.data?.sources?.[0];
  const againHref =
    source &&
    `/student/practice/new?wordlist=${source.id}&source=${source.state === "published" ? "public" : "owned"}${space ? "&space=" + space : ""}`;
  const taskHref =
    (r.adaptive || r.practice_mode === "skill_v1") && space && source
      ? `/account/wordlists?space=${space}&wordlist=${encodeURIComponent(source.id)}`
      : r.adaptive
        ? source
          ? `${source.state === "published" ? "" : "/account"}/wordlists/${source.id}`
          : "/account/wordlists"
        : `/student/tasks/${r.task_id}`;
  const exitHref =
    r.adaptive || !origin
      ? taskHref
      : origin === "home" || origin === "starter"
        ? "/student/home?panel=tasks"
        : "/student/practice";
  const deadline = r.expires_at && (
    <>
      {uiText("webTask:deadline")}
      {new Date(r.expires_at).toLocaleString(locale, {
        timeZone: "Asia/Shanghai"
      })}
      {uiText("webTask:beijing_time")}
    </>
  );
  const cycle = plan.data?.current_cycle;
  const cycleSummary = !focused &&
    r.task_type === "daily" &&
    cycle &&
    !r.practice_mode && (
      <div className="rounded-2xl bg-muted/70 p-4 text-sm">
        <p>
          {uiText("webTask:task_cycle_v0_v1_v2_covered_v3_unavailable", {
            v0: cycle.cycle_number,
            v1: cycle.covered_count,
            v2: cycle.total_count,
            v3: cycle.blocked_count
          })}
        </p>
        <p>
          {uiText(
            "webTask:today_s_batch_and_cycle_coverage_are_tracked_separately_partial_valid_an"
          )}
        </p>
      </div>
    );
  const rewardSummary = !focused &&
    r.task_type === "daily" &&
    r.business_day && (
      <LearningRewardSummary
        key={`${userId}:${r.business_day}`}
        userId={userId}
        businessDay={r.business_day}
        completionId={r.completion_id}
      />
    );
  const nextStudyTask =
    !focused &&
    completed &&
    !r.adaptive &&
    (origin === "starter" ? (
      <Button asChild className="mb-5">
        <Link href="/student/home?panel=tasks">
          {uiText("webTask:starter_return")}
        </Link>
      </Button>
    ) : (
      <NextStudyTask userId={userId} exclude={r.task_id} />
    ));
  // Only use per-question totals when the whole round is present, not one page of a mixed task.
  if (
    completed &&
    !r.adaptive &&
    !focused &&
    qs.data.pagination.total_pages === 1 &&
    qs.data.items.length > 0 &&
    qs.data.items.every(
      (q) => q.answered && (q.follow_along || q.feedback?.follow_along_outcome)
    )
  ) {
    return (
      <FollowAlongRecap
        runId={id}
        taskHref={taskHref}
        questions={qs.data.items}
        confirmed={r.correct_count}
        deadline={deadline}
      >
        {nextStudyTask}
        {cycleSummary}
        {rewardSummary}
      </FollowAlongRecap>
    );
  }
  const choice = multi || singleChoice;
  const choiceTask =
    r.question_type === "choice_en_to_zh" ||
    r.question_type === "choice_zh_to_en" ||
    r.question_type === "multi_select_en_to_zh";
  const handwritingAvailable =
    r.question_type === "handwriting_zh_to_en" ||
    ((choiceTask ||
      r.question_type === "form_spelling_zh_to_en" ||
      r.question_type === "spelling_zh_to_en") &&
      !capabilities.isError &&
      capabilities.data?.practice_features?.includes(
        "spelling_handwriting_v1"
      ) === true);
  const translationOnly = translationSummary?.question_count === r.target_count;
  const includesFollowAlong =
    !translationOnly &&
    (plan.data?.question_types?.includes("follow_along") === true ||
      qs.data.items.some(
        (q) => q.follow_along || q.feedback?.follow_along_outcome
      ));
  const usesAllResults =
    !r.skill_progress &&
    (includesFollowAlong || (!!translationSummary && !translationOnly));
  const correctCount = r.skill_progress?.first_correct ?? r.correct_count;
  const resultCount =
    r.skill_progress?.graded_count ??
    (usesAllResults
      ? r.answered_count
      : Math.max(
          0,
          r.answered_count -
            (translationSummary?.uncertain_count ?? 0) -
            (translationSummary?.skipped_count ?? 0)
        ));
  const emptyRateLabel = r.skill_progress
    ? uiText("webTask:skill_no_grades")
    : translationSummary
      ? uiText("webTask:translation_unscored")
      : undefined;
  const passLabel = uiText(
    includesFollowAlong ? "webTask:correct_or_confirmed" : "webTask:correct_2"
  );
  const otherLabel = uiText(
    usesAllResults ? "webTask:other_results" : "webTask:incorrect"
  );
  const rateLabel = uiText(
    includesFollowAlong
      ? "webTask:correct_or_confirmed_rate"
      : usesAllResults
        ? "webTask:correct_share"
        : "webTask:accuracy"
  );
  const records = qs.data.items.filter(
    (q) => q.answered || !q.content_available
  );
  const missed = (q: LearningQuestion) => {
    if (!q.translation) return q.feedback?.is_correct === false;
    const verdict = translationMeaning(
      q.translation,
      r.practice_mode === "skill_v1"
    );
    return verdict === "needs_work" || verdict === "missed";
  };
  const otherRecords = records.filter((q) =>
    usesAllResults ? q.feedback?.is_correct === false : missed(q)
  );
  const correctRecords = records.filter((q) => q.feedback?.is_correct === true);
  const visibleRecords =
    r.state !== "completed" || recordFilter === "all"
      ? records
      : recordFilter === "correct"
        ? correctRecords
        : otherRecords;
  const keyboardMode =
    preferKeyboard ?? (!tablet && r.question_type !== "handwriting_zh_to_en");
  const keyboardNext =
    spelling &&
    active &&
    isSpellingPrompt(next) &&
    (keyboardMode || !handwritingAvailable);
  // Mount the actual answer field in the tap, not after the network round trip.
  // Drafts are keyed to the proposed question, so a remote advance cannot carry text over.
  const preparingInput =
    advancing && keyboardNext && revealed ? next : undefined;
  const displayResult = preparingInput ? undefined : revealed;
  const submittedText = displayResult?.feedback?.submitted_answer;
  const savedDraft =
    draft?.questionId === displayResult?.id && typeof draft?.value === "string"
      ? draft.value
      : "";
  const spellingValue = displayResult
    ? submittedText === "不确定"
      ? ""
      : (submittedText ?? savedDraft)
    : answer;
  const spellingButton =
    "col-start-2 min-h-11 w-36 gap-1 whitespace-normal px-2 py-1 leading-tight tracking-normal";
  const continueAction = (
    <Button
      ref={continueButton}
      type="button"
      size={singleChoice ? "lg" : "default"}
      className={
        singleChoice
          ? "@max-[400px]:px-3"
          : spelling
            ? spellingButton
            : undefined
      }
      onKeyDown={(event) => {
        if (
          (singleChoice || spelling) &&
          event.repeat &&
          (event.key === "Enter" || event.key === " ")
        )
          event.preventDefault();
      }}
      disabled={busy || advancing || readFailed}
      aria-busy={advancing}
      onClick={async (event) => {
        advanceClick.remember(event);
        const touch = window.matchMedia?.("(pointer: coarse)").matches;
        const focusInput = () =>
          practiceArea.current
            ?.querySelector<HTMLInputElement>("[data-spelling-input]")
            ?.focus({ preventScroll: true });
        // The other device may have advanced while this feedback stayed visible.
        if (spelling && active) {
          if (!onlineManager.isOnline() || !navigator.onLine) {
            setError(localText(webTask, "webTask:progress_offline"));
            return;
          }
          setError("");
          if (keyboardNext) {
            flushSync(() => setAdvancing(true));
            focusInput();
          } else setAdvancing(true);
          const ready = await refreshSpellingProgress();
          if (!op.current()) return;
          if (!ready) {
            setAdvancing(false);
            return;
          }
        }
        const advance = () => {
          setAdvancing(false);
          setLastGraded(null);
          setAdjustment(null);
          setIntent(null);
          if (!keyboardNext) setDraft(null);
          setError("");
        };
        if (isSpellingPrompt(next) && touch) {
          flushSync(advance);
          if (document.activeElement === document.body) focusInput();
        } else advance();
      }}
    >
      {uiText(
        completed
          ? "webTask:view_round_summary"
          : next
            ? "webTask:next_question"
            : "webTask:continue_practice"
      )}
      {(singleChoice || spelling) && (
        <ArrowRight aria-hidden className="size-4 @max-[400px]:hidden" />
      )}
    </Button>
  );
  const submissionProblem = readProblem || (
    <>
      {advancing && progressPaused && (
        <p role="status" className={hintText}>
          {uiText("webTask:progress_offline")}
        </p>
      )}
      {error && !pendingAccepted && (
        <p role="alert" className={`${alertText} text-center`}>
          {uiText(error)}
        </p>
      )}
      {reloadSuggested && (
        <div className="flex justify-center">
          <button
            className={buttonClass}
            type="button"
            onClick={() => {
              getReloadProtection(window).requestNavigation(
                () => window.location.reload(),
                "retry"
              );
            }}
          >
            {uiText("webTask:reload_page")}
          </button>
        </div>
      )}
      {uncertain && (
        <div className="space-y-3 text-center">
          <button
            className={primaryButtonClass}
            type="button"
            onClick={retryAnswer}
          >
            {uiText("webTask:retry_original_answer")}
          </button>
          <p className={hintText}>
            {uiText(
              "webTask:the_result_is_unconfirmed_your_original_answer_is_preserved_and_the_same"
            )}
          </p>
        </div>
      )}
    </>
  );
  const supportsExplanation =
    (r.practice_mode !== "skill_v1" || completed) &&
    capabilities.data?.practice_features?.includes("choice_explanation_v1") ===
      true;
  function recheckChoiceSource() {
    void capabilities.refetch();
    // A withdrawn source can invalidate the entire run.
    setCheckingSource(true);
    void Promise.all([refreshRun(), refreshQuestions()]).finally(() => {
      if (op.current()) setCheckingSource(false);
    });
  }
  const practiceHeader = current && (
    <header className="space-y-2.5 px-1 group-data-compact/spell:space-y-1">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Button
          asChild
          variant="ghost"
          size="compact"
          className="touch-target justify-self-start whitespace-nowrap text-foreground-muted"
        >
          <Link
            href={exitHref}
            onClick={(event) => {
              if (
                (spelling || resolvingSpelling || current.translation) &&
                !mayLeave()
              )
                event.preventDefault();
            }}
          >
            <X className="size-4" aria-hidden />
            {uiText("webTask:exit_practice")}
          </Link>
        </Button>
        <p className="whitespace-nowrap text-center text-sm tabular-nums text-foreground-muted">
          {activePhase &&
            phaseMessageKeys[
              activePhase.kind as keyof typeof phaseMessageKeys
            ] && (
              <span className="mr-2 text-foreground-muted">
                {uiText(
                  phaseMessageKeys[
                    activePhase.kind as keyof typeof phaseMessageKeys
                  ]
                )}
              </span>
            )}
          {current.group_index && (
            <span className="mr-2 text-foreground-muted">
              {uiText("webTask:skill_group", { v0: current.group_index })}
            </span>
          )}
          {r.adaptive?.round === 1 ? (
            uiText("webTask:adaptive_first_count", {
              v0: current.position + 1,
              v1: r.adaptive.round_size
            })
          ) : r.adaptive ? (
            uiText("webTask:adaptive_round", {
              v0: r.adaptive.round,
              v1: r.adaptive.remaining
            })
          ) : (
            <>
              <span className="font-semibold text-foreground">
                {activePhase
                  ? activePhase.answered_count + 1
                  : current.position + 1}
              </span>
              {" / "}
              {activePhase?.question_count ?? r.target_count}
            </>
          )}
        </p>
        <span className="justify-self-end rounded-full border border-border/80 bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
          {r.settings.english_variant}
        </span>
      </div>
      <ProgressBar
        value={
          r.adaptive
            ? r.adaptive.round_size - (r.target_count - r.answered_count)
            : (activePhase?.answered_count ?? r.answered_count)
        }
        max={
          r.adaptive?.round_size ??
          activePhase?.question_count ??
          r.target_count
        }
        label={uiText(
          r.practice_mode
            ? "webTask:progress_this_practice"
            : "webTask:progress_this_round"
        )}
      />
      {r.adaptive?.round === 1 && (
        <p className="text-center text-xs text-foreground-muted">
          {uiText("webTask:adaptive_first")}
        </p>
      )}
    </header>
  );
  return (
    <PageShell size={focused ? "lg" : "md"} embedded={focused}>
      {!focused && (
        <PageHeader
          back={{
            href: taskHref,
            label: r.adaptive
              ? uiText("webTask:back_to_word_list")
              : r.state === "invalidated"
                ? uiText("webTask:back_to_task_to_restart")
                : uiText("webTask:task_and_history")
          }}
          eyebrow={`${uiText(runLabels[r.state])} · ${r.settings.cefr_level} / ${r.settings.english_variant}`}
          title={
            r.state === "completed"
              ? uiText(
                  r.adaptive
                    ? "webTask:adaptive_complete"
                    : "webTask:batch_completed"
                )
              : uiText(
                  questionTypeLabel(r.question_type, plan.data?.question_types)
                )
          }
          description={
            <>
              {r.skill_progress
                ? uiText("webTask:skill_rule")
                : r.adaptive
                  ? completed &&
                    uiText("webTask:adaptive_summary", {
                      v0: r.adaptive.total,
                      v1: r.answered_count
                    })
                  : r.practice_mode && !translationSummary
                    ? uiText(
                        "webTask:up_to_30_questions_including_retries_per_practice_an_incorrect_question"
                      )
                    : !translationSummary &&
                      uiText("webTask:completion_counts_valid_answers")}
              {deadline}
            </>
          }
        />
      )}
      {nextStudyTask}
      <div
        ref={practiceArea}
        onClickCapture={(event) =>
          advanceClick.guard(event, r.adaptive ? current?.id : undefined)
        }
        className={cn(
          focused && "mx-auto w-full max-w-7xl px-6 pt-4 pb-10",
          spelling
            ? "group/spell px-3 space-y-4 sm:px-6 any-pointer-coarse:[&_button]:min-h-11 any-pointer-coarse:[&_button]:min-w-11"
            : focused && !current?.follow_along
              ? "flex min-h-[calc(var(--tsz-viewport-height)-11rem)] flex-col justify-center space-y-6"
              : "space-y-6"
        )}
      >
        {awaitingSummary && awaitingPhase && !revealed && (
          <section className={box} aria-live="polite">
            <div className="space-y-2">
              <h2 className={sectionTitle}>
                {uiText("webTask:phase_summary_title")}
              </h2>
              <p className={hintText}>
                {phaseMessageKeys[
                  awaitingPhase.kind as keyof typeof phaseMessageKeys
                ]
                  ? uiText(
                      phaseMessageKeys[
                        awaitingPhase.kind as keyof typeof phaseMessageKeys
                      ]
                    )
                  : awaitingPhase.kind}
              </p>
            </div>
            {awaitingPhase.summary && (
              <SummaryRatioCard
                passLabel={uiText("webTask:correct_2")}
                passCount={awaitingPhase.summary.correct_count}
                failLabel={uiText("webTask:incorrect")}
                failCount={Math.max(
                  0,
                  awaitingPhase.summary.total_count -
                    awaitingPhase.summary.correct_count
                )}
                rateLabel={rateLabel}
              />
            )}
            <Button
              type="button"
              onClick={() => void continuePhase()}
              disabled={phaseContinuing}
            >
              {phaseContinuing
                ? uiText("webTask:submitting")
                : uiText("webTask:phase_continue")}
              {!phaseContinuing && (
                <ArrowRight className="size-4" aria-hidden />
              )}
            </Button>
          </section>
        )}
        {completed && !revealed && r.skill_progress && (
          <SkillPractice
            key={r.id}
            runId={r.id}
            onPractising={(open) => setRemedyRun(open ? r.id : null)}
            progress={r.skill_progress}
            refresh={() => {
              void refreshRun();
            }}
          />
        )}
        {completed &&
          !revealed &&
          r.skill_progress &&
          againHref &&
          plan.data?.task.wordlist_ids.length === 1 &&
          r.skill_progress.remedy_count > 0 && (
            <Button asChild variant="outline">
              <Link href={`${againHref}&weakFrom=skill.${r.id}`}>
                {uiText("webTask:adaptive_weak_again")}
              </Link>
            </Button>
          )}
        {completed && !revealed && r.adaptive && (
          <section className={box}>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Object.entries(adaptiveLabels).map(([key, label]) => {
                const count = r.adaptive?.[key as keyof typeof adaptiveLabels];
                return count ? (
                  <div key={key}>
                    <dt className={hintText}>{uiText(label)}</dt>
                    <dd className="text-xl font-semibold tabular-nums">
                      {count}
                    </dd>
                  </div>
                ) : null;
              })}
            </dl>
            {againHref && (
              <div className="flex flex-wrap gap-3">
                {r.adaptive.partial + r.adaptive.weak > 0 && (
                  <Button asChild>
                    <Link href={`${againHref}&weakFrom=${r.id}`}>
                      {uiText("webTask:adaptive_weak_again")}
                    </Link>
                  </Button>
                )}
                <Button variant="outline" asChild>
                  <Link href={againHref}>
                    {uiText("webTask:adaptive_again")}
                  </Link>
                </Button>
              </div>
            )}
          </section>
        )}
        {completed && !revealed && (
          <SummaryRatioCard
            passLabel={passLabel}
            passCount={correctCount}
            failLabel={otherLabel}
            failCount={Math.max(0, resultCount - correctCount)}
            rateLabel={rateLabel}
            emptyRateLabel={emptyRateLabel}
            filterLabel={uiText("webTask:filter_page_records")}
            filterValue={recordFilter}
            onFilterChange={setRecordFilter}
            filterOptions={[
              {
                value: "all",
                label: `${uiText("webTask:all_records")} (${records.length})`
              },
              {
                value: "wrong",
                label: `${otherLabel} (${otherRecords.length})`
              },
              {
                value: "correct",
                label: `${passLabel} (${correctRecords.length})`
              }
            ]}
          />
        )}
        {completed &&
          !revealed &&
          translationSummary &&
          r.skill_progress?.meaning_correct === undefined && (
            <p className="text-sm tabular-nums text-foreground-muted">
              {!translationOnly && translationGraded > 0 && (
                <>
                  {uiText("webTask:translation_meaning_rate", {
                    v0: translationSummary.meaning_correct_count,
                    v1: translationGraded
                  })}
                  {" · "}
                </>
              )}
              {uiText("webTask:translation_summary", {
                v0: translationSummary.independent_count,
                v1: translationSummary.assisted_count,
                v2: translationSummary.uncertain_count,
                v3: translationSummary.skipped_count
              })}
            </p>
          )}
        {checkingOther ? (
          <div className="space-y-4">
            {busy ? (
              <p role="status">{uiText("webTask:submitting")}</p>
            ) : (
              submissionProblem
            )}
            <Link
              className={buttonClass}
              href={exitHref}
              onClick={(event) => {
                if (!mayLeave()) event.preventDefault();
              }}
            >
              {uiText("webTask:exit_practice")}
            </Link>
          </div>
        ) : current?.follow_along ? (
          <>
            {error && !busy && !uncertain && (
              <PageNotice tone="error">{uiText(error)}</PageNotice>
            )}
            <FollowAlongQuestion
              key={current.id}
              runId={id}
              question={current.follow_along}
              handled={r.answered_count}
              total={r.target_count}
              moreRounds={
                r.adaptive &&
                (r.adaptive.round === 1 || r.adaptive.remaining > 1)
              }
              progressState={busy ? "saving" : uncertain ? "retry" : "idle"}
              transport={{
                audio: api.learning.followAlongAudio,
                assess: api.learning.assessFollowAlong,
                cancel: api.learning.cancelFollowAlong
              }}
              exitHref={exitHref}
              onRefresh={async (signal) => {
                await Promise.all([
                  run.refetch({ throwOnError: true }),
                  qs.refetch({ throwOnError: true })
                ]);
                signal.throwIfAborted();
              }}
              onAdvance={(attemptId, event) => {
                advanceClick.remember(event);
                void submit(false, attemptId);
              }}
              onRetry={retryAnswer}
            />
          </>
        ) : current?.translation ? (
          <PracticeStage
            header={practiceHeader}
            className="landscape:min-[960px]:max-w-none"
          >
            <TranslationQuestion
              mayLeaveRef={translationMayLeave}
              key={`${current.id}:${current.translation.stage}`}
              question={current.translation}
              deferFeedback={r.adaptive?.round === 1}
              skillPractice={r.practice_mode === "skill_v1"}
              busy={busy || (awaitingFinalRun && run.isFetching)}
              retrySubmission={
                !!pendingTranslation &&
                translationIntent?.questionId === current.id
              }
              error={acceptedTranslation ? "" : uiText(error)}
              continueLabel={uiText(
                completed
                  ? "webTask:view_round_summary"
                  : next
                    ? "webTask:next_question"
                    : "webTask:continue_practice"
              )}
              continueRef={continueButton}
              onAction={(action) => void submitTranslation(action)}
              onContinue={() => {
                setLastGraded(null);
                setTranslationIntent(null);
                setError("");
              }}
            />
          </PracticeStage>
        ) : current && singleChoice ? (
          <PracticeStage header={practiceHeader} className="@container">
            <SingleChoiceQuestion
              key={current.id}
              question={
                r.adaptive ? { ...current, practice_kind: undefined } : current
              }
              runId={id}
              userId={userId}
              accent={accent}
              busy={busy}
              uncertain={uncertain}
              pendingAnswer={
                pending?.question_id === current.id ? pending.answer : undefined
              }
              selected={answer}
              onConfirm={() => void submit(false, undefined, answer)}
              onChoose={chooseOption}
              onUnsure={
                r.practice_mode
                  ? () => {
                      if (!uncertain) void submit(true);
                    }
                  : undefined
              }
              supportsExplanation={supportsExplanation}
              onUnavailable={recheckChoiceSource}
              continueAction={continueAction}
            >
              {submissionProblem}
            </SingleChoiceQuestion>
          </PracticeStage>
        ) : current ? (
          <PracticeStage
            header={practiceHeader}
            className={
              spelling
                ? "space-y-2 sm:space-y-3.5 group-data-compact/spell:space-y-1"
                : undefined
            }
          >
            <form
              className={multi ? "usage-practice" : "word-practice"}
              onSubmit={(e) => {
                e.preventDefault();
                if (!composing.current) void submit();
              }}
            >
              <PracticeStagePrompt
                className={
                  spelling
                    ? "flex min-h-36 flex-col gap-2 px-4 py-4 sm:min-h-44 sm:gap-3 sm:px-8 sm:py-6 group-data-compact/spell:min-h-0 group-data-compact/spell:gap-1 group-data-compact/spell:py-2"
                    : "flex min-h-[140px] flex-col justify-center gap-3.5 sm:min-h-[188px] sm:gap-4"
                }
              >
                <div className="question-kind flex flex-wrap items-center gap-3">
                  <div
                    className={
                      multi ||
                      r.practice_mode === "skill_v1" ||
                      current.form_spelling ||
                      current.practice_kind
                        ? "basis-full text-sm"
                        : "sr-only"
                    }
                  >
                    <span className="rounded-full bg-primary-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
                      {uiText(
                        multi
                          ? choiceInstruction(current)
                          : r.practice_mode === "skill_v1"
                            ? "webTask:skill_spell"
                            : current.form_spelling
                              ? "webTask:spell_base_form"
                              : "webTask:read_chinese_write_english"
                      )}
                    </span>
                    {!r.adaptive && current.practice_kind && (
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
                        {uiText(
                          current.practice_kind === "retry"
                            ? "webTask:retry_incorrect_answer"
                            : "webTask:due_review"
                        )}
                      </span>
                    )}
                  </div>
                  {!multi && <span>{uiText("webTask:write_prompt")}</span>}
                  {!multi && (
                    <SpellingPart code={current.prompt?.part_of_speech} />
                  )}
                </div>
                <div className="question-content flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h1
                    data-practice-clue=""
                    key={current.id}
                    className={cn(
                      "min-w-0 font-bold leading-tight tracking-tight text-foreground",
                      multi
                        ? "font-[family-name:var(--tsz-font-words)] text-[clamp(1.75rem,4.8vw,3rem)] break-normal [overflow-wrap:anywhere]"
                        : "text-2xl wrap-anywhere sm:text-[30px]"
                    )}
                  >
                    <span className="sr-only">
                      {uiText("webTask:question_v0", {
                        v0: current.position + 1
                      })}{" "}
                    </span>
                    {multi ? (
                      <HighlightedUsage question={multi} />
                    ) : preparingInput ? (
                      <span
                        role="status"
                        className="inline-block h-5 w-24 rounded bg-muted"
                        aria-label={uiText(
                          "webTask:restoring_progress_from_the_server"
                        )}
                      />
                    ) : (
                      current.prompt?.definition
                    )}
                  </h1>
                  {multi && (
                    <LearningAnswerAudio
                      runId={id}
                      questionId={current.id}
                      userId={userId}
                      available={current.content_available}
                      accent={accent}
                      prompt="usage"
                    />
                  )}
                </div>
                {spelling && (
                  <div className="word-audio flex min-h-11 flex-wrap items-center gap-2 text-sm text-foreground-muted group-data-compact/spell:empty:hidden [&>div]:mt-0">
                    {current.form_spelling &&
                      !preparingInput &&
                      !!readingRows?.length && (
                        <LearningReadings
                          key={current.id}
                          runId={id}
                          questionId={current.id}
                          accent={accent}
                          rows={readingRows}
                          playable={!displayResult && !revealed}
                        />
                      )}
                    {current.form_spelling &&
                      !preparingInput &&
                      !readingRows?.length &&
                      hint.data?.phonetic && (
                        <span className="tsz-phonetics">
                          {hint.data.phonetic}
                        </span>
                      )}
                    {displayResult?.feedback &&
                    (r.practice_mode !== "skill_v1" ||
                      displayResult.form_spelling) ? (
                      <LearningAnswerAudio
                        runId={id}
                        questionId={displayResult.id}
                        userId={userId}
                        available={displayResult.content_available}
                        hideEmpty
                        accent={accent}
                      />
                    ) : current.form_spelling && !revealed ? (
                      !hint.data ? (
                        <Button
                          type="button"
                          size="compact"
                          variant="ghost"
                          className="touch-target -ml-3"
                          disabled={locked || hint.isFetching}
                          onClick={() => void hint.refetch()}
                        >
                          {uiText(
                            hint.isError
                              ? "webTask:pronunciation_hint_retry"
                              : "webTask:reveal_spelling_hint"
                          )}
                        </Button>
                      ) : readingRows?.length ? null : hint.data.audio ? (
                        <LearningPronunciationButton
                          runId={id}
                          questionId={current.id}
                          accent={accent}
                          prompt="word"
                        />
                      ) : (
                        !hint.data.phonetic &&
                        uiText("webTask:pronunciation_hint_missing")
                      )
                    ) : null}
                  </div>
                )}
                {choiceTask &&
                  r.practice_mode !== "skill_v1" &&
                  !r.adaptive &&
                  !choice &&
                  !includesFollowAlong &&
                  r.question_type !== "multi_select_en_to_zh" && (
                    <p className={hintText}>
                      {uiText(
                        "webTask:no_suitable_multiple_choice_options_for_this_question_it_has_switched_to"
                      )}
                    </p>
                  )}
              </PracticeStagePrompt>
              <PracticeStageAction
                className={
                  spelling
                    ? "space-y-3 px-4 py-4 sm:space-y-5 sm:px-8 sm:py-6 group-data-compact/spell:space-y-2 group-data-compact/spell:py-2"
                    : "space-y-5"
                }
              >
                {multi && displayResult?.feedback ? (
                  <>
                    <ChoiceAnswerField
                      question={displayResult}
                      value={displayResult.feedback.selected_option_ids ?? []}
                      disabled
                      onChange={toggleChoice}
                    />
                    <div data-spelling-actions="" className="multi-result">
                      <div role="status" className="min-w-0 space-y-2">
                        <p
                          className={cn(
                            "font-semibold",
                            displayResult.feedback.is_correct
                              ? "text-success"
                              : "text-danger"
                          )}
                        >
                          {uiText(
                            displayResult.feedback.is_correct
                              ? "webTask:correct_2"
                              : "webTask:incorrect"
                          )}
                        </p>
                        <AnswerDetails question={displayResult} />
                      </div>
                      {continueAction}
                    </div>
                  </>
                ) : multi ? (
                  <ChoiceAnswerField
                    question={current}
                    value={selectedIds}
                    disabled={busy || uncertain}
                    onChange={toggleChoice}
                  />
                ) : (
                  <HandwritingAnswerField
                    key={preparingInput?.id ?? current.id}
                    runId={id}
                    questionId={preparingInput?.id ?? current.id}
                    onStateChange={onSpellingState}
                    handwritingAvailable={
                      handwritingAvailable && !preparingInput
                    }
                    preferKeyboard={keyboardMode}
                    onModeChange={setPreferKeyboard}
                    value={spellingValue}
                    feedback={displayResult?.feedback}
                    disabled={!!displayResult || (locked && !preparingInput)}
                    onChange={(value) =>
                      setDraft({
                        questionId: preparingInput?.id ?? current.id,
                        value
                      })
                    }
                  />
                )}
                {(!displayResult || spelling) && !uncertain && (
                  <div
                    data-spelling-actions=""
                    className={cn(
                      "gap-2 border-t border-border/60 pt-4 group-data-compact/spell:pt-2",
                      spelling
                        ? "grid grid-cols-[minmax(0,1fr)_auto] items-start"
                        : "flex flex-wrap items-center justify-end"
                    )}
                  >
                    {spelling && displayResult ? (
                      <>
                        {displayResult.feedback && (
                          <SpellingFeedback feedback={displayResult.feedback} />
                        )}
                        {continueAction}
                      </>
                    ) : (
                      <>
                        {r.practice_mode && (
                          <Button
                            type="button"
                            variant="ghost"
                            className={
                              spelling
                                ? "touch-target -ml-3 justify-self-start"
                                : "touch-target"
                            }
                            disabled={
                              locked || recognizingAnswer || hint.isFetching
                            }
                            onClick={() => void submit(true)}
                          >
                            {uiText("webTask:not_sure")}
                          </Button>
                        )}
                        <Button
                          className={spelling ? spellingButton : "min-w-28"}
                          onClick={advanceClick.remember}
                          disabled={
                            locked ||
                            recognizingAnswer ||
                            hint.isFetching ||
                            !canSubmit
                          }
                          type="submit"
                        >
                          {busy
                            ? uiText("webTask:submitting")
                            : uiText("webTask:submit_answer")}
                        </Button>
                      </>
                    )}
                  </div>
                )}
                {spelling &&
                  adjustment &&
                  adjustment.questionId === displayResult?.id && (
                    <p className="text-xs text-foreground-muted">
                      {uiText("webTask:spelling_adjusted", {
                        v0: adjustment.before,
                        v1: adjustment.after
                      })}
                    </p>
                  )}
                {submissionProblem}
              </PracticeStageAction>
            </form>
          </PracticeStage>
        ) : (
          <div className="glass rounded-3xl p-2">
            <div className="space-y-6 rounded-[20px] bg-surface/80 px-6 py-8 sm:px-10 sm:py-10">
              {r.state !== "completed" && (
                <div className="space-y-3">
                  <ProgressBar
                    value={r.answered_count}
                    max={r.target_count}
                    label={
                      r.practice_mode
                        ? uiText("webTask:progress_this_practice")
                        : uiText("webTask:progress_this_round")
                    }
                  />
                  <div className="flex flex-wrap justify-between gap-2 text-sm tabular-nums text-foreground-muted">
                    <p>
                      {uiText("webTask:answered_v0_v1_correct_v2", {
                        v0: r.answered_count,
                        v1: r.target_count,
                        v2: correctCount
                      })}
                      {r.practice_mode === "mastery_v1" &&
                        r.state === "active" &&
                        uiText("webTask:up_to_30_questions_this_practice")}
                    </p>
                    <p className="font-medium text-foreground">
                      {rateLabel}{" "}
                      {resultCount
                        ? `${Math.round((correctCount / resultCount) * 100)}%`
                        : (emptyRateLabel ?? "0%")}
                    </p>
                  </div>
                </div>
              )}
              <p className="py-6 text-center text-base text-foreground-muted">
                {r.state === "active"
                  ? uiText(
                      "webTask:no_valid_unanswered_questions_on_this_page_locate_questions_on_other_pag"
                    )
                  : r.state === "invalidated"
                    ? uiText(
                        "webTask:entry_or_word_list_sources_changed_so_this_round_cannot_continue_submitt_2"
                      )
                    : r.state !== "completed"
                      ? uiText(
                          "webTask:this_round_cannot_continue_answer_history_is_available_return_to_the_tas"
                        )
                      : !r.skill_progress &&
                          !r.adaptive &&
                          r.practice_mode &&
                          !translationSummary
                        ? uiText(
                            "webTask:practice_completed_correct_words_await_confirmation_on_later_days_unfini"
                          )
                        : uiText("webTask:round_completion_saved")}
              </p>
              {r.state === "active" && !next && (
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy || uncertain || locating}
                    onClick={() => void locate()}
                  >
                    {locating
                      ? uiText("webTask:locating")
                      : uiText("webTask:locate_answerable_question")}
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy || uncertain}
                    onClick={() =>
                      void Promise.all([
                        run.refetch(),
                        qs.refetch(),
                        plan.refetch()
                      ])
                    }
                  >
                    {uiText("webTask:check_sources")}
                  </button>
                </div>
              )}
              {error && !pendingAccepted && (
                <p role="alert" className={`${alertText} text-center`}>
                  {uiText(error)}
                </p>
              )}
              {reloadSuggested && (
                <button
                  className={buttonClass}
                  type="button"
                  onClick={() => {
                    if (
                      !draft?.value.length ||
                      window.confirm(
                        uiText(
                          "webTask:reloading_discards_your_unsubmitted_answer_reload"
                        )
                      )
                    )
                      window.location.reload();
                  }}
                >
                  {uiText("webTask:reload_page")}
                </button>
              )}
              {uncertain && (
                <div className="space-y-3 text-center">
                  <button
                    className={primaryButtonClass}
                    type="button"
                    onClick={retryAnswer}
                  >
                    {uiText("webTask:retry_original_answer")}
                  </button>
                  <p className={hintText}>
                    {uiText(
                      "webTask:the_result_is_unconfirmed_your_original_answer_is_preserved_and_the_same"
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
        {focused &&
          !r.adaptive &&
          !openingWindow &&
          qs.data.pagination.total_pages > 1 && (
            <Pager
              page={page}
              total={qs.data.pagination.total_pages}
              disabled={locked || locating || !!pendingTranslation}
              onChange={(p) => {
                if ((spelling || current?.translation) && !mayLeave()) return;
                setLastGraded(null);
                setIntent(null);
                setTranslationIntent(null);
                setPage(p);
                setDraft(null);
                setError("");
              }}
            />
          )}
        {cycleSummary}
        {rewardSummary}
        {!focused && remedyRun !== r.id && (
          <div className={box}>
            <h2 className={sectionTitle}>
              {r.practice_mode
                ? uiText("webTask:practice_records")
                : uiText("webTask:round_records")}
            </h2>
            {visibleRecords.length === 0 && (
              <ListEmpty
                description={uiText(
                  records.length
                    ? "webTask:no_matching_page_records"
                    : "webTask:no_answer_records_on_this_page_yet"
                )}
              />
            )}
            <ul className="space-y-3" aria-live="polite">
              {visibleRecords.map((q) => (
                <li
                  className={`rounded-2xl border px-4 py-3.5 ${
                    !q.feedback ||
                    (!q.feedback.is_correct &&
                      (q.feedback.follow_along_outcome || !missed(q)))
                      ? "border-border bg-muted/50"
                      : q.feedback.is_correct
                        ? "border-success/25 bg-success-muted"
                        : "border-danger/25 border-l-[3px] border-l-danger/80 bg-danger-muted"
                  }`}
                  key={q.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm text-foreground">
                      <span className="mr-2 tabular-nums text-foreground-muted">
                        {q.position + 1}.
                      </span>
                      {q.adaptive_result &&
                        Object.entries(adaptiveLabels).map(([key, label]) =>
                          q.adaptive_result === key ? (
                            <span
                              key={key}
                              className="mr-2 text-xs font-medium text-foreground-muted"
                            >
                              {uiText(label)}
                            </span>
                          ) : null
                        )}
                      {q.follow_along?.word ??
                        q.translation?.clues[0]?.text ??
                        q.multi_select?.text ??
                        q.meaning_choice?.usage?.text ??
                        q.meaning_choice?.spelling ??
                        q.prompt?.definition ??
                        uiText(
                          "webTask:source_content_is_currently_inaccessible"
                        )}
                    </p>
                    {q.feedback && (
                      <span
                        className={`shrink-0 text-xs font-medium ${
                          q.feedback.is_correct
                            ? "text-success"
                            : q.feedback.follow_along_outcome || !missed(q)
                              ? "text-foreground-muted"
                              : "text-danger"
                        }`}
                      >
                        {q.translation
                          ? uiText(
                              translationVerdicts[
                                translationMeaning(
                                  q.translation,
                                  r.practice_mode === "skill_v1"
                                )
                              ]
                            )
                          : q.feedback.follow_along_outcome
                            ? followAlongText(
                                `webFollowAlong:count_${q.feedback.follow_along_outcome}`
                              )
                            : q.feedback.is_correct
                              ? uiText("webTask:correct_2")
                              : uiText("webTask:incorrect")}
                      </span>
                    )}
                  </div>
                  {q.feedback && !q.feedback.follow_along_outcome && (
                    <div className="mt-2">
                      <AnswerDetails question={q} />
                      {r.practice_mode === "skill_v1" &&
                        supportsExplanation &&
                        q.content_available &&
                        q.meaning_choice &&
                        !q.meaning_choice.custom && (
                          <ChoiceHistoryExplanation
                            runId={id}
                            userId={userId}
                            question={q}
                            onUnavailable={recheckChoiceSource}
                          />
                        )}
                    </div>
                  )}
                  {q.answered &&
                    !q.translation &&
                    !q.meaning_choice?.custom &&
                    (r.practice_mode !== "skill_v1" ||
                      !isSpellingPrompt(q) ||
                      q.form_spelling) &&
                    q.feedback &&
                    !q.feedback.follow_along_outcome && (
                      <LearningAnswerAudio
                        history
                        runId={id}
                        questionId={q.id}
                        userId={userId}
                        available={q.content_available}
                        accent={accent}
                        prompt={
                          q.multi_select || q.meaning_choice?.usage
                            ? "usage"
                            : undefined
                        }
                      />
                    )}
                </li>
              ))}
            </ul>
            <Pager
              page={page}
              total={qs.data.pagination.total_pages}
              disabled={busy || uncertain || locating || !!pendingTranslation}
              onChange={(p) => {
                setLastGraded(null);
                setIntent(null);
                setTranslationIntent(null);
                setPage(p);
                setDraft(null);
                setError("");
              }}
            />
          </div>
        )}
      </div>
    </PageShell>
  );
}
