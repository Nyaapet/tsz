"use client";

import Link from "next/link";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { StudyOverview, StudyTaskQuery } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { api } from "@/lib/request";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { webTask } from "@/i18n/messages/task";
import { webShell } from "@/i18n/messages/shell";
import { webStudentHomeDashboard } from "@/i18n/messages/student-home/dashboard";
import { Plus, ArrowRight, CalendarCheck, Flame } from "@/icons";
import {
  PageHeader,
  PageShell,
  Pager,
  Segmented,
  PageNotice
} from "@/features/shell/Page";
import { ListSkeleton } from "@/features/shell/Loading";
import { LearningRewardSummary } from "@/features/coins/LearningRewardSummary";
import {
  type Remember,
  TaskRow,
  Water,
  Featured,
  StudyAction
} from "./StudyTaskCard";
import { taskGrid } from "./TaskWaterCard";

import { missingPlans } from "./plan-api";
import { learningError } from "./useTaskAction";
import styles from "./study-board.module.css";

function useOverview(userId: string) {
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["study", userId, "overview"],
    queryFn: async ({ signal }) => {
      try {
        return await api.learningPlans.overview({ signal });
      } catch (e) {
        if (missingPlans(e)) return null;
        throw e;
      }
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    retry: false
  });
  const next = q.data?.next_day_at,
    server = q.data?.server_time;
  useEffect(() => {
    if (!next || !server) return;
    const remaining =
      Date.parse(next) - Date.parse(server) - (Date.now() - q.dataUpdatedAt);
    const timer = setTimeout(
      () => {
        for (const key of ["study", "check-ins", "learning-rewards"])
          void client.invalidateQueries({ queryKey: [key, userId] });
      },
      Math.max(1000, remaining)
    );
    return () => clearTimeout(timer);
  }, [next, server, client, userId, q.dataUpdatedAt]);
  return q;
}
function Today({
  home,
  data,
  userId,
  remember
}: {
  home: boolean;
  data: StudyOverview;
  userId: string;
  remember?: Remember;
}) {
  const t = useWebText(webTask);
  const { total, completed } = data.today;
  const percent = total
    ? Math.min(
        completed === total ? 100 : 99,
        Math.round((completed / total) * 100)
      )
    : 0;
  const streak = useQuery({
    queryKey: ["check-ins", userId, "month", "current"],
    refetchOnMount: "always",
    queryFn: ({ signal }) => api.checkIns.month(undefined, { signal }),
    retry: false
  });
  const item = data.featured;
  return (
    <section className="grid gap-3 md:grid-cols-[2.15fr_1fr] md:gap-5">
      <div className={styles.hero}>
        {item ? (
          <Featured
            optional={completed === total}
            home={home}
            key={item.id}
            item={item}
            userId={userId}
            remember={remember}
            day={data.business_day}
          />
        ) : (
          <>
            <h2 className="mb-5 text-2xl font-bold">
              {t(
                !total
                  ? "webTask:board_free"
                  : completed === total
                    ? "webTask:board_done"
                    : "webTask:board_idle"
              )}
            </h2>
            <Button asChild>
              <Link
                href={
                  completed && completed === total
                    ? "/student/check-ins"
                    : "/student/tasks/new"
                }
              >
                {completed && completed === total
                  ? t("webTask:view_records")
                  : t("webTask:create_task")}
              </Link>
            </Button>
          </>
        )}
      </div>
      <aside className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-surface p-4 md:flex-col md:items-stretch md:p-5 md:[&>:nth-child(2)]:flex-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="hidden font-bold md:block">
            {t("webTask:board_today")}
          </h2>
          {streak.data && (
            <Link
              className="flex items-center gap-1 text-xs text-foreground-muted"
              href="/student/check-ins"
              title={t("webTask:board_streak")}
            >
              <Flame className="size-4 text-orange-500" aria-hidden />
              <span className="md:sr-only">{t("webTask:board_streak")}</span>
              {streak.data.streak} {t("webTask:board_day")}
            </Link>
          )}
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <div
            className="grid size-8 place-items-center rounded-full md:size-20"
            style={{
              background:
                "conic-gradient(var(--color-primary) " +
                percent +
                "%, var(--color-muted) 0)"
            }}
          >
            <span className="grid size-6 place-items-center rounded-full bg-surface text-[0px] font-bold md:size-16 md:text-lg">
              {total ? percent + "%" : "—"}
            </span>
          </div>
          <div>
            <strong className="tabular-nums md:text-2xl">
              {total ? completed + " / " + total : "—"}
            </strong>
            <p className="text-xs text-foreground-muted md:text-sm">
              {t(
                !total
                  ? "webTask:board_free"
                  : total === completed
                    ? "webTask:board_done"
                    : "webTask:board_completed_tasks"
              )}
            </p>
          </div>
        </div>
        <LearningRewardSummary userId={userId} taskList board />
      </aside>
    </section>
  );
}
type Position = {
  source: NonNullable<StudyTaskQuery["source"]>;
  view: NonNullable<StudyTaskQuery["view"]>;
  page: number;
  scroll?: number;
  focus?: string;
  collection?: boolean;
};
const listClass =
  "rounded-3xl divide-y divide-border border border-border bg-surface px-3 sm:px-6";
function BoardContent({
  userId,
  data,
  home
}: {
  userId: string;
  data: StudyOverview | undefined;
  home: boolean;
}) {
  const t = useWebText(webTask),
    shell = useWebText(webShell),
    dashboard = useWebText(webStudentHomeDashboard);
  const client = useQueryClient();
  const [key] = useState(() => ["study-position", userId]);
  const [pos, setPos] = useState<Position>(
    () =>
      (!home && client.getQueryData<Position>(key)) || {
        source: "all",
        view: "current",
        page: 1
      }
  );
  const restore = useRef(pos.scroll);
  const { source, view, page } = pos;
  const remember = (id: string, collection = false) => {
    if (home) return;
    client.setQueryDefaults(key, { gcTime: Infinity });
    client.setQueryData(key, {
      source,
      view,
      page,
      scroll: window.scrollY,
      focus: id,
      collection
    });
  };
  const list = useQuery({
    enabled: !home,
    // The request has no date parameter. useOverview invalidates the whole
    // study scope at the server's day boundary, including this first page.
    queryKey: ["study", userId, "list", source, view, page],
    // 末页缩减时切回上一页，不能复用任务完成前的总数。
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    queryFn: ({ signal }) =>
      api.learningPlans.studyTasks(
        { source, view, page, page_size: 12 },
        { signal }
      )
  });
  useEffect(() => {
    if (
      !data ||
      restore.current === undefined ||
      !list.isSuccess ||
      list.isFetching
    )
      return;
    const frame = requestAnimationFrame(() => {
      const target = Array.from(
        document.querySelectorAll<HTMLElement>(
          pos.collection ? "#study-list [data-study]" : "[data-study]"
        )
      ).find((el) => el.dataset.study === pos.focus && el.offsetWidth > 0);
      target
        ?.querySelector<HTMLElement>("a,button")
        ?.focus({ preventScroll: true });
      window.scrollTo(0, restore.current ?? 0);
      restore.current = undefined;
      client.removeQueries({ queryKey: key, exact: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [
    data,
    list.isSuccess,
    list.isFetching,
    client,
    key,
    pos.focus,
    pos.collection
  ]);
  if (!home && list.isSuccess && !list.isFetching) {
    const lastPage = Math.max(1, list.data.pagination.total_pages);
    if (page > lastPage) setPos({ ...pos, page: lastPage });
  }
  if (!data)
    return <ListSkeleton rows={2}>{t("webTask:loading_tasks")}</ListSkeleton>;
  const common = { home, day: data.business_day, userId, remember };
  const update = (next: Partial<Position>) => {
    restore.current = undefined;
    setPos({ source, view, page: 1, ...next });
  };
  return (
    <PageShell size="lg">
      <PageHeader
        title={
          home
            ? dashboard("webStudentHomeDashboard:learning_home")
            : t("webTask:my_tasks")
        }
        actions={
          <>
            <Button
              size="sm"
              className="max-sm:size-11 max-sm:p-0"
              variant="outline"
              asChild
            >
              <Link href="/student/check-ins">
                <CalendarCheck className="size-4" aria-hidden />
                <span className="max-sm:sr-only">
                  {shell("webShell:check_ins")}
                </span>
              </Link>
            </Button>
            <Button size="sm" className="max-sm:min-h-11" asChild>
              <Link href="/student/tasks/new">
                <Plus aria-hidden className="size-4" />
                {t("webTask:create_task")}
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-6 sm:space-y-8">
        <Today {...common} data={data} />
        {data.upcoming.length > 0 && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {t(
                  data.today.completed === data.today.total
                    ? "webTask:board_optional"
                    : "webTask:board_others"
                )}{" "}
                <span className="text-sm font-medium text-foreground-muted">
                  {data.upcoming_total}
                </span>
              </h2>
              {!home && data.upcoming_total > data.upcoming.length && (
                <Button
                  variant="link"
                  onClick={() => {
                    update({ view: "pending", source: "all" });
                    document.getElementById("study-list")?.scrollIntoView();
                  }}
                >
                  {t("webTask:board_more")}
                </Button>
              )}
            </div>
            <ul className={listClass}>
              {data.upcoming.map((item) => (
                <TaskRow key={item.id} {...common} item={item} />
              ))}
            </ul>
          </section>
        )}
        {home ? (
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="outline">
              <Link href="/student/practice">
                {dashboard("webStudentHomeDashboard:view_all_tasks")}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button variant="link" asChild>
              <Link href="/wordlists">
                {dashboard("webStudentHomeDashboard:browse_word_list_library")}
              </Link>
            </Button>
          </div>
        ) : (
          <section id="study-list" className="scroll-mt-24 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">
                {t(
                  view === "history"
                    ? "webTask:board_history"
                    : view === "pending"
                      ? "webTask:board_pending"
                      : "webTask:board_collection"
                )}{" "}
                <span className="text-sm font-medium text-foreground-muted">
                  {list.data?.pagination.total}
                </span>
              </h2>
              <Segmented
                label={t("webTask:board_scope")}
                value={source}
                options={[
                  { value: "all", label: t("webTask:board_all") },
                  { value: "class", label: t("webTask:board_class") },
                  { value: "personal", label: t("webTask:board_personal") }
                ]}
                onChange={(source) => update({ source })}
              />
            </div>
            {list.isError ? (
              <Retry error={list.error} retry={list.refetch} />
            ) : !list.data ? (
              <ListSkeleton rows={2}>{t("webTask:loading_tasks")}</ListSkeleton>
            ) : (
              <>
                {!list.data.items.length ? (
                  <p className="py-8 text-center text-foreground-muted">
                    {t("webTask:board_empty")}
                  </p>
                ) : (
                  <>
                    <ul className={taskGrid + " max-sm:hidden"}>
                      {list.data.items.map((item) => (
                        <Water
                          key={item.source + item.id}
                          item={item}
                          {...common}
                          remember={(id) => remember(id, true)}
                        />
                      ))}
                    </ul>
                    <ul className={listClass + " sm:hidden"}>
                      {list.data.items.map((item) => (
                        <TaskRow
                          key={item.source + item.id}
                          item={item}
                          compact
                          {...common}
                          remember={(id) => remember(id, true)}
                        />
                      ))}
                    </ul>
                  </>
                )}
                <Pager
                  page={page}
                  total={list.data.pagination.total_pages}
                  onChange={(page) => update({ page })}
                />
              </>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              {(["current", "pending", "history"] as const)
                .filter((v) => v !== view)
                .map((v) => (
                  <Button
                    key={v}
                    variant="link"
                    onClick={() => update({ view: v })}
                  >
                    {t(
                      v === "current"
                        ? "webTask:board_current"
                        : v === "history"
                          ? "webTask:board_history"
                          : "webTask:board_pending"
                    )}
                  </Button>
                ))}
            </div>
          </section>
        )}
      </div>
    </PageShell>
  );
}
function Retry({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useWebText(webTask);
  return (
    <PageNotice tone="error">
      {t(learningError(error))}
      <Button variant="link" onClick={retry}>
        {t("webTask:retry")}
      </Button>
    </PageNotice>
  );
}
export function StudyBoard({
  userId,
  home = false,
  fallback
}: {
  userId: string;
  home?: boolean;
  fallback: ReactNode;
}) {
  const q = useOverview(userId);
  const client = useQueryClient();
  useEffect(() => {
    // Without an overview there is no reliable day boundary for a list
    // that finished first. Discard it before a later retry or focus refresh.
    if (!home && q.isError)
      client.removeQueries({
        queryKey: ["study", userId, "list"],
        type: "inactive"
      });
  }, [client, home, q.isError, userId]);
  if (q.data === null) return fallback;
  const body = q.isError ? (
    <Retry error={q.error} retry={q.refetch} />
  ) : (
    <BoardContent userId={userId} data={q.data} home={home} />
  );
  return home ? <main>{body}</main> : body;
}
export function NextStudyTask({
  userId,
  exclude,
  showBack = true
}: {
  userId: string;
  exclude: string;
  showBack?: boolean;
}) {
  const q = useOverview(userId),
    t = useWebText(webTask);
  const classText = useWebText(webClass);
  if (!q.data || q.isFetching || q.isError) return null;
  const item = [q.data.featured, ...q.data.upcoming].find(
    (item) => item && item.id !== exclude
  );
  const { completed, total } = q.data.today;
  return (
    <section className="mb-5 space-y-3 rounded-3xl border border-border bg-surface p-5">
      <p className="text-sm text-foreground-muted">
        {t("webTask:board_today")} ·{" "}
        {total ? completed + " / " + total : t("webTask:board_free")}
      </p>
      {item ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="break-words font-bold">
            {t(
              total === completed
                ? "webTask:board_optional"
                : "webTask:board_next"
            )}{" "}
            ·{" "}
            {item.source === "class" && item.kind === "fixed"
              ? [...item.class_names, classText("webClass:fixed")].join(" · ")
              : item.name}
          </h2>
          <StudyAction
            key={item.id}
            item={item}
            userId={userId}
            day={q.data.business_day}
            primary
            next
          />
        </div>
      ) : total && completed === total ? (
        <p>{t("webTask:board_done")}</p>
      ) : null}
      {showBack && (
        <Button variant="outline" asChild>
          <Link href="/student/practice">{t("webTask:board_back")}</Link>
        </Button>
      )}
    </section>
  );
}
