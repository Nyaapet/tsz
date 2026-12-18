"use client";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { UpdatingList } from "@/features/shell/Loading";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { Button } from "@tsz/ui/components";
import type { StudentClassTask } from "@tsz/types";
import {
  TaskWaterCard,
  taskGrid
} from "@/features/task/components/TaskWaterCard";
import { Pager, panelClass } from "@/features/shell/Page";
import { LearningProgressBar } from "@/features/task/components/LearningProgressBar";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { studentClassPath } from "../student-membership";
import {
  Blank,
  Load,
  Search,
  TaskKind,
  TaskStatus,
  useTaskStatusLabel,
  ratio,
  hint,
  loadOptions
} from "./classroom-ui";
import {
  studentKey,
  useStudentFilters,
  useRestore,
  type StudentContext
} from "./student-view";

const size = 8;
export function ClassTasks(ctx: StudentContext) {
  const t = useWebText(webClass);
  const f = useStudentFilters(ctx, "tasks");
  const query = useQuery({
    queryKey: studentKey(ctx, "tasks", f.q, f.page),
    queryFn: ({ signal }) =>
      api.teacherClasses.studentTasks(
        ctx.room.id,
        { q: f.q, page: f.page, page_size: size },
        { signal }
      ),
    ...loadOptions,
    placeholderData: (data, prev) =>
      studentKey(ctx).every((key, index) => prev?.queryKey[index] === key)
        ? keepNonEmptyPage(data)
        : undefined,
    gcTime: 0,
    enabled: !f.waiting
  });
  useRestore(
    !query.isPlaceholderData && !f.waiting && query.isSuccess,
    f.restore
  );
  return (
    <>
      <Search filters={f} label={t("webClass:task_query")} />
      {!query.isSuccess || (f.waiting && !query.data.items.length) ? (
        <Load classScope waiting={f.waiting} query={query} />
      ) : (
        <UpdatingList busy={f.waiting || query.isPlaceholderData}>
          {query.data.items.length === 0 ? (
            <Blank filters={f} label={t("webClass:no_tasks")} />
          ) : (
            <ul className={taskGrid}>
              {query.data.items.map((item) => (
                <Task
                  key={item.id}
                  item={item}
                  classId={ctx.room.id}
                  remember={f.remember}
                />
              ))}
            </ul>
          )}
          <Pager
            page={f.page}
            total={Math.ceil(query.data.total / size)}
            onChange={f.setPage}
          />
        </UpdatingList>
      )}
    </>
  );
}
export function ClassTaskSummary(ctx: StudentContext & { taskId: string }) {
  const query = useQuery({
    queryKey: studentKey(ctx, "task", ctx.taskId),
    queryFn: ({ signal }) =>
      api.teacherClasses.studentTask(ctx.room.id, ctx.taskId, { signal }),
    ...loadOptions,
    gcTime: 0
  });
  return query.isSuccess ? (
    <Task item={query.data} classId={ctx.room.id} />
  ) : (
    <Load query={query} classScope />
  );
}

function Task({
  item,
  classId,
  remember
}: {
  item: StudentClassTask;
  classId: string;
  remember?: () => void;
}) {
  const t = useWebText(webClass);
  const locale = useWebLocale();
  const w = item.work;
  const daily = item.kind === "daily";
  const fixed = item.kind === "fixed";
  const name = fixed ? t("webClass:fixed") : item.name;
  const detail =
    studentClassPath(classId) +
    "?tab=tasks&task=" +
    encodeURIComponent(item.id);
  const canPlay = w?.status === "ready" && w.progress.total > 0;
  const useToday =
    daily &&
    w &&
    w.today_total > 0 &&
    !["completed", "expired", "scheduled"].includes(w.status);
  const value = w && (useToday ? w.today_answered : w.progress.covered);
  const max = w && (useToday ? w.today_total : w.progress.total);
  const label = t(useToday ? "webClass:today" : "webClass:total_progress");
  const status = useTaskStatusLabel(w?.status ?? "", true);
  const kind = fixed ? t("webClass:fixed_note") : <TaskKind kind={item.kind} />;
  const practice =
    w && canPlay
      ? {
          href:
            "/student/class-tasks/" +
            encodeURIComponent(w.id) +
            "?class_id=" +
            encodeURIComponent(classId),
          label: t(w.progress.answered ? "webClass:resume" : "webClass:start"),
          onClick: remember
        }
      : undefined;
  const overall =
    w && useToday ? (
      <p>
        {t("webClass:total_progress")}{" "}
        {ratio(w.progress.covered, w.progress.total)} · {w.progress.covered} /{" "}
        {w.progress.total}
      </p>
    ) : null;

  if (remember) {
    return (
      <TaskWaterCard
        heading="h2"
        title={name}
        tone={
          !w ? "unassigned" : w.status === "expired" ? "inactive" : "classroom"
        }
        subtitle={
          <>
            {kind}
            {item.end_date && (
              <>
                {" "}
                · {t("webClass:ends")} {item.end_date}
              </>
            )}
            {w?.blocked && <p>{t("webClass:blocked")}</p>}
          </>
        }
        action={{
          href: detail,
          label: t(w ? "webClass:view_task" : "webClass:intro"),
          accessibleLabel: name,
          onClick: remember
        }}
        practice={practice}
        completed={w?.status === "completed" || w?.status === "today_completed"}
        status={w ? status : t("webClass:intro")}
        progress={
          value !== null && max !== null && max > 0
            ? { value, max, label }
            : null
        }
        summary={
          !w ? (
            <span>{t("webClass:unassigned")}</span>
          ) : (
            <span>
              {label}{" "}
              {max ? (
                <>
                  {value} / {max}
                </>
              ) : (
                "—"
              )}
            </span>
          )
        }
      >
        {w?.status === "expired" ? t("webClass:expired_hint") : overall}
      </TaskWaterCard>
    );
  }
  return (
    <article
      className={`${panelClass} relative flex h-full flex-col gap-4 focus-within:border-primary/50`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium text-foreground-muted">{kind}</span>
        {w ? (
          <TaskStatus status={w.status} blocked={w.blocked} student />
        ) : (
          <span className="rounded-full bg-muted px-3 py-1 text-foreground-muted">
            {t("webClass:unassigned")}
          </span>
        )}
      </div>
      <h2 className="break-words text-xl font-semibold tracking-tight">
        {name}
      </h2>
      {w && value !== null && max !== null && (
        <div className="space-y-2 tabular-nums">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className={hint}>
              {label}
              {max > 0 && (
                <>
                  {" "}
                  · {value} / {max}
                </>
              )}
            </span>
            <strong className="text-2xl tracking-tight">
              {ratio(value, max)}
            </strong>
          </div>
          {max > 0 && (
            <LearningProgressBar value={value} max={max} label={label} />
          )}
          {overall && <div className={hint}>{overall}</div>}
        </div>
      )}
      <div className="space-y-2 border-t border-border/60 pt-4">
        <p className={hint}>
          {t("webClass:published_at")}{" "}
          {new Date(item.created_at).toLocaleString(locale)}
        </p>
        {item.start_date && (
          <p className={hint}>
            {t("webClass:starts")} {item.start_date}
          </p>
        )}
        {w && item.daily_count !== null && (
          <p className={hint}>
            {t("webClass:daily_count")} {item.daily_count}
          </p>
        )}
        {w && w.wordlists.length > 0 && (
          <>
            <h3 className="pt-2 font-medium">{t("webClass:sources")}</h3>
            <ul className="space-y-1">
              {w.wordlists.map((s, i) => (
                <li
                  key={i}
                  className="line-clamp-2 break-words text-sm"
                  title={s}
                >
                  {s}
                </li>
              ))}
            </ul>
          </>
        )}
        {w && w.revision > 1 && (w.added > 0 || w.removed > 0) && (
          <p className={hint}>
            {t("webClass:updated", { added: w.added, removed: w.removed })}
          </p>
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        {item.end_date ? (
          <span className={hint + " inline-flex items-center gap-1.5"}>
            <CalendarDays aria-hidden className="size-4" />
            {t("webClass:ends")} {item.end_date}
          </span>
        ) : (
          <span />
        )}
        {practice && (
          <Button asChild size="sm" className="relative">
            <Link prefetch={false} href={practice.href}>
              {practice.label}
            </Link>
          </Button>
        )}
      </div>
    </article>
  );
}
