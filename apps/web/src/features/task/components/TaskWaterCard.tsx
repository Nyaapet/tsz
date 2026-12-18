import type { ReactNode, MouseEventHandler } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Waves,
  ChevronUp,
  Check,
  Clock3,
  BookOpen,
  Play
} from "@/icons";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import styles from "./TaskWaterCard.module.css";

export const taskGrid =
  "grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3";

export function TaskSectionHeader({
  title,
  tone,
  count,
  children
}: {
  title: string;
  tone: "classroom" | "personal";
  count?: number;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Waves
          aria-hidden
          className={styles[tone + "Icon"]}
          strokeWidth={2.5}
        />
        <h2 className="font-bold tracking-tight sm:text-xl">{title}</h2>
        {count != null && (
          <span className="rounded-full bg-muted px-2 text-xs font-semibold leading-5 tabular-nums text-foreground-muted">
            {count}
          </span>
        )}
      </div>
      <div className="flex items-center sm:gap-1 max-sm:[&_[aria-pressed]]:px-2">
        {children}
      </div>
    </div>
  );
}

type CardAction = {
  href: string;
  label: string;
  accessibleLabel?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

export function personalTaskTone(state?: string) {
  return state &&
    [
      "expired",
      "invalidated",
      "cancelled",
      "schedule_ended",
      "source_blocked"
    ].includes(state)
    ? "inactive"
    : "personal";
}

export function TaskWaterCard({
  as: Container = "li",
  board = false,
  itemId,
  control,
  compact = false,
  detail,
  tone,
  title,
  subtitle,
  progress,
  summary,
  status,
  completed,
  action,
  practice,
  heading: Heading = "h3",
  children
}: {
  as?: "li" | "article";
  board?: boolean;
  itemId?: string;
  control?: ReactNode;
  compact?: boolean;
  detail?: "count" | "percent";
  tone: "personal" | "classroom" | "inactive" | "unassigned";
  title: string;
  subtitle: ReactNode;
  progress?: { value: number; max: number; label: string } | null;
  summary: ReactNode;
  status: string;
  completed?: boolean;
  action?: CardAction;
  practice?: CardAction;
  heading?: "h2" | "h3";
  children?: ReactNode;
}) {
  const t = useWebText(webClass);
  const percent =
    progress && progress.max > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((100 * progress.value) / progress.max))
        )
      : 0;
  return (
    <Container className={styles.item} data-study={itemId}>
      <div
        className={styles.card}
        data-tone={tone}
        data-board={board || undefined}
        data-compact={compact || undefined}
        data-detail={detail}
      >
        <div
          aria-hidden
          className={styles.fill}
          style={{ height: percent + "%" }}
        >
          {percent > 0 && percent < 100 && (
            <svg
              className={styles.wave}
              viewBox="0 0 720 12"
              preserveAspectRatio="none"
            >
              {[0, 360].map((x) => (
                <path
                  key={x}
                  transform={`translate(${x})`}
                  d="M0 6 Q15 0 30 6 T60 6 Q75 10 90 6 T120 6 Q135 12 150 6 T180 6 Q195 1 210 6 T240 6 Q255 11 270 6 T300 6 Q315 2 330 6 T360 6 V12 H0Z"
                />
              ))}
            </svg>
          )}
        </div>
        <div className="flex items-start justify-between gap-2 self-start">
          <div className="min-w-0">
            <Heading className="text-[17px] font-bold leading-tight tracking-tight">
              {title}
            </Heading>
            {subtitle && (
              <div className="mt-1 text-xs font-medium leading-5 text-white/85">
                {subtitle}
              </div>
            )}
          </div>
          {action && (
            <Link
              className={styles.action}
              href={action.href}
              prefetch={board ? false : undefined}
              onClick={action.onClick}
              aria-label={action.accessibleLabel ?? action.label}
              title={action.label}
            >
              <ArrowUpRight aria-hidden size={18} />
            </Link>
          )}
        </div>
        {tone === "unassigned" ? (
          <BookOpen
            aria-hidden
            className="size-16 place-self-center text-white/60"
            strokeWidth={1.4}
          />
        ) : progress && progress.max <= 0 ? (
          <div className={styles.number}>—</div>
        ) : (
          <div
            className={styles.number}
            {...(progress &&
              progress.max > 0 && {
                role: "progressbar",
                "aria-label": progress.label,
                "aria-valuemin": 0,
                "aria-valuemax": progress.max,
                "aria-valuenow": progress.value
              })}
          >
            {detail === "count" && progress ? (
              <>
                {progress.value}
                <span> / {progress.max}</span>
              </>
            ) : (
              <>
                {percent}
                <span>%</span>
              </>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tabular-nums">
          {children ? (
            <details className={styles.details}>
              <summary>
                <span className="sr-only">
                  {t("webClass:task_information")}
                </span>
                {summary}
                <ChevronUp size={14} aria-hidden />
              </summary>
              <div className="space-y-1 text-xs font-normal leading-5">
                {children}
              </div>
            </details>
          ) : (
            summary
          )}
          {control ??
            (practice ? (
              <Link
                className={`${styles.badge} ${styles.practice}`}
                href={practice.href}
                onClick={practice.onClick}
                prefetch={false}
              >
                <Play aria-hidden size={12} fill="currentColor" />
                {practice.label}
              </Link>
            ) : (
              <div className={styles.badge}>
                {tone === "inactive" ? (
                  <Clock3 aria-hidden size={13} />
                ) : completed ? (
                  <Check aria-hidden size={14} strokeWidth={3} />
                ) : null}
                <span>{status}</span>
              </div>
            ))}
        </div>
      </div>
    </Container>
  );
}
