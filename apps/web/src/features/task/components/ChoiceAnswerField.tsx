"use client";

import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import type { LearningQuestion } from "@tsz/types";
import { X } from "lucide-react";

export function ChoiceAnswerField({
  question,
  value,
  disabled,
  onChange
}: {
  question: LearningQuestion;
  value: readonly string[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const uiText = useWebText(webTask);
  const options = question.multi_select?.options;
  const selected = new Set(value);
  const correct = new Set(question.feedback?.correct_option_ids);
  return (
    <fieldset disabled={disabled} className="meaning-options min-w-0">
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
              className="flex min-w-0 items-center gap-3 border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary"
            >
              <input
                type="checkbox"
                name={`answer-${question.id}`}
                value={option.option_id}
                className="sr-only"
                checked={selected.has(option.option_id)}
                onChange={() => onChange(option.option_id)}
              />
              <span aria-hidden>
                {wrong ? <X strokeWidth={4} /> : index + 1}
              </span>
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
