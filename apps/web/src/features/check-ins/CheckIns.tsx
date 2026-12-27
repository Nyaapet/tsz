"use client";

import {
  useEffect,
  useState,
  useRef,
  type CSSProperties,
  type ReactNode
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock3, Info, Moon } from "@/icons";
import { MonthGrid } from "./MonthGrid";
import { Today, TaskLink, progress } from "./Today";
import styles from "./check-ins.module.css";
import { Button as UIAction, Theme } from "@nyaapet/ui";
import { useTheme } from "@/features/theme/useTheme";
import "@nyaapet/ui/styles.css";
import type { CheckInDay } from "@tsz/types";
import { PageHeader, PageNotice, PageShell } from "@/features/shell/Page";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webCheckIns } from "@/i18n/messages/check-ins";
import { webShell } from "@/i18n/messages/shell";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";

const checkInUiStyle = {
  "--ny-fill": "rgb(var(--ch-primary))",
  "--ny-ink": "rgb(var(--ch-primary))",
  "--ny-text": "rgb(var(--ch-foreground))",
  "--ny-muted": "rgb(var(--ch-foreground-muted))",
  "--ny-surface": "rgb(var(--ch-surface))",
  "--ny-border": "rgb(var(--ch-border))"
} as CSSProperties;

function ThemedAction({
  children,
  onClick,
  className,
  variant = "default"
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
  variant?: "default" | "ghost" | "primary";
}) {
  const { resolved } = useTheme();
  return (
    <Theme mode={resolved} style={checkInUiStyle}>
      <UIAction variant={variant} onClick={onClick} className={className}>
        {children}
      </UIAction>
    </Theme>
  );
}

function RetryNotice({ retry }: { retry: () => void }) {
  const t = useWebText(webCheckIns);
  const { resolved } = useTheme();
  return (
    <Theme mode={resolved} style={checkInUiStyle}>
      <PageNotice tone="error">
        {t("webCheckIns:failed")}{" "}
        <UIAction variant="default" onClick={retry}>
          {t("webCheckIns:retry")}
        </UIAction>
      </PageNotice>
    </Theme>
  );
}

function Detail({
  summary,
  today,
  userId,
  close
}: {
  summary: CheckInDay;
  today: boolean;
  userId: string;
  close: () => void;
}) {
  const t = useWebText(webCheckIns);
  const locale = useWebLocale();
  const { date } = summary;
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: ["check-ins", userId, "day", date],
    queryFn: async ({ signal }) => {
      const result = await api.checkIns.day(date, { signal });
      const { day } = result;
      if (
        !signal.aborted &&
        (day.answered !== summary.answered ||
          day.total !== summary.total ||
          day.status !== summary.status)
      ) {
        // A class assignment can change while this calendar is open.
        void client.invalidateQueries({
          queryKey: ["check-ins", userId, "month"]
        });
      }
      return result;
    },
    refetchOnWindowFocus: "always",
    refetchOnMount: "always"
  });
  const data = detail.data;
  const active = today && data?.day.status === "in_progress";
  const tone =
    data?.day.status === "completed"
      ? "text-success"
      : data?.day.status === "incomplete"
        ? "text-check-in-missed"
        : "text-primary";
  return (
    <LibraryDialog
      sheet
      title={new Date(date + "T12:00:00Z").toLocaleDateString(locale, {
        month: "long",
        day: "numeric",
        year: "numeric",
        weekday: "short",
        timeZone: "UTC"
      })}
      onClose={close}
    >
      {detail.isError ? (
        <RetryNotice retry={() => void detail.refetch()} />
      ) : !data ? (
        <p role="status">{t("webCheckIns:loading")}</p>
      ) : data.day.status === "rest" ? (
        <div className="flex gap-3 rounded-2xl bg-muted p-4">
          <Moon aria-hidden className="size-5 shrink-0 text-foreground-muted" />
          <div>
            <strong>
              {t("webCheckIns:rest")} · {progress(data.day)}%
            </strong>
            <p className="mt-1 text-sm text-foreground-muted">
              {t("webCheckIns:rest_rule")}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-muted/65 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <strong>
                {active
                  ? t("webCheckIns:remaining", {
                      count: data.day.total - data.day.answered
                    })
                  : t(`webCheckIns:${data.day.status}`)}
              </strong>
              <strong className={`text-2xl tabular-nums ${tone}`}>
                {progress(data.day)}%
              </strong>
            </div>
            <div
              aria-hidden
              className="my-3 h-1.5 overflow-hidden rounded-full bg-border"
            >
              <div
                className={`h-full rounded-full bg-current ${tone}`}
                style={{ width: progress(data.day) + "%" }}
              />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-foreground-muted">
                {t("webCheckIns:questions")}
              </span>
              <span className="font-semibold tabular-nums">
                {data.day.answered} / {data.day.total}
              </span>
            </div>
          </div>
          {[false, true].map((done) => {
            const tasks = data.tasks.filter((task) =>
              done ? task.answered >= task.total : task.answered < task.total
            );
            if (!tasks.length) return null;
            return (
              <section className="mt-5" key={String(done)}>
                <h3 className="text-sm font-semibold text-foreground-muted">
                  {done
                    ? t("webCheckIns:completed")
                    : today
                      ? t("webCheckIns:pending")
                      : t("webCheckIns:incomplete")}
                </h3>
                <ul className="divide-y divide-border">
                  {tasks.map((task, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">
                          {task.name}
                        </p>
                        <span className="text-xs text-foreground-muted">
                          {t(`webCheckIns:${task.source}`)}
                        </span>
                      </div>
                      <span
                        className={`flex shrink-0 items-center gap-1 text-sm font-medium tabular-nums ${done ? "text-success" : ""}`}
                      >
                        {done && <Check className="size-4" aria-hidden />}
                        {task.answered} / {task.total}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {active && <TaskLink full />}
        </>
      )}
    </LibraryDialog>
  );
}

function Rules({ close }: { close: () => void }) {
  const t = useWebText(webCheckIns);
  return (
    <LibraryDialog sheet title={t("webCheckIns:rules")} onClose={close}>
      {[
        {
          Icon: Check,
          title: t("webCheckIns:earn_title"),
          text: t("webCheckIns:earn")
        },
        {
          Icon: Clock3,
          title: t("webCheckIns:time_title"),
          text: [t("webCheckIns:day_rule"), t("webCheckIns:changes")].join(" ")
        },
        {
          Icon: Moon,
          title: t("webCheckIns:streak_title"),
          text: t("webCheckIns:streak_rule")
        }
      ].map(({ Icon, title, text }) => (
        <section key={title} className="mt-5 flex gap-3">
          <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 text-sm leading-6 text-foreground-muted">
              {text}
            </p>
          </div>
        </section>
      ))}
    </LibraryDialog>
  );
}

export function CheckIns() {
  const user = useUserStore((state) => state.user);
  const t = useWebText(webCheckIns);
  if (!user) return null;
  if (!user.roles.includes("student")) {
    return (
      <PageShell>
        <PageNotice tone="error">
          {t("webCheckIns:student_required")}
        </PageNotice>
      </PageShell>
    );
  }
  return <Calendar key={user.id} userId={user.id} />;
}

function Calendar({ userId }: { userId: string }) {
  const t = useWebText(webCheckIns);
  const shell = useWebText(webShell);
  const client = useQueryClient();
  const [month, setMonth] = useState<string>();
  const [date, setDate] = useState<string>();
  const [rules, setRules] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const pendingFocus = useRef<string | null>(null);
  // Keep the business day subscribed while browsing history. Neither the
  // current streak nor the next rollover belongs to the selected month.
  const current = useMonth(userId);
  const history = useMonth(userId, month ?? null);
  const query = month ? history : current;
  const data = query.data;
  const live = current.data;
  const today = live?.days.find((day) => day.date === live.business_day);
  const nextDay = live?.next_day_at;
  useEffect(() => {
    if (!nextDay) return;
    let cancelled = false;
    let retryMs = 1000;
    async function refresh() {
      await client.invalidateQueries({ queryKey: ["check-ins", userId] });
      // The device clock can cross 04:00 before the server. A new
      // next_day_at cancels this retry, even when the request was slow.
      if (cancelled) return;
      timer = window.setTimeout(refresh, retryMs);
      retryMs = Math.min(60_000, retryMs * 2);
    }
    let timer = window.setTimeout(
      refresh,
      Math.max(0, Date.parse(nextDay) - Date.now()) + 50
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [client, nextDay, userId]);

  useEffect(() => {
    if (!pendingFocus.current || !data) return;
    const focus =
      panel.current?.querySelector<HTMLButtonElement>(
        `[data-date="${pendingFocus.current}"]`
      ) ?? panel.current?.querySelector<HTMLButtonElement>('[tabindex="0"]');
    focus?.focus();
    pendingFocus.current = null;
  }, [data]);
  function change(month?: string, focus?: string) {
    setDate(undefined);
    pendingFocus.current = focus ?? "last";
    setMonth(month);
    if (!month) void current.refetch();
  }
  const selected =
    date === today?.date ? today : data?.days.find((day) => day.date === date);
  const loading = (
    <div
      role="status"
      className="glass min-h-72 rounded-3xl p-6 text-sm text-foreground-muted motion-safe:animate-pulse"
    >
      {t("webCheckIns:loading")}
    </div>
  );
  return (
    <PageShell size="lg">
      <div className={styles.page}>
        <PageHeader
          title={shell("webShell:check_ins")}
          back={{
            href: "/student/practice",
            label: shell("webShell:my_tasks")
          }}
          actions={
            <ThemedAction
              variant="ghost"
              onClick={() => setRules(true)}
              className="-mr-2 text-foreground-muted"
            >
              <Info aria-hidden className="size-4" />
              {t("webCheckIns:rules")}
            </ThemedAction>
          }
        />
        {current.isError ? (
          <RetryNotice retry={() => void current.refetch()} />
        ) : !live ? (
          loading
        ) : (
          <div className={styles.layout}>
            {today ? (
              <Today
                day={today}
                streak={live.streak}
                first={live.first_day === today.date}
                onDetail={() => setDate(today.date)}
              />
            ) : (
              <RetryNotice retry={() => void current.refetch()} />
            )}
            <section
              ref={panel}
              className={`glass rounded-3xl border border-border ${styles.calendar}`}
            >
              {query.isError ? (
                <div className="space-y-4">
                  <RetryNotice retry={() => void query.refetch()} />
                  <ThemedAction onClick={() => change()}>
                    {t("webCheckIns:current")}
                  </ThemedAction>
                </div>
              ) : !data ? (
                loading
              ) : (
                <MonthGrid
                  key={data.month}
                  data={data}
                  select={setDate}
                  change={change}
                />
              )}
            </section>
          </div>
        )}
        {selected && (
          <Detail
            summary={selected}
            today={selected.date === live?.business_day}
            userId={userId}
            close={() => setDate(undefined)}
          />
        )}
        {rules && <Rules close={() => setRules(false)} />}
      </div>
    </PageShell>
  );
}

function useMonth(userId: string, month?: string | null) {
  return useQuery({
    queryKey: [
      "check-ins",
      userId,
      "month",
      month === undefined ? "current" : month
    ],
    queryFn: ({ signal }) => api.checkIns.month(month ?? undefined, { signal }),
    enabled: month !== null,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always"
  });
}
