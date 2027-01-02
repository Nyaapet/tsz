import { useRef, useState, type KeyboardEvent } from "react";
import type { CheckInMonth } from "@tsz/types";
import { Check, ChevronLeft, ChevronRight, Minus, Moon } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webCheckIns } from "@/i18n/messages/check-ins";
import { progress } from "./Today";
import styles from "./check-ins.module.css";

function monthDate(month: string, offset = 0, day = 1) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, number! - 1 + offset, day));
}

export function MonthGrid({
  data,
  select,
  change
}: {
  data: CheckInMonth;
  select: (date: string) => void;
  change: (month?: string, focus?: string) => void;
}) {
  const t = useWebText(webCheckIns);
  const locale = useWebLocale();
  const first = monthDate(data.month);
  const count = monthDate(data.month, 1, 0).getUTCDate();
  const current = data.business_day.slice(0, 7);
  const earliest = data.first_day.slice(0, 7);
  const records = new Map(data.days.map((day) => [day.date, day]));
  const [focused, setFocused] = useState<string>();
  const grid = useRef<HTMLDivElement>(null);
  const tabDate =
    focused && records.has(focused) ? focused : data.days.at(-1)?.date;
  const weekdays = new Intl.DateTimeFormat(locale, {
    weekday: locale.startsWith("zh") ? "narrow" : "short",
    timeZone: "UTC"
  });
  const title = first.toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    timeZone: "UTC"
  });
  function navigate(offset: number) {
    const target = monthDate(data.month, offset).toISOString().slice(0, 7);
    change(target === current ? undefined : target);
  }
  function move(event: KeyboardEvent<HTMLButtonElement>, number: number) {
    const weekday = (first.getUTCDay() + number - 1) % 7;
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const date = monthDate(data.month, 0, number + offset)
      .toISOString()
      .slice(0, 10);
    if (date < data.first_day || date > data.business_day) return;
    const month = date.slice(0, 7);
    if (month !== data.month) {
      change(month === current ? undefined : month, date);
      return;
    }
    grid.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)
      ?.focus();
  }
  return (
    <>
      <div className="mx-1.5 flex flex-wrap items-center justify-between gap-1 min-[800px]:mx-0">
        <h2
          aria-live="polite"
          className="text-lg font-bold tracking-tight min-[800px]:text-[22px]"
        >
          {title}
        </h2>
        <div className="flex items-center gap-1">
          {data.month !== current && (
            <Button
              variant="ghost"
              size="compact"
              className="px-1.5 text-primary"
              onClick={() => change()}
            >
              {t("webCheckIns:current")}
            </Button>
          )}
          <Button
            size="icon"
            variant="outline"
            aria-label={t("webCheckIns:previous")}
            disabled={data.month <= earliest}
            onClick={() => navigate(-1)}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <Button
            size="icon"
            variant="outline"
            aria-label={t("webCheckIns:next")}
            disabled={data.month >= current}
            onClick={() => navigate(1)}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
      <p className="mx-1.5 mt-1 mb-3 flex flex-wrap items-center gap-x-2 text-sm text-foreground-muted min-[800px]:mx-0 min-[800px]:mb-4">
        <span>{t("webCheckIns:monthly", { count: data.completed_days })}</span>
        <span aria-hidden>·</span>
        <span>
          {t("webCheckIns:rests", {
            count: data.days.filter((day) => day.status === "rest").length
          })}
        </span>
      </p>
      <div
        className={`${styles.grid} rounded-xl bg-muted py-2 text-xs text-foreground-muted`}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i}>
            {weekdays.format(new Date(Date.UTC(2023, 0, i + 1)))}
          </span>
        ))}
      </div>
      <div
        ref={grid}
        className={`${styles.grid} mt-1 mb-2`}
        role="group"
        aria-label={title}
      >
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={i} aria-hidden />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const n = i + 1;
          const date = data.month + "-" + String(n).padStart(2, "0");
          const day = records.get(date);
          if (!day)
            return (
              <span
                key={date}
                className={`${styles.day} text-foreground-muted ${date < data.first_day ? "opacity-35" : "opacity-75"}`}
                aria-label={date + " · " + t("webCheckIns:unrecorded")}
              >
                {n}
              </span>
            );
          const today = date === data.business_day;
          return (
            <button
              key={date}
              type="button"
              className={`${styles.day} focus-visible:outline-2 focus-visible:outline-primary`}
              data-date={date}
              aria-current={today ? "date" : undefined}
              tabIndex={tabDate === date ? 0 : -1}
              aria-label={[
                date,
                today ? t("webCheckIns:today") : null,
                t(`webCheckIns:${day.status}`),
                progress(day) + "%"
              ]
                .filter(Boolean)
                .join(" · ")}
              onFocus={() => setFocused(date)}
              onClick={() => select(date)}
              onKeyDown={(event) => move(event, n)}
            >
              <span className={`${styles.date} ${styles[day.status]}`}>
                {n}
                {day.status === "completed" && (
                  <Check aria-hidden strokeWidth={3} />
                )}
                {day.status === "rest" && <Moon aria-hidden />}
              </span>
            </button>
          );
        })}
      </div>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-border pt-3.5 text-xs text-foreground-muted sm:gap-x-6">
        {(["completed", "incomplete", "rest"] as const).map((status) => {
          const Icon =
            status === "completed" ? Check : status === "rest" ? Moon : Minus;
          const tone =
            status === "completed"
              ? "bg-success-highlight text-success"
              : status === "rest"
                ? "bg-muted"
                : "bg-check-in-missed/10 text-check-in-missed";
          return (
            <li key={status} className="flex items-center gap-1.5">
              <span className={`rounded-full p-0.5 ${tone}`}>
                <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
              </span>
              {t(`webCheckIns:${status}`)}
            </li>
          );
        })}
      </ul>
    </>
  );
}
