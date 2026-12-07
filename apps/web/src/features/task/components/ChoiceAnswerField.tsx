"use client";

import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import type { LearningQuestion } from "@tsz/types";
import { cn } from "@tsz/ui/lib/cn";

export function ChoiceAnswerField({
  question,
  value,
  disabled,
  onChange
}: {
  question: LearningQuestion;
  value: string | readonly string[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const uiText = useWebText(webTask);
  const meaningChoice = question.meaning_choice;
  const multi = question.multi_select;
  const options = multi?.options ?? meaningChoice?.options ?? question.options;
  const selected = new Set(typeof value === "string" ? [value] : value);
  const hasLongOption =
    options?.some((option) =>
      "definition" in option ? option.definition.length > 18 : false
    ) ?? false;
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-3 px-1 text-xs font-medium tracking-wide text-foreground-muted">
        {uiText(multi ? "webTask:multi_select" : "webTask:multiple_choice")}
      </legend>
      <div
        className={cn(
          "grid gap-2.5 sm:gap-3",
          hasLongOption ? "grid-cols-1" : "sm:grid-cols-2"
        )}
      >
        {options?.map((option, index) => (
          <label
            key={option.option_id}
            data-checked={selected.has(option.option_id)}
            data-disabled={disabled}
            className="group flex min-h-15 min-w-0 cursor-pointer items-start gap-3 rounded-2xl border border-border/90 bg-surface px-4 py-3.5 shadow-[0_2px_0_rgb(var(--ch-border))] transition-[translate,border-color,background-color,box-shadow] duration-150 motion-safe:data-[disabled=false]:hover:-translate-y-px hover:border-primary/60 hover:bg-surface hover:shadow-[0_3px_0_rgb(var(--ch-primary)/0.22)] data-[checked=true]:border-primary data-[checked=true]:bg-primary-muted data-[checked=true]:shadow-[0_2px_0_rgb(var(--ch-primary)/0.35)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary data-[disabled=true]:cursor-default data-[disabled=true]:opacity-60 sm:min-h-16 sm:py-4"
          >
            <input
              type={multi ? "checkbox" : "radio"}
              name={`answer-${question.id}`}
              value={option.option_id}
              className="sr-only"
              checked={selected.has(option.option_id)}
              onChange={() => onChange(option.option_id)}
            />
            <span
              aria-hidden
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-border/80 bg-muted text-xs font-semibold tabular-nums text-foreground-muted transition-colors group-hover:border-primary/40 group-hover:bg-primary/10 group-hover:text-primary group-data-[checked=true]:border-primary group-data-[checked=true]:bg-primary group-data-[checked=true]:text-primary-foreground dark:group-data-[checked=true]:text-background"
            >
              {index + 1}
            </span>
            <span
              className={cn(
                "min-w-0 flex-1 wrap-anywhere leading-7 text-foreground",
                "spelling" in option && "tsz-words text-lg font-medium"
              )}
            >
              {"definition" in option ? option.definition : option.spelling}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
