"use client";
import { FreePractice } from "./FreePractice";
import { StarterLesson } from "./StarterLesson";
import { StudyBoard } from "@/features/task/components/StudyBoard";
import { ListSkeleton } from "@/features/shell/Loading";
import { EmptyState } from "@nyaapet/ui/components/empty-state";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { webStudentHomeDashboard as webStudentHome } from "@/i18n/messages/student-home/dashboard";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import {
  TaskWaterCard,
  personalTaskTone
} from "@/features/task/components/TaskWaterCard";
import { planStatusLabels } from "@/features/task/components/PlanCoverage";
import { featuredPlan } from "@/features/task/components/plan-api";
import { useUserStore } from "@/stores/user";
import { AppTopbar } from "@/features/shell/AppTopbar";

export function StudentHome({
  initialTasks = false
}: { initialTasks?: boolean } = {}) {
  const uiText = useWebText(webStudentHome);
  const user = useUserStore((state) => state.user);
  if (!user) return null;
  if (!user.roles.includes("student"))
    return (
      <main className="mx-auto max-w-2xl space-y-5 px-6 py-16">
        <h1 className="text-3xl font-semibold">
          {uiText("webStudentHomeDashboard:learning_home")}
        </h1>
        <p role="alert">
          {uiText(
            "webStudentHomeDashboard:you_need_a_student_role_to_use_the_learning_home"
          )}
        </p>
        <Button asChild variant="outline">
          <Link href="/">
            {uiText("webStudentHomeDashboard:go_to_website_home")}
          </Link>
        </Button>
      </main>
    );
  return (
    <HomeWorkspace key={user.id} userId={user.id} initialTasks={initialTasks} />
  );
}

function HomeWorkspace({
  userId,
  initialTasks
}: {
  userId: string;
  initialTasks: boolean;
}) {
  return (
    <>
      <AppTopbar />
      <FreePractice
        initialTasks={initialTasks}
        userId={userId}
        fallback={
          <>
            <StarterLesson userId={userId} />
            <StudyBoard
              userId={userId}
              home
              fallback={<LegacyHome userId={userId} />}
            />
          </>
        }
      />
    </>
  );
}
function LegacyHome({ userId }: { userId: string }) {
  const uiText = useWebText(webStudentHome);
  const taskText = useWebText(webTask);
  const tasks = useQuery({
    queryKey: ["learning-plans", userId, "featured"],
    queryFn: ({ signal }) => featuredPlan({ signal }),
    refetchOnMount: "always",
    refetchOnWindowFocus: "always"
  });
  // 重新读取失败时缓存仍在，不能让页头与失败提示各说各话。
  const featured = tasks.isError ? undefined : tasks.data;
  const mastery =
    featured?.mode === "mastery_v1" || featured?.mode === "skill_v1";
  const run = featured?.current_run;
  const continuing = featured?.can_start && run?.state === "active";
  const completed =
    featured?.mode !== "legacy_v1"
      ? featured?.current_cycle?.state === "completed"
      : run?.state === "completed";
  const cycle = featured?.current_cycle;
  const useRun = !!run && (!cycle || featured?.task.task_type === "daily");
  const progress = useRun
    ? {
        value: run.answered_count,
        max: run.target_count,
        label: uiText("webStudentHomeDashboard:progress_this_round")
      }
    : cycle && {
        value: cycle.covered_count,
        max: cycle.total_count,
        label: taskText(
          mastery
            ? "webTask:progress_confirmed_across_days"
            : "webTask:coverage_progress_this_cycle"
        )
      };
  const cycleSummary =
    cycle &&
    (featured?.mode === "skill_v1"
      ? taskText("webTask:skill_confirmed_summary", {
          v0: cycle.covered_count,
          v1: cycle.total_count
        })
      : featured?.mode === "adaptive_v1"
        ? taskText("webTask:adaptive_resume", {
            v0: cycle.covered_count,
            v1: cycle.total_count,
            v2: cycle.total_count - cycle.covered_count
          })
        : uiText(
            mastery
              ? "webStudentHomeDashboard:confirmed_across_days"
              : "webStudentHomeDashboard:covered_this_cycle"
          ) +
          uiText("webStudentHomeDashboard:v0_v1_questions", {
            v0: cycle.covered_count,
            v1: cycle.total_count
          }));
  const runSummary =
    run &&
    (cycle
      ? uiText("webStudentHomeDashboard:answered_today_v0_v1", {
          v0: run.answered_count,
          v1: run.target_count
        })
      : uiText("webStudentHomeDashboard:answered_this_round") +
        uiText("webStudentHomeDashboard:v0_v1_questions", {
          v0: run.answered_count,
          v1: run.target_count
        }));
  const showRun =
    !!run &&
    (continuing ||
      (run.state === "completed" && !(mastery && featured.can_start)));

  return (
    <div className="min-h-[var(--tsz-viewport-height)]">
      <main className="mx-auto flex min-h-[calc(var(--tsz-viewport-height)-64px)] max-w-5xl items-center px-3 pb-6 sm:px-6">
        <section
          aria-labelledby="learning-home-title"
          className="animate-in glass w-full rounded-3xl p-2"
        >
          <div className="flex min-h-[min(640px,calc(var(--tsz-viewport-height)-104px))] flex-col rounded-[20px] bg-surface/70 px-6 py-7 sm:px-10 sm:py-9">
            <div>
              <h1
                id="learning-home-title"
                className="text-2xl font-bold tracking-tight"
              >
                {uiText("webStudentHomeDashboard:learning_home")}
              </h1>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              {tasks.isPending ? (
                <ListSkeleton rows={1}>
                  {uiText("webStudentHomeDashboard:loading_learning_tasks")}
                </ListSkeleton>
              ) : tasks.isError ? (
                <div role="alert" className="space-y-4">
                  <p>
                    {uiText(
                      "webStudentHomeDashboard:could_not_load_learning_tasks_try_again"
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void tasks.refetch()}
                  >
                    {uiText("webStudentHomeDashboard:reload_image")}
                  </Button>
                </div>
              ) : featured ? (
                <>
                  <TaskWaterCard
                    as="article"
                    heading="h2"
                    title={featured.task.name}
                    tone={personalTaskTone(
                      featured.mode === "legacy_v1"
                        ? run?.state
                        : featured.status
                    )}
                    subtitle={uiText(
                      "webStudentHomeDashboard:v0_v1_word_lists",
                      {
                        v0: uiText(
                          featured.task.task_type === "daily"
                            ? "webStudentHomeDashboard:daily_task"
                            : "webStudentHomeDashboard:long_term_task"
                        ),
                        v1: featured.task.wordlist_ids.length
                      }
                    )}
                    progress={progress}
                    completed={
                      completed || featured.status === "today_completed"
                    }
                    status={
                      continuing
                        ? uiText("webStudentHomeDashboard:continue_this_round")
                        : featured.mode !== "legacy_v1"
                          ? uiText(planStatusLabels[featured.status])
                          : completed
                            ? uiText("webStudentHomeDashboard:round_completed")
                            : uiText(
                                "webStudentHomeDashboard:your_learning_tasks"
                              )
                    }
                    summary={<span>{useRun ? runSummary : cycleSummary}</span>}
                  >
                    {useRun && cycleSummary}
                  </TaskWaterCard>
                  <Button
                    asChild
                    className="mt-10 w-full sm:w-auto sm:min-w-56"
                    size="lg"
                  >
                    <Link
                      href={
                        showRun
                          ? `/student/practice/${run.id}`
                          : `/student/tasks/${featured.task.id}`
                      }
                    >
                      {continuing
                        ? uiText("webStudentHomeDashboard:continue_practice")
                        : showRun
                          ? uiText("webStudentHomeDashboard:view_records")
                          : uiText("webStudentHomeDashboard:view_task")}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </Button>
                </>
              ) : (
                <EmptyState>
                  <h2 className="text-2xl font-bold tracking-tight">
                    {uiText(
                      "webStudentHomeDashboard:start_with_your_first_learning_task"
                    )}
                  </h2>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-foreground-muted">
                    {uiText(
                      "webStudentHomeDashboard:choose_word_lists_and_create_a_task_that_suits_you"
                    )}
                  </p>
                  <Button
                    asChild
                    className="mt-8 w-full sm:w-auto sm:min-w-56"
                    size="lg"
                  >
                    <Link href="/student/tasks/new">
                      {uiText("webStudentHomeDashboard:create_learning_task")}
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </Button>
                </EmptyState>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
              <Button asChild variant="link" size="sm">
                <Link href="/student/practice">
                  {uiText("webStudentHomeDashboard:view_all_tasks")}
                </Link>
              </Button>
              <Button asChild variant="link" size="sm">
                <Link href="/wordlists">
                  {uiText("webStudentHomeDashboard:browse_word_list_library")}
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
