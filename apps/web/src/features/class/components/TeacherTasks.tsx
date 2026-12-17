"use client";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { UpdatingList } from "@/features/shell/Loading";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ClassTask } from "@tsz/types";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import Link from "next/link";
import { Pin, Plus } from "lucide-react";
import {
  PageHeader,
  PageShell,
  Pager,
  panelClass
} from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { MemberRows } from "./Members";
import { assignmentQuestionTypes } from "./assignment-question-types";
import {
  type Filters,
  ClassAccess,
  Search,
  ClassEmptyState,
  Load,
  Blank,
  Choice,
  Metrics,
  TaskKind,
  TaskStatus,
  TaskHistorySwitch,
  useFilters,
  hint,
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
            <ul className={classId ? "space-y-4" : "space-y-3"}>
              {data.items.map((task) => (
                <li key={task.id}>
                  <TaskCard
                    task={task}
                    classId={classId}
                    link={
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={"/teacher/tasks/" + task.id + suffix}
                          aria-label={
                            classId
                              ? undefined
                              : t("webClass:view_named_task", {
                                  name:
                                    task.kind === "fixed"
                                      ? t("webClass:fixed")
                                      : task.name
                                })
                          }
                          onClick={f.remember}
                        >
                          {t("webClass:view_task")}
                        </Link>
                      </Button>
                    }
                  />
                </li>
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
function TaskCard({
  task: a,
  classId,
  link
}: {
  task: ClassTask;
  classId?: string;
  link?: ReactNode;
}) {
  const t = useWebText(webClass);
  const fixed = a.kind === "fixed";
  const daily = a.kind === "daily";
  const first = a.classes.find((c) => c.id === classId) ?? a.classes[0];
  const others = a.classes.filter((c) => c.id !== first?.id);
  const title = fixed ? t("webClass:fixed") : a.name;
  if (!classId && link) {
    return (
      <section className={cn(panelClass, "space-y-2 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 break-words text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <TaskStatus status={a.status} blocked={a.blocked} />
        </div>
        {(first || a.end_date) && (
          <p className="flex flex-wrap gap-x-3 text-sm leading-6 text-foreground-muted">
            {first && (
              <span className="min-w-0 break-words">
                {first.name}
                {others.length > 0 &&
                  ` · ${t("webClass:other_classes", { n: others.length })}`}
              </span>
            )}
            {a.end_date && (
              <span>
                {t("webClass:ends")} {a.end_date}
              </span>
            )}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-sm font-semibold tabular-nums">
            {t("webClass:completion_summary", {
              completed: a.completed,
              total: a.participating
            })}
          </p>
          {link}
        </div>
      </section>
    );
  }
  return (
    <section
      className={cn(panelClass, "space-y-5", fixed && "border-primary/25")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground-muted">
            {fixed ? (
              <>
                <Pin aria-hidden className="size-4 text-primary" />
                {t("webClass:fixed_note")}
              </>
            ) : (
              <TaskKind kind={a.kind} />
            )}{" "}
            ·{" "}
            {a.question_types?.length
              ? a.question_types
                  .map((type) => t(assignmentQuestionTypes[type][0]))
                  .join(t("webClass:format_separator"))
              : t(
                  a.question_type === "mixed"
                    ? "webClass:mixed"
                    : a.question_type === "configured"
                      ? "webClass:configured_formats"
                      : "webClass:spelling"
                )}
          </p>
          {link && (
            <h3 className="mt-2 break-words text-xl font-semibold tracking-tight">
              {title}
            </h3>
          )}
        </div>
        <TaskStatus status={a.status} blocked={a.blocked} />
      </div>
      <div className={cn(hint, "flex flex-wrap gap-x-4 gap-y-2")}>
        {first && <span className="min-w-0 break-words">{first.name}</span>}
        {others.length > 0 && (
          <details className="min-w-0">
            <summary className="cursor-pointer text-primary">
              {t("webClass:other_classes", { n: others.length })}
            </summary>
            <p className="break-words">
              {others.map((c) => c.name).join(" · ")}
            </p>
          </details>
        )}
        <span>
          {t("webClass:sources")} {a.wordlist_count ?? "—"}
        </span>
        <span>
          {t("webClass:words")} {a.item_count}
        </span>
        {daily && (
          <span>
            {t("webClass:daily_count")} {a.daily_count}
          </span>
        )}
        {a.start_date && (
          <span>
            {t("webClass:starts")} {a.start_date}
          </span>
        )}
        {a.end_date && (
          <span>
            {t("webClass:ends")} {a.end_date}
          </span>
        )}
      </div>
      <Metrics
        stats={[
          [t("webClass:average"), percent(a.average)],
          daily
            ? [t("webClass:today_mean"), percent(a.today)]
            : [t("webClass:median"), percent(a.median)],
          [t("webClass:class_accuracy"), percent(a.accuracy)]
        ]}
      />
      {(link || fixed) && (
        <div className="flex flex-wrap justify-end gap-2">
          {fixed && first && (
            <Button variant="ghost" size="sm" asChild>
              <Link href={"/teacher/classes/" + first.id + "?tab=sources"}>
                {t("webClass:manage")}
              </Link>
            </Button>
          )}
          {link}
        </div>
      )}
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
          <TaskCard task={a} classId={selected} />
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
