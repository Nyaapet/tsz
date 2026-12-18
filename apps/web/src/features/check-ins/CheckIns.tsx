"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Minus,
  Moon
} from "lucide-react";
import { Button } from "@tsz/ui/components";
import type { CheckInDay, CheckInStatus } from "@tsz/types";
import { PageHeader, PageNotice, PageShell } from "@/features/shell/Page";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webCheckIns } from "@/i18n/messages/check-ins";
import { webShell } from "@/i18n/messages/shell";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";

function progress(day: CheckInDay) {
  if (day.status === "rest" || day.status === "completed") return 100;
  return day.total
    ? Math.min(99, Math.round((day.answered / day.total) * 100))
    : 0;
}

function monthDate(month: string, offset = 0, day = 1) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, number! - 1 + offset, day));
}

const tones = {
  completed: "bg-success text-surface",
  incomplete: "bg-check-in-missed text-surface",
  in_progress: "bg-primary-muted text-primary",
  rest: "bg-muted text-foreground-muted"
} as const;

function StatusIcon({ status }: { status: CheckInStatus }) {
  const Icon =
    status === "completed" ? Check : status === "rest" ? Moon : Minus;
  return <Icon aria-hidden className="size-3" strokeWidth={2.5} />;
}

function RetryNotice({ retry }: { retry: () => void }) {
  const t = useWebText(webCheckIns);
  return (
    <PageNotice tone="error">
      {t("webCheckIns:failed")}{" "}
      <Button variant="outline" size="sm" onClick={retry}>
        {t("webCheckIns:retry")}
      </Button>
    </PageNotice>
  );
}

function Detail({
  summary,
  userId,
  close
}: {
  summary: CheckInDay;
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
      ) : (
        <>
          <div className="rounded-2xl bg-muted/65 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tones[data.day.status]}`}
              >
                {t(`webCheckIns:${data.day.status}`)}
              </span>
              <strong className="text-2xl tabular-nums">
                {progress(data.day)}%
              </strong>
            </div>
            <div
              aria-hidden
              className="my-3 h-1.5 overflow-hidden rounded-full bg-border"
            >
              <div
                className={`h-full rounded-full ${data.day.status === "rest" ? "bg-foreground-subtle" : data.day.status === "completed" ? "bg-success" : data.day.status === "incomplete" ? "bg-check-in-missed" : "bg-primary"}`}
                style={{ width: progress(data.day) + "%" }}
              />
            </div>
            {data.day.status === "rest" ? (
              <p className="text-sm text-foreground-muted">
                {t("webCheckIns:rest_rule")}
              </p>
            ) : (
              <div className="flex justify-between text-sm">
                <span className="text-foreground-muted">
                  {t("webCheckIns:questions")}
                </span>
                <span className="font-semibold tabular-nums">
                  {data.day.answered} / {data.day.total}
                </span>
              </div>
            )}
          </div>
          {data.tasks.length > 0 && (
            <section className="mt-6">
              <h3 className="mb-1 text-sm font-semibold">
                {t("webCheckIns:tasks")}
              </h3>
              <ul className="divide-y divide-border">
                {data.tasks.map((task, i) => (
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
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {task.answered} / {task.total}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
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
  const locale = useWebLocale();
  const client = useQueryClient();
  const [month, setMonth] = useState<string>();
  const [date, setDate] = useState<string>();
  const query = useQuery({
    queryKey: ["check-ins", userId, "month", month ?? "current"],
    queryFn: ({ signal }) => api.checkIns.month(month, { signal }),
    refetchOnWindowFocus: "always",
    refetchOnMount: "always"
  });
  const data = query.data;
  const nextDay = data?.next_day_at;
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

  const first = data && monthDate(data.month);
  const dayCount = data ? monthDate(data.month, 1, 0).getUTCDate() : 0;
  const records = new Map(data?.days.map((d) => [d.date, d]));
  const current = data?.business_day.slice(0, 7);
  const selected = date && records.get(date);
  const weekdays = new Intl.DateTimeFormat(locale, {
    weekday: locale.startsWith("zh") ? "narrow" : "short",
    timeZone: "UTC"
  });
  function changeMonth(offset: number) {
    if (!data) return;
    const target = monthDate(data.month, offset).toISOString().slice(0, 7);
    setDate(undefined);
    setMonth(target === current ? undefined : target);
  }

  return (
    <PageShell size="md">
      <PageHeader
        title={shell("webShell:check_ins")}
        back={{ href: "/student/practice", label: shell("webShell:my_tasks") }}
      />
      {query.isError ? (
        <div className="space-y-4">
          <RetryNotice retry={() => void query.refetch()} />
          {month && (
            <Button variant="outline" onClick={() => setMonth(undefined)}>
              {t("webCheckIns:current")}
            </Button>
          )}
        </div>
      ) : !data || !first ? (
        <div role="status" className="glass rounded-3xl p-6">
          <span className="text-sm text-foreground-muted">
            {t("webCheckIns:loading")}
          </span>
          <div
            aria-hidden
            className="mt-5 h-64 rounded-2xl bg-muted motion-safe:animate-pulse"
          />
        </div>
      ) : (
        <section className="glass overflow-hidden rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 pt-5 sm:px-8 sm:pt-7">
            <h2
              aria-live="polite"
              className="text-2xl font-bold tracking-tight"
            >
              {first.toLocaleDateString(locale, {
                year: "numeric",
                month: "long",
                timeZone: "UTC"
              })}
            </h2>
            <div className="flex items-center gap-1">
              {data.month !== current && (
                <Button
                  variant="ghost"
                  size="compact"
                  onClick={() => setMonth(undefined)}
                >
                  {t("webCheckIns:current")}
                </Button>
              )}
              <Button
                size="icon"
                variant="outline"
                aria-label={t("webCheckIns:previous")}
                disabled={data.month <= data.first_day.slice(0, 7)}
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <Button
                size="icon"
                variant="outline"
                aria-label={t("webCheckIns:next")}
                disabled={!!current && data.month >= current}
                onClick={() => changeMonth(1)}
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
          <dl className="mx-4 my-5 grid grid-cols-2 gap-2 sm:mx-8 sm:my-6 sm:gap-4">
            {[
              {
                label: t("webCheckIns:streak"),
                value: data.streak,
                Icon: Flame
              },
              {
                label: t("webCheckIns:monthly"),
                value: data.completed_days,
                Icon: CalendarCheck
              }
            ].map(({ label, value, Icon }) => (
              <div
                key={label}
                className="rounded-2xl border border-border/60 bg-muted/40 px-3 py-3 sm:px-5"
              >
                <dt className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
                  <Icon aria-hidden className="size-4" />
                  {label}
                </dt>
                <dd className="mt-1 flex items-baseline gap-1.5">
                  <strong className="text-3xl tracking-tight tabular-nums">
                    {value}
                  </strong>
                  <span className="text-xs text-foreground-muted">
                    {t("webCheckIns:days", { count: value })}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="mx-2 grid grid-cols-7 gap-y-0.5 sm:mx-6">
            {Array.from({ length: 7 }, (_, i) => (
              <span
                key={i}
                className="border-y border-border/60 bg-muted/45 py-2.5 text-center text-xs font-medium text-foreground-muted"
              >
                {weekdays.format(new Date(Date.UTC(2023, 0, i + 1)))}
              </span>
            ))}
            {Array.from({ length: first.getUTCDay() }, (_, i) => (
              <span key={"blank" + i} aria-hidden />
            ))}
            {Array.from({ length: dayCount }, (_, i) => {
              const number = i + 1;
              const iso = data.month + "-" + String(number).padStart(2, "0");
              const day = records.get(iso);
              const today = iso === data.business_day;
              if (!day)
                return (
                  <span
                    key={iso}
                    aria-label={iso + " · " + t("webCheckIns:unrecorded")}
                    className={`grid min-h-16 place-items-center text-sm tabular-nums sm:min-h-20 ${iso < data.first_day ? "text-foreground-subtle/60" : "text-foreground-muted"}`}
                  >
                    {number}
                  </span>
                );
              const percent = progress(day);
              return (
                <button
                  key={iso}
                  type="button"
                  aria-label={[
                    iso,
                    today ? t("webCheckIns:today") : null,
                    t(`webCheckIns:${day.status}`),
                    percent + "%"
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  aria-current={today ? "date" : undefined}
                  onClick={() => setDate(iso)}
                  className="group relative grid min-h-16 place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary sm:min-h-20"
                >
                  {today ? (
                    <span
                      className="grid size-10 place-items-center rounded-full sm:size-12"
                      style={{
                        background: `conic-gradient(rgb(var(--ch-${day.status === "rest" ? "foreground-subtle" : day.status === "completed" ? "success" : "primary"})) ${percent}%, rgb(var(--ch-border)) 0)`
                      }}
                    >
                      <span className="flex size-[calc(100%-6px)] flex-col items-center justify-center rounded-full bg-surface leading-none">
                        <strong className="text-sm tabular-nums">
                          {number}
                        </strong>
                        <span className="text-[10px] font-medium tabular-nums text-foreground-muted">
                          {percent}%
                        </span>
                      </span>
                    </span>
                  ) : (
                    <span
                      className={`relative grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums group-hover:ring-2 group-hover:ring-border sm:size-11 ${tones[day.status]}`}
                    >
                      {number}
                      <span
                        className={`absolute -right-0.5 -bottom-0.5 rounded-full border-2 border-surface ${tones[day.status]}`}
                      >
                        <StatusIcon status={day.status} />
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <footer className="mt-4 space-y-2 border-t border-border/60 px-4 py-4 sm:px-8 sm:py-5">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-foreground-muted">
              {(["completed", "incomplete", "rest"] as const).map((status) => (
                <li key={status} className="flex items-center gap-1.5">
                  <span className={`rounded-full p-1 ${tones[status]}`}>
                    <StatusIcon status={status} />
                  </span>
                  {t(`webCheckIns:${status}`)}
                </li>
              ))}
            </ul>
            <p className="text-xs leading-5 text-foreground-muted">
              {t("webCheckIns:day_rule")}
            </p>
          </footer>
        </section>
      )}
      {selected && (
        <Detail
          userId={userId}
          summary={selected}
          close={() => setDate(undefined)}
        />
      )}
    </PageShell>
  );
}
