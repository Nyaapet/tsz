"use client";
import { localText } from "@/i18n/catalog";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";

export type PlanDates = { start_date: string; end_date: string };
const shift = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const dayLabel = (day: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC"
  }).format(new Date(`${day}T00:00:00Z`));

export function firstEndDate(start: string, days: number) {
  return shift(start, Math.max(days - 1, 0));
}
// 北京时间 04:00 换日，等价于 UTC 时间加四小时后取日期。
export function currentLearningDay() {
  return new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function PlanDateRange({
  value,
  disabled,
  today,
  minimumDays = 1,
  allowShortRange = false,
  triggerId,
  invalid,
  ariaDescribedBy = "plan-dates-message",
  onChange
}: {
  value: PlanDates | null;
  disabled: boolean;
  today?: string;
  minimumDays?: number;
  allowShortRange?: boolean;
  triggerId?: string;
  invalid?: boolean;
  ariaDescribedBy?: string;
  onChange: (value: PlanDates | null) => void;
}) {
  const uiText = useWebText(webTask);
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="max-w-full rounded-xl whitespace-normal"
          disabled={disabled}
          id={triggerId}
          aria-invalid={invalid}
          aria-describedby={ariaDescribedBy}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <CalendarDays className="size-4 text-foreground-muted" aria-hidden />
          {value
            ? `${value.start_date.replaceAll("-", "/")} — ${value.end_date.replaceAll("-", "/")}`
            : uiText("webTask:choose_start_and_end_dates")}{" "}
          {value && (
            <span className="text-xs text-foreground-muted">
              {uiText("webTask:change")}
            </span>
          )}
        </Button>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            {uiText("webTask:clear_dates")}
          </Button>
        )}
      </div>
      {open && (
        <RangeCalendar
          today={today ?? currentLearningDay()}
          minimumDays={minimumDays}
          allowShortRange={allowShortRange}
          value={value}
          onClose={() => setOpen(false)}
          onApply={(dates) => {
            onChange(dates);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function RangeCalendar({
  value,
  today,
  minimumDays,
  allowShortRange,
  onClose,
  onApply
}: {
  value: PlanDates | null;
  today: string;
  minimumDays: number;
  allowShortRange: boolean;
  onClose: () => void;
  onApply: (value: PlanDates) => void;
}) {
  const uiText = useWebText(webTask);
  const locale = useWebLocale();
  const initial = value && value.start_date >= today ? value : null;
  const [start, setStart] = useState(initial?.start_date ?? "");
  const [end, setEnd] = useState(initial?.end_date ?? "");
  const [month, setMonth] = useState(
    (initial?.start_date ?? today).slice(0, 7)
  );
  const [focusDay, setFocusDay] = useState(initial?.start_date ?? today);
  function focusDate(day: string) {
    setMonth(day.slice(0, 7));
    setFocusDay(day);
  }
  const earliest = start ? firstEndDate(start, minimumDays) : "";
  const choosingEnd = Boolean(start && !end);
  function unavailable(day: string) {
    return (
      day < today ||
      (!allowShortRange && choosingEnd && day >= start && day < earliest)
    );
  }
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    grid.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)
      ?.focus();
  }, [focusDay]);
  const first = `${month}-01`;
  const weekday = new Date(`${first}T00:00:00Z`).getUTCDay();
  const gridStart = shift(first, -((weekday + 6) % 7));
  function moveMonth(offset: number) {
    const date = new Date(`${first}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    const next = date.toISOString().slice(0, 10);
    const firstDay = next < today ? today : next;
    if (
      offset < 0 &&
      unavailable(firstDay) &&
      earliest.slice(0, 7) > next.slice(0, 7)
    ) {
      if (start > today) focusDate(shift(start, -1));
      return;
    }
    focusDate(unavailable(firstDay) ? earliest : firstDay);
  }
  return (
    <LibraryDialog
      title={uiText("webTask:choose_start_and_end_dates")}
      onClose={onClose}
    >
      <p role="status" className="mb-3 text-xs text-foreground-muted">
        {!start
          ? uiText("webTask:choose_the_start_date_first")
          : !end || end < earliest
            ? minimumDays > 1
              ? uiText("webTask:earliest_end_date", {
                  v0: dayLabel(earliest, locale)
                })
              : uiText("webTask:then_choose_the_end_date")
            : `${dayLabel(start, locale)} — ${dayLabel(end, locale)}`}
      </p>
      <div className="mb-3 flex items-center justify-between gap-3">
        <strong className="text-sm">
          {new Intl.DateTimeFormat(locale, {
            year: "numeric",
            month: "long",
            timeZone: "UTC"
          }).format(new Date(`${month}-01T00:00:00Z`))}
        </strong>
        <div className="flex gap-1">
          {([-1, 1] as const).map((offset) => (
            <Button
              key={offset}
              type="button"
              variant="ghost"
              size="icon"
              disabled={
                offset < 0 &&
                month <=
                  (!allowShortRange && choosingEnd && start === today
                    ? earliest
                    : today
                  ).slice(0, 7)
              }
              aria-label={
                offset < 0
                  ? uiText("webTask:previous_month")
                  : uiText("webTask:next_month")
              }
              onClick={() => moveMonth(offset)}
            >
              {offset < 0 ? (
                <ChevronLeft className="size-4" aria-hidden />
              ) : (
                <ChevronRight className="size-4" aria-hidden />
              )}
            </Button>
          ))}
        </div>
      </div>
      <div
        className="mb-1 grid grid-cols-7 text-center text-xs text-foreground-muted"
        aria-hidden
      >
        {[
          localText(webTask, "webTask:mon"),
          localText(webTask, "webTask:tue"),
          localText(webTask, "webTask:wed"),
          localText(webTask, "webTask:thu"),
          localText(webTask, "webTask:fri"),
          localText(webTask, "webTask:sat"),
          localText(webTask, "webTask:sun")
        ].map((day) => (
          <span key={day.key}>{uiText(day)}</span>
        ))}
      </div>
      <div
        ref={grid}
        role="group"
        aria-label={uiText("webTask:choose_date")}
        className="grid grid-cols-7"
      >
        {Array.from({ length: 42 }, (_, index) => {
          const day = shift(gridStart, index);
          const boundary = day === start || day === end;
          const inside = start && end && day > start && day < end;
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              disabled={unavailable(day)}
              tabIndex={day === focusDay ? 0 : -1}
              aria-label={dayLabel(day, locale)}
              aria-pressed={boundary}
              aria-current={day === today ? "date" : undefined}
              className={`min-h-11 rounded-lg text-sm disabled:opacity-40 tabular-nums outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-primary ${boundary ? "bg-primary text-primary-foreground" : inside ? "bg-primary-muted text-primary" : day.startsWith(month) ? "text-foreground hover:bg-muted" : "text-foreground-muted hover:bg-muted"}`}
              onClick={() => {
                if (!start || end || day < start) {
                  setStart(day);
                  setEnd("");
                  focusDate(firstEndDate(day, minimumDays));
                } else {
                  setEnd(day);
                  focusDate(day);
                }
              }}
              onKeyDown={(event) => {
                const offset = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7
                }[event.key];
                if (offset) {
                  event.preventDefault();
                  let next = shift(day, offset);
                  if (next < today) return;
                  if (unavailable(next))
                    next = offset > 0 ? earliest : shift(start, -1);
                  if (next >= today) focusDate(next);
                }
              }}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-1 border-t border-border pt-3">
        {choosingEnd && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setStart("");
              focusDate(start);
            }}
          >
            {uiText("webTask:restart_date_selection")}
          </Button>
        )}
        {[7, 14].map((days) => (
          <Button
            key={days}
            disabled={!allowShortRange && days < minimumDays}
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setStart(today);
              setEnd(firstEndDate(today, days));
              focusDate(today);
            }}
          >
            {uiText("webTask:next_v0_days", { v0: days })}
          </Button>
        ))}
      </div>
      <p className="mt-2 text-xs text-foreground-muted">
        {uiText(
          "webTask:includes_both_dates_learning_days_change_at_04_00_beijing_time"
        )}
      </p>
      <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onClose}>
          {uiText("webTask:cancel")}
        </Button>
        <Button
          type="button"
          disabled={
            !start ||
            start < today ||
            !end ||
            (end < earliest &&
              (!allowShortRange ||
                (initial?.start_date === start && initial.end_date === end)))
          }
          onClick={() => onApply({ start_date: start, end_date: end })}
        >
          {uiText("webTask:apply_dates")}
        </Button>
      </div>
    </LibraryDialog>
  );
}
