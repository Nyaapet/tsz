import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { CheckInDay } from "@tsz/types";
import { Button as ExistingButton } from "@nyaapet/ui/components";
import { Button as UIAction, Theme } from "@nyaapet/ui";
import { useTheme } from "@/features/theme/useTheme";
import "@nyaapet/ui/styles.css";
import { ArrowRight, Flame, Moon } from "@/icons";
import { useWebText } from "@/i18n/client";
import { webCheckIns } from "@/i18n/messages/check-ins";
import styles from "./check-ins.module.css";

export function progress(day: CheckInDay) {
  if (day.status === "rest" || day.status === "completed") return 100;
  return day.total
    ? Math.min(99, Math.round((day.answered / day.total) * 100))
    : 0;
}

export function TaskLink({ full = false }: { full?: boolean }) {
  const t = useWebText(webCheckIns);
  return (
    <ExistingButton
      asChild
      className={full ? "mt-5 w-full" : "max-md:min-h-9 max-md:px-3.5"}
    >
      <Link href="/student/practice">
        {t("webCheckIns:go")}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </ExistingButton>
  );
}

function ThemedAction({
  children,
  onClick,
  className
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  const { resolved } = useTheme();
  const style = {
    "--ny-fill": "rgb(var(--ch-primary))",
    "--ny-ink": "rgb(var(--ch-primary))",
    "--ny-text": "rgb(var(--ch-foreground))",
    "--ny-muted": "rgb(var(--ch-foreground-muted))",
    "--ny-surface": "rgb(var(--ch-surface))",
    "--ny-border": "rgb(var(--ch-border))"
  } as CSSProperties;
  return (
    <Theme mode={resolved} style={style}>
      <UIAction variant="default" onClick={onClick} className={className}>
        {children}
      </UIAction>
    </Theme>
  );
}

export function Today({
  day,
  streak,
  first,
  onDetail
}: {
  day: CheckInDay;
  streak: number;
  first: boolean;
  onDetail: () => void;
}) {
  const t = useWebText(webCheckIns);
  const rest = day.status === "rest";
  const done = day.status === "completed";
  const percent = progress(day);
  const title = rest
    ? t("webCheckIns:today_rest")
    : done
      ? t("webCheckIns:today_done")
      : day.answered
        ? t("webCheckIns:remaining", { count: day.total - day.answered })
        : first
          ? t("webCheckIns:first")
          : t("webCheckIns:not_started", { count: day.total });
  const hint = rest
    ? t("webCheckIns:neutral")
    : done
      ? streak === 7
        ? t("webCheckIns:week")
        : t("webCheckIns:done_hint")
      : streak
        ? t("webCheckIns:next_streak", { count: streak + 1 })
        : t("webCheckIns:start_hint");
  return (
    <section className="glass flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border">
      <div className={styles.hero}>
        <div className={styles.progress}>
          <div
            className={`relative grid shrink-0 place-items-center rounded-full ${styles.dial} ${rest ? "text-foreground-muted" : done ? "text-success" : "text-primary"}`}
          >
            <svg
              className="absolute inset-0 size-full -rotate-90"
              aria-hidden
              viewBox="0 0 80 80"
              fill="none"
              strokeWidth="6"
            >
              <circle cx="40" cy="40" r="36" className="stroke-surface" />
              {!rest && percent > 0 && (
                <circle
                  cx="40"
                  cy="40"
                  r="36"
                  stroke="currentColor"
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray={`${percent} 100`}
                />
              )}
            </svg>
            {rest ? (
              <Moon aria-hidden className="size-8" />
            ) : (
              <strong className="tracking-tight tabular-nums">
                {percent}
                <small className="text-[.68em]">%</small>
              </strong>
            )}
          </div>
          <div className="min-w-0">
            <h2 className={styles.headline}>{title}</h2>
            <p className="mt-1 text-sm text-foreground-muted">
              {rest
                ? t("webCheckIns:no_tasks")
                : done
                  ? t("webCheckIns:finished", { count: day.total })
                  : t("webCheckIns:answered", {
                      answered: day.answered,
                      total: day.total
                    })}
            </p>
            {!rest && (
              <div className="mt-3">
                {done ? (
                  <ThemedAction
                    onClick={onDetail}
                    className="max-md:min-h-9 max-md:px-3.5"
                  >
                    {t("webCheckIns:detail")}
                    <ArrowRight aria-hidden className="size-4" />
                  </ThemedAction>
                ) : (
                  <TaskLink />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className={styles.streak}>
        <span className={styles.flame}>
          <Flame className="size-6" aria-hidden />
        </span>
        <div>
          <p className="font-semibold">
            {t("webCheckIns:streak")}{" "}
            <strong className="text-xl tabular-nums">{streak}</strong>{" "}
            {t("webCheckIns:days", { count: streak })}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-foreground-muted">
            {hint}
          </p>
        </div>
      </div>
    </section>
  );
}
