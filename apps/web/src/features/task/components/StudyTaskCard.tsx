"use client";
import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { StudyTask, LearningPlan } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { useWebText } from "@/i18n/client";
import { firstEndDate } from "./PlanDateRange";
import { webClass } from "@/i18n/messages/class";
import { webTask } from "@/i18n/messages/task";
import { BookOpen, GraduationCap, Play, ArrowRight, Waves } from "@/icons";
import { useTaskStatusLabel } from "@/features/class/components/classroom-ui";
import { TaskWaterCard, personalTaskTone } from "./TaskWaterCard";
import { planStatusLabels } from "./PlanCoverage";
import { isStartBusy } from "./usePlanStart";
import { learningError, useTaskAction } from "./useTaskAction";
export type Remember = (key: string) => void;
type ItemProps = {
  item: StudyTask;
  userId: string;
  remember?: Remember;
  day: string;
  home?: boolean;
};
function usePresentation(item: StudyTask, day: string) {
  const t = useWebText(webTask);
  const classroomText = useWebText(webClass);
  const name =
    item.source === "class" && item.kind === "fixed"
      ? classroomText("webClass:fixed")
      : item.name;
  const classStatus = useTaskStatusLabel(item.status, true);
  const status =
    item.source === "class"
      ? classStatus
      : t(
          planStatusLabels[item.status as LearningPlan["status"]] ??
            "webTask:board_details"
        );
  const unit = t(
    item.unit === "skill"
      ? "webTask:skill_units"
      : item.unit === "word"
        ? "webTask:board_words"
        : item.unit === "meaning"
          ? "webTask:board_meanings"
          : "webTask:board_questions"
  );
  const type =
    item.source === "practice"
      ? t("webTask:board_practice")
      : item.source === "class"
        ? item.class_names.join(" · ") || t("webTask:board_class")
        : t(
            item.kind === "daily"
              ? "webTask:daily_task"
              : "webTask:long_term_task"
          );
  const due =
    item.end_date && item.source === "class"
      ? item.assignment_version === 2
        ? classroomText("webClass:due_time", {
            date: firstEndDate(item.end_date, 2)
          })
        : item.end_date === day
          ? t("webTask:board_due")
          : t("webTask:board_end") + " " + item.end_date
      : null;
  const title = [
    type,
    due,
    item.shortfall
      ? classroomText("webClass:gap_count", { n: item.shortfall })
      : null,
    item.invalid_count
      ? classroomText("webClass:unavailable_count", { n: item.invalid_count })
      : null,
    item.blocked ? t("webTask:board_partial") : null
  ]
    .filter(Boolean)
    .join(" · ");
  const pending = ["start", "resume", "review"].includes(item.action);
  const summary =
    pending &&
    item.total > item.value &&
    item.unit !== "meaning" &&
    item.unit !== "skill"
      ? t("webTask:board_remaining") +
        " " +
        Math.max(0, item.total - item.value) +
        " " +
        unit
      : status;
  const target =
    item.source === "class"
      ? "/student/class-tasks/" + item.id + "/details"
      : item.source === "practice"
        ? "/student/practice/" + item.run_id
        : "/student/tasks/" + item.id;
  return {
    title,
    name,
    summary:
      item.action === "wait" && item.next_review_day
        ? t("webTask:board_wait") + " · " + item.next_review_day
        : summary,
    target,
    unit
  };
}
const actions = {
  resume: "webTask:continue_practice",
  start: "webTask:start_practice",
  review: "webTask:board_review",
  record: "webTask:view_records",
  wait: "webTask:board_schedule",
  unavailable: "webTask:board_reason",
  details: "webTask:board_details"
} as const;
export function StudyAction({
  item,
  userId,
  remember,
  day,
  home = false,
  primary = false,
  next = false
}: { primary?: boolean; next?: boolean } & ItemProps) {
  const t = useWebText(webTask);
  const origin = home ? "home" : "tasks";
  const { launch, waiting } = useTaskAction(userId, origin);
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { target } = usePresentation(item, day);
  const href =
    item.source === "class" && ["start", "resume"].includes(item.action)
      ? "/student/class-tasks/" + item.id + (home ? "?from=home" : "")
      : item.run_id && ["resume", "record"].includes(item.action)
        ? "/student/practice/" +
          item.run_id +
          (item.action === "resume" && item.source !== "practice"
            ? "?from=" + origin
            : "")
        : ["start", "review"].includes(item.action)
          ? null
          : target;
  const content = (
    <>
      {primary && <Play aria-hidden className="size-4 fill-current" />}
      {t(next ? "webTask:board_next_action" : actions[item.action])}
      {primary && <ArrowRight aria-hidden className="size-4" />}
    </>
  );
  const cls = primary
    ? "min-h-12 px-6"
    : "relative z-[2] min-h-11 shrink-0 rounded-full bg-primary-muted px-3 text-xs font-semibold text-primary dark:text-blue-300 hover:bg-primary/15 sm:px-5 sm:text-sm";
  if (href)
    return (
      <Button asChild variant={primary ? "default" : "ghost"} className={cls}>
        <Link prefetch={false} href={href} onClick={() => remember?.(item.id)}>
          {content}
        </Link>
      </Button>
    );
  return (
    <>
      <Button
        className={cls}
        variant={primary ? "default" : "ghost"}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          remember?.(item.id);
          try {
            await launch(item);
          } catch (e) {
            setError(t(learningError(e)));
            if (!isStartBusy(e))
              await client.invalidateQueries({ queryKey: ["study", userId] });
          } finally {
            setBusy(false);
          }
        }}
      >
        {content}
      </Button>
      {waiting && (
        <div className="relative z-[2] basis-full rounded-xl bg-surface p-2">
          {waiting}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="basis-full rounded-xl bg-surface p-2 text-xs text-danger"
        >
          {error}
        </p>
      )}
    </>
  );
}
export function TaskRow(props: ItemProps & { compact?: boolean }) {
  const { item, remember, day, compact } = props;
  const { title, name, summary, target } = usePresentation(item, day);
  const classroom = item.source === "class",
    Icon = classroom ? GraduationCap : BookOpen;
  return (
    <li
      data-study={item.id}
      className="flex flex-wrap items-center gap-2 py-3.5 sm:gap-4 sm:py-5"
    >
      <span
        className={
          "grid size-9 place-items-center rounded-xl sm:size-11 " +
          (classroom
            ? "bg-pink-500/10 text-pink-600 dark:text-pink-300"
            : "bg-primary-muted text-primary")
        }
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <Link
          className="font-bold hover:text-primary"
          href={target}
          prefetch={false}
          onClick={() => remember?.(item.id)}
        >
          {name}
        </Link>
        <p className="mt-1 text-xs text-foreground-muted sm:text-sm">
          {title} · {summary}
        </p>
        {compact && item.total > 0 && (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
            <div
              className={classroom ? "h-full bg-pink-600" : "h-full bg-primary"}
              style={{
                width: Math.min(100, (item.value / item.total) * 100) + "%"
              }}
            />
          </div>
        )}
      </div>
      <StudyAction {...props} />
    </li>
  );
}
export function Water(props: ItemProps) {
  const { item, remember, day } = props;
  const { title, name, summary, target, unit } = usePresentation(item, day);
  const t = useWebText(webTask);
  return (
    <TaskWaterCard
      board
      itemId={item.id}
      title={name}
      subtitle={title}
      tone={
        item.source === "class" ? "classroom" : personalTaskTone(item.status)
      }
      action={{
        href: target,
        label: t("webTask:board_details"),
        accessibleLabel: name + " · " + t("webTask:board_details"),
        onClick: () => remember?.(item.id)
      }}
      progress={{
        value: item.value,
        max: item.total,
        label: name + " · " + unit
      }}
      status={summary}
      summary={
        <span>
          {item.total > 0
            ? item.value + " / " + item.total + " " + unit + " · "
            : ""}
          {summary}
        </span>
      }
      control={<StudyAction {...props} />}
    />
  );
}

export function Featured(props: ItemProps & { optional: boolean }) {
  const { item, remember, day } = props;
  const t = useWebText(webTask);
  const { title, name, summary, target, unit } = usePresentation(item, day);
  return (
    <div
      className="max-w-[78%] [overflow-wrap:anywhere] sm:max-w-[65%]"
      data-study={item.id}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-primary dark:text-blue-300">
        <Waves className="size-4" aria-hidden />
        {t(
          item.action === "resume"
            ? "webTask:board_resume"
            : props.optional
              ? "webTask:board_practice"
              : "webTask:board_next"
        )}
      </p>
      <h2 className="mt-3 text-[22px] font-bold leading-tight tracking-tight sm:text-[28px]">
        <Link
          href={target}
          prefetch={false}
          onClick={() => remember?.(item.id)}
        >
          {name}
        </Link>
      </h2>
      <p className="mb-5 mt-2 text-[13px] sm:text-sm">
        {title} ·{" "}
        {item.total > 0 && item.value > 0
          ? item.value + " / " + item.total + " " + unit + " · "
          : ""}
        {summary}
      </p>
      <StudyAction {...props} primary />
    </div>
  );
}
