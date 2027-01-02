"use client";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { UpdatingList } from "@/features/shell/Loading";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ClassTask } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import {
  TaskWaterCard,
  taskGrid
} from "@/features/task/components/TaskWaterCard";
import Link from "next/link";
import { Plus } from "@/icons";
import { PageHeader, PageShell, Pager } from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { TeacherResult } from "./AssignmentReport";
import { firstEndDate } from "@/features/task/components/PlanDateRange";
import { MemberRows } from "./Members";
import { assignmentQuestionTypes } from "./assignment-question-types";
import {
  useRefresh,
  type Filters,
  ClassAccess,
  Search,
  ClassEmptyState,
  Load,
  Blank,
  Choice,
  Metrics,
  TaskKind,
  useTaskStatusLabel,
  TaskHistorySwitch,
  useFilters,
  loadOptions
} from "./classroom-ui";

export function TaskManager() {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? <AllTasks key={userId} userId={userId} /> : null;
}
function AllTasks({ userId }: { userId: string }) {
  const t = useWebText(webClass);
  const filters = useFilters(userId, "tasks");
  const { history, setHistory } = filters;
  return (
    <PageShell size="lg">
      <PageHeader
        eyebrow={t("webClass:workspace")}
        title={t("webClass:teaching_tasks")}
        actions={<AssignTaskLink remember={filters.remember} />}
      />
      <div className="mb-3">
        <TaskHistorySwitch
          history={history}
          onChange={(value) => {
            if (value === history) return;
            setHistory(value);
            filters.setPage(1);
          }}
        />
      </div>
      <TaskList userId={userId} filters={filters} history={history} />
    </PageShell>
  );
}

function AssignTaskLink({
  suffix = "",
  remember,
  size = "sm"
}: {
  suffix?: string;
  remember: () => void;
  size?: "default" | "sm";
}) {
  const t = useWebText(webClass);
  return (
    <Button asChild size={size}>
      <Link href={"/teacher/tasks/new" + suffix} onClick={remember}>
        <Plus className="size-4" aria-hidden />
        {t("webClass:assign")}
      </Link>
    </Button>
  );
}

const size = 12;
export function TaskList({
  userId,
  classId,
  classTaskCount,
  filters: f,
  history
}: {
  userId: string;
  classId?: string;
  classTaskCount?: number;
  filters: Filters;
  history?: boolean;
}) {
  const t = useWebText(webClass);
  const query = useQuery({
    queryKey: [
      "teacher-classes",
      userId,
      "tasks",
      classId,
      history,
      f.q,
      f.page
    ],
    queryFn: ({ signal }) =>
      api.teacherClasses.tasks(
        { class_id: classId, q: f.q, page: f.page, page_size: size, history },
        { signal }
      ),
    ...loadOptions,
    enabled: !f.waiting,
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === userId && previous.queryKey[3] === classId
        ? keepNonEmptyPage(data)
        : undefined,
    ...(!classId && { gcTime: 0 })
  });
  const { data } = query;
  const suffix = classId ? "?class_id=" + encodeURIComponent(classId) : "";
  const empty =
    !!classId &&
    !f.waiting &&
    (!f.q || classTaskCount === 0) &&
    query.isSuccess &&
    query.data.total === 0;
  const loadingEmpty =
    query.isPending && !f.waiting && !f.q && classTaskCount === 0;
  const assign = classId && (
    <AssignTaskLink
      suffix={suffix}
      remember={f.remember}
      size={empty ? "default" : "sm"}
    />
  );
  const { restore } = f;
  useEffect(() => {
    if (data && !query.isPlaceholderData) restore();
  }, [data, restore, query.isPlaceholderData]);
  return (
    <>
      {!empty && !loadingEmpty && (
        <Search
          filters={f}
          label={t("webClass:task_query")}
          actions={assign}
          compact={!classId}
        />
      )}
      {query.isError || !data || (f.waiting && !data.items.length) ? (
        <Load
          classScope
          query={query}
          waiting={f.waiting}
          compact={!!classId && !f.waiting}
        />
      ) : empty ? (
        <ClassEmptyState title={t("webClass:no_tasks")}>
          {assign}
        </ClassEmptyState>
      ) : (
        <UpdatingList busy={f.waiting || query.isPlaceholderData}>
          {!data.items.length ? (
            <Blank
              filters={f}
              label={t(
                history ? "webClass:no_history_tasks" : "webClass:no_tasks"
              )}
            />
          ) : (
            <ul className={taskGrid}>
              {data.items.map((task) => (
                <TeacherTaskCard
                  key={task.id}
                  task={task}
                  classId={classId}
                  action={{
                    href:
                      "/teacher/tasks/" + encodeURIComponent(task.id) + suffix,
                    onClick: f.remember
                  }}
                />
              ))}
            </ul>
          )}
          <Pager
            page={f.page}
            total={Math.ceil(data.total / size)}
            onChange={f.setPage}
          />
        </UpdatingList>
      )}
    </>
  );
}
function percent(value: number | null) {
  return value == null ? "—" : Math.round(value) + "%";
}
function TeacherTaskCard({
  task: a,
  classId,
  action
}: {
  task: ClassTask;
  classId?: string;
  action?: { href: string; onClick: () => void };
}) {
  const t = useWebText(webClass);
  const status = useTaskStatusLabel(a.status);
  const fixed = a.kind === "fixed";
  const daily = a.kind === "daily";
  const first = a.classes.find((c) => c.id === classId) ?? a.classes[0];
  const others = a.classes.filter((c) => c.id !== first?.id);
  const title = fixed ? t("webClass:fixed") : a.name;
  const rate = t("webClass:completion_rate");
  const formats = a.question_types?.length
    ? a.question_types
        .map((type) => t(assignmentQuestionTypes[type][0]))
        .join(t("webClass:format_separator"))
    : t(
        a.question_type === "mixed"
          ? "webClass:mixed"
          : a.question_type === "configured"
            ? "webClass:configured_formats"
            : "webClass:spelling"
      );
  const metadata = (
    <div className="space-y-2 break-words">
      <p>
        {fixed ? t("webClass:fixed_note") : <TaskKind kind={a.kind} />} ·{" "}
        {formats}
      </p>
      {others.length > 0 && <p>{others.map((c) => c.name).join(" · ")}</p>}
      <p>
        {t("webClass:sources")} {a.wordlist_count ?? "—"} ·{" "}
        {t("webClass:words")} {a.item_count}
      </p>
      {daily && (
        <p>
          {t("webClass:daily_count")} {a.daily_count}
        </p>
      )}
      {a.start_date && (
        <p>
          {t("webClass:starts")} {a.start_date}
        </p>
      )}
      {a.assignment_version === 2 && a.end_date && (
        <p>{t("webClass:due_time", { date: firstEndDate(a.end_date, 2) })}</p>
      )}
      {a.status === "expired" && <p>{t("webClass:expired_hint")}</p>}
      {fixed && first && (
        <Link
          className="inline-block min-h-8 py-1 font-semibold underline underline-offset-4"
          href={
            "/teacher/classes/" + encodeURIComponent(first.id) + "?tab=sources"
          }
        >
          {t("webClass:manage")}
        </Link>
      )}
    </div>
  );
  const stats: [string, string][] = [
    [t("webClass:average"), percent(a.average)],
    daily
      ? [t("webClass:today_mean"), percent(a.today)]
      : [t("webClass:median"), percent(a.median)],
    [t("webClass:class_accuracy"), percent(a.accuracy)]
  ];
  const card = (
    <TaskWaterCard
      as={action ? "li" : "article"}
      heading={action && classId ? "h3" : "h2"}
      title={action ? title : rate}
      tone={a.status === "expired" ? "inactive" : "classroom"}
      subtitle={
        <>
          <div className="flex flex-wrap gap-x-2">
            {first && <span>{first.name}</span>}
            {others.length > 0 && (
              <span>{t("webClass:other_classes", { n: others.length })}</span>
            )}
            {a.end_date && (
              <span>
                {t("webClass:ends")} {a.end_date}
              </span>
            )}
          </div>
          {a.blocked && <p>{t("webClass:blocked")}</p>}
        </>
      }
      action={
        action && {
          ...action,
          label: t("webClass:view_task"),
          accessibleLabel: t("webClass:view_named_task", { name: title })
        }
      }
      status={status}
      completed={a.status === "completed"}
      progress={{ value: a.completed, max: a.participating, label: rate }}
      summary={
        <span>
          {t("webClass:completion_summary", {
            completed: a.completed,
            total: a.participating
          })}
        </span>
      }
    >
      {action && (
        <>
          {metadata}
          <dl className="border-t border-white/20 pt-1">
            {stats.map(([label, value]) => (
              <div className="flex justify-between gap-2" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </TaskWaterCard>
  );
  if (action) return card;
  return (
    <section className="grid items-center gap-5 md:grid-cols-[2fr_3fr]">
      {card}
      <div className="space-y-4 text-sm">
        {metadata}
        <Metrics stats={stats} />
      </div>
    </section>
  );
}
type Props = { id: string; classId?: string };
export function TeacherTaskDetail(props: Props) {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? (
    <TaskDetail
      key={userId + props.id + props.classId}
      userId={userId}
      {...props}
    />
  ) : null;
}
export function taskBack(classId?: string) {
  return classId
    ? "/teacher/classes/" + encodeURIComponent(classId) + "?tab=tasks"
    : "/teacher/tasks";
}
function TaskDetail({ userId, id, classId }: Props & { userId: string }) {
  const t = useWebText(webClass);
  const refresh = useRefresh(userId);
  const [selected, set] = useState(classId);
  const q = useQuery({
    queryKey: ["teacher-classes", userId, "task", id, selected],
    queryFn: ({ signal }) => api.teacherClasses.task(id, selected, { signal }),
    ...loadOptions,
    gcTime: 0
  });
  const [denied, setDenied] = useState<unknown>();
  const data = denied || q.isError ? undefined : q.data;
  const a = data?.task;
  return (
    <PageShell size="lg">
      <PageHeader
        back={{
          label: t(classId ? "webClass:tasks" : "webClass:teaching_tasks"),
          href: taskBack(classId)
        }}
        eyebrow={t("webClass:view_task")}
        title={
          a?.kind === "fixed"
            ? t("webClass:fixed")
            : (a?.name ?? t("webClass:teaching_tasks"))
        }
        actions={
          a && (
            <Choice
              label={t("webClass:targets")}
              value={selected ?? "all"}
              choices={[
                ["all", t("webClass:all")],
                ...a.classes.map((c) => [c.id, c.name] as [string, string])
              ]}
              onChange={(v) => set(v === "all" ? undefined : v)}
            />
          )
        }
      />
      {!a || !data ? (
        <Load
          query={{
            error: denied ?? q.error,
            refetch: async () => {
              await q.refetch();
              setDenied(undefined);
            }
          }}
        />
      ) : (
        <div className="space-y-5">
          <TeacherTaskCard task={a} classId={selected} />
          {a.report && (
            <TeacherResult
              task={a}
              report={a.report}
              refresh={() => void refresh()}
            />
          )}
          <details className="rounded-2xl bg-muted/70 px-5 py-3">
            <summary className="cursor-pointer text-sm font-medium">
              {t("webClass:sources")} · {data.sources.length}
            </summary>
            <ul className="mt-3 space-y-2">
              {data.sources.map((w) => (
                <li key={w.id} className="break-words text-sm">
                  {w.name} · {t("webClass:words")} {w.item_count}{" "}
                  {!w.available && t("webClass:blocked")}
                </li>
              ))}
            </ul>
          </details>
          <h2 className="text-xl font-bold">{t("webClass:members")}</h2>
          <Metrics
            stats={[
              [t("webClass:completed"), a.completed],
              [t("webClass:ready"), a.started],
              [
                t("webClass:scheduled"),
                a.report?.unstarted ??
                  Math.max(0, a.participating - a.started - a.completed)
              ],
              [t("webClass:excluded"), a.excluded]
            ]}
          />
          {data.members.length ? (
            <ClassAccess value={setDenied}>
              <MemberRows
                key={selected}
                userId={userId}
                taskId={a.id}
                items={data.members}
                refresh={() => void q.refetch()}
              />
            </ClassAccess>
          ) : (
            <ListEmpty
              variant="compact"
              description={t("webClass:no_members")}
            />
          )}
        </div>
      )}
    </PageShell>
  );
}
