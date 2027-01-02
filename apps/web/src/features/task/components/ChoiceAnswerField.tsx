"use client";

import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import type { LearningQuestion } from "@tsz/types";
import { cn } from "@nyaapet/ui/lib/cn";
import { X } from "@/icons";

export function ChoiceAnswerField({
  question,
  value,
  embedded = false,
  disabled,
  onChange
}: {
  question: LearningQuestion;
  value: readonly string[];
  embedded?: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const uiText = useWebText(webTask);
  const options = question.multi_select?.options;
  const selected = new Set(value);
  const correct = new Set(question.feedback?.correct_option_ids);
  return (
    <fieldset
      disabled={disabled}
      className={embedded ? "min-w-0" : "meaning-options min-w-0"}
    >
      <legend className="mb-3 px-1 text-xs font-medium tracking-wide text-foreground-muted">
        {uiText("webTask:multi_select")}
      </legend>
      <div className="grid gap-3 md:grid-cols-2">
        {options?.map((option, index) => {
          const checked = selected.has(option.option_id);
          const wrong =
            checked &&
            !!question.feedback?.correct_option_ids &&
            !correct.has(option.option_id);
          const missed = !checked && correct.has(option.option_id);
          return (
            <label
              data-result={
                wrong
                  ? "wrong"
                  : missed
                    ? "missed"
                    : checked
                      ? "right"
                      : undefined
              }
              key={option.option_id}
              className={cn(
                "flex min-w-0 items-center gap-3 border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
                embedded &&
                  "min-h-12 cursor-pointer rounded-xl border-border px-3 py-2 has-checked:border-primary has-checked:bg-primary-muted"
              )}
            >
              <input
                type="checkbox"
                name={`answer-${question.id}`}
                value={option.option_id}
                className={
                  embedded ? "size-4 shrink-0 accent-primary" : "sr-only"
                }
                checked={selected.has(option.option_id)}
                onChange={() => onChange(option.option_id)}
              />
              {!embedded && (
                <span aria-hidden>
                  {wrong ? <X strokeWidth={4} /> : index + 1}
                </span>
              )}
              <span className="min-w-0 wrap-anywhere">{option.definition}</span>
              {option.pos_label && (
                <span className="option-pos">{option.pos_label}</span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function HighlightedUsage({
  question
}: {
  question: Pick<
    NonNullable<LearningQuestion["multi_select"]>,
    "text" | "highlight_start" | "highlight_end"
  >;
}) {
  const uiText = useWebText(webTask);
  const chars = Array.from(question.text);
  const { highlight_start: start, highlight_end: end } = question;
  if (start < 0 || start >= end || end > chars.length) return question.text;
  return (
    <>
      {chars.slice(0, start).join("")}
      <mark className="bg-transparent text-primary">
        <span className="sr-only">{uiText("webTask:target_word")}</span>
        {chars.slice(start, end).join("")}
      </mark>
      {chars.slice(end).join("")}
    </>
  );
}

export function choiceInstruction(question: LearningQuestion) {
  if (question.multi_select)
    return question.multi_select.list_scoped
      ? "webTask:choose_list_meanings"
      : "webTask:choose_all_meanings";
  const usage = question.meaning_choice?.usage;
  return !usage
    ? "webTask:multiple_choice"
    : usage.is_sentence
      ? "webTask:skill_choice_sentence"
      : "webTask:skill_choice_structure";
}
