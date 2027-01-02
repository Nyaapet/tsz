"use client";

import { useState, type ReactNode } from "react";
import { BookOpen, Check, ChevronDown, X } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import type { LearningChoiceExplanation, LearningQuestion } from "@tsz/types";
import { useQuery } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import { api } from "@/lib/request";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { LearningAnswerAudio } from "./LearningAnswerAudio";
import { HighlightedUsage, choiceInstruction } from "./ChoiceAnswerField";

export function SingleChoiceQuestion({
  question,
  runId,
  userId,
  accent,
  pendingAnswer,
  busy,
  uncertain,
  selected,
  onConfirm,
  onChoose,
  onUnsure,
  supportsExplanation,
  onUnavailable,
  continueAction,
  children
}: {
  question: LearningQuestion;
  runId: string;
  userId: string;
  accent: "uk" | "us";
  pendingAnswer?: string;
  busy: boolean;
  uncertain: boolean;
  selected: string;
  onConfirm: () => void;
  onChoose: (optionId: string) => void;
  onUnsure?: () => void;
  supportsExplanation: boolean;
  onUnavailable: () => void;
  continueAction: ReactNode;
  children: ReactNode;
}) {
  const text = useWebText(webTask);
  const [expanded, setExpanded] = useState(false);
  const { meaning_choice: meaning, feedback, prompt } = question;
  const usage = meaning?.usage;
  const options = meaning?.options ?? question.options ?? [];
  const correct = options.find(
    (o) => o.option_id === feedback?.correct_option_id
  );
  const unsure = feedback?.submitted_answer === "不确定";
  const mistake =
    feedback && !feedback.is_correct && !unsure
      ? options.find((o) => o.option_id === feedback.submitted_answer)
      : undefined;
  const locked = busy || uncertain || !!feedback;
  const canExplain = supportsExplanation && !meaning?.custom;
  const explanation = !canExplain && feedback?.explanation?.trim();
  const readDetails =
    expanded && canExplain && !!feedback && question.content_available;
  const details = useChoiceExplanation(
    { question, runId, userId, onUnavailable },
    readDetails
  );
  const revealed = readDetails && details.isSuccess ? details.data : undefined;
  const audio = {
    runId,
    userId,
    accent,
    questionId: question.id,
    available: question.content_available
  };
  return (
    <div className="single-practice">
      {(question.practice_kind || !meaning) && (
        <div
          className={cn(
            "mb-2 flex flex-wrap items-center gap-2 text-xs text-foreground-muted",
            !meaning && "min-h-[52px]",
            !meaning &&
              question.practice_kind &&
              "@max-[440px]:min-h-[76px] @max-[440px]:content-start"
          )}
        >
          {question.practice_kind && (
            <span>
              {text(
                question.practice_kind === "retry"
                  ? "webTask:retry_incorrect_answer"
                  : "webTask:due_review"
              )}
            </span>
          )}
          {prompt?.part_of_speech && <span>{prompt.part_of_speech}</span>}
          {!meaning && (
            <div
              className={cn(
                "ml-auto min-h-[52px]",
                question.practice_kind && "@max-[440px]:w-full"
              )}
            >
              {feedback && <LearningAnswerAudio {...audio} />}
            </div>
          )}
        </div>
      )}
      <div className="single-heading flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 @[636px]:min-h-[68px]">
        <h1
          className={cn(
            "min-w-0 font-bold leading-tight tracking-tight wrap-anywhere",
            meaning
              ? "font-[family-name:var(--tsz-font-words)] text-[clamp(1.75rem,10cqw,3rem)]"
              : "text-2xl @[534px]:text-[30px]"
          )}
        >
          <span className="sr-only">
            {text("webTask:question_v0", { v0: question.position + 1 })}{" "}
          </span>
          {usage ? (
            <span className="single-usage">
              <HighlightedUsage question={usage} />
            </span>
          ) : (
            (meaning?.spelling ?? prompt?.definition)
          )}
        </h1>
        {meaning && !meaning.custom && (
          <LearningAnswerAudio {...audio} prompt={usage ? "usage" : "word"} />
        )}
      </div>
      <p className="text-base">{text(choiceInstruction(question))}</p>
      <p
        role="status"
        className={cn(
          "mt-4 mb-2.5 text-sm font-medium leading-6 text-foreground-muted @[534px]:mt-6 @[534px]:mb-3.5 @[534px]:text-[15px]",
          !feedback && !busy && "sr-only",
          feedback &&
            !unsure &&
            (feedback.is_correct ? "text-success" : "text-danger")
        )}
      >
        {text(
          feedback
            ? unsure
              ? "webTask:choice_reveal"
              : feedback.is_correct
                ? "webTask:choice_hit"
                : "webTask:choice_miss"
            : busy
              ? "webTask:submitting"
              : meaning
                ? "webTask:choose_correct_meaning"
                : "webTask:choose_an_english_answer"
        )}
        {mistake && (
          <span className="sr-only">
            {text("webTask:incorrect")} · {text("webTask:your_answer")}
            {"definition" in mistake
              ? mistake.definition
              : mistake.spelling}{" "}
            ·{" "}
          </span>
        )}
        {feedback && (
          <span className={correct ? "sr-only" : "ml-2 text-foreground"}>
            {text("webTask:correct_answer")}
            {feedback.accepted_answers.join(" / ")}
          </span>
        )}
      </p>
      <div
        className="grid grid-cols-1 gap-3 @[640px]:grid-cols-2 @[700px]:gap-4"
        role="group"
        aria-label={text("webTask:multiple_choice")}
      >
        {options.map((option, index) => {
          const id = option.option_id;
          const label =
            "definition" in option ? option.definition : option.spelling;
          const pair = revealed?.options.find((o) => o.option_id === id);
          const right = option === correct;
          const wrong = !right && option === mistake;
          const pending = !feedback && id === pendingAnswer;
          return (
            <button
              key={id}
              type="button"
              disabled={locked}
              aria-pressed={meaning && !feedback ? selected === id : undefined}
              data-result={right ? "right" : wrong ? "wrong" : undefined}
              onClick={() => onChoose(id)}
              onKeyDown={(event) => {
                const { key, currentTarget } = event;
                const delta =
                  key === "ArrowRight" || key === "ArrowDown"
                    ? 1
                    : key === "ArrowLeft" || key === "ArrowUp"
                      ? -1
                      : 0;
                if (!delta) return;
                event.preventDefault();
                currentTarget.parentElement
                  ?.querySelectorAll("button")
                  [(index + delta + options.length) % options.length]?.focus();
              }}
              className={cn(
                "flex min-h-14 min-w-0 items-center gap-2.5 rounded-[14px] border-2 px-3 py-3 text-left text-[15px] leading-relaxed transition-colors enabled:cursor-pointer enabled:hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary @[534px]:min-h-15 @[534px]:text-base @[636px]:min-h-[70px] @[636px]:gap-3 @[636px]:px-4 @[636px]:py-4",
                right
                  ? "border-success bg-success-muted"
                  : wrong
                    ? "border-danger/60 bg-danger-muted"
                    : feedback
                      ? "border-border text-foreground-muted"
                      : pending
                        ? "border-primary bg-primary-muted"
                        : "border-foreground/15",
                right && !feedback?.is_correct && "border-dashed"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular-nums @[534px]:size-[26px]",
                  right
                    ? "text-success"
                    : wrong
                      ? "text-danger"
                      : pending
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground-muted"
                )}
              >
                {right ? (
                  <Check className="size-6" strokeWidth={2.6} />
                ) : wrong ? (
                  <X className="size-6" strokeWidth={2.6} />
                ) : (
                  index + 1
                )}
              </span>
              {(right || wrong) && (
                <span className="sr-only">
                  {text(
                    right ? "webTask:correct_answer" : "webTask:your_answer"
                  )}
                </span>
              )}
              <span className="min-w-0 wrap-anywhere">
                <span
                  className={cn(!meaning && "tsz-words text-lg font-medium")}
                >
                  {label}
                </span>
                {pair && (
                  <span
                    className={cn(
                      "mt-1 block text-sm",
                      meaning && "tsz-words font-bold",
                      right
                        ? "text-success"
                        : wrong
                          ? "text-danger"
                          : "text-foreground-muted"
                    )}
                  >
                    {meaning ? pair.spelling : pair.definition}
                  </span>
                )}
              </span>
              {"pos_label" in option && option.pos_label && (
                <span className="option-pos">{option.pos_label}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="single-actions mt-4 flex min-h-11 flex-wrap items-center justify-between gap-2 @[534px]:mt-6">
        {feedback ? (
          <>
            {(canExplain || explanation) && (
              <ChoiceToggle expanded={expanded} onChange={setExpanded} />
            )}
            <div className="ml-auto">{continueAction}</div>
          </>
        ) : (
          <>
            <span className="sr-only">
              <kbd className="rounded border border-border bg-muted px-1.5">
                1
              </kbd>
              –
              <kbd className="rounded border border-border bg-muted px-1.5">
                {options.length}
              </kbd>
              {text("webTask:choice_shortcut")}
            </span>
            {onUnsure && (
              <Button
                type="button"
                variant="secondary"
                size="lg"
                className={meaning ? "mr-auto" : "ml-auto"}
                disabled={locked}
                onClick={onUnsure}
              >
                {text("webTask:not_sure")}
              </Button>
            )}
            {meaning && (
              <Button
                className="practice-submit"
                type="button"
                disabled={locked || !selected}
                onClick={onConfirm}
              >
                {text("webTask:confirm_choice")}
              </Button>
            )}
          </>
        )}
      </div>
      {expanded && explanation && (
        <p className="mt-4 border-t border-border pt-4 text-sm leading-6 wrap-anywhere whitespace-pre-line">
          {explanation}
        </p>
      )}
      {readDetails && <ChoiceDetails details={details} />}
      {children}
    </div>
  );
}

function ChoiceExample({
  example
}: {
  example: NonNullable<LearningChoiceExplanation["example"]>;
}) {
  const chars = Array.from(example.text);
  const { highlight_start: start, highlight_end: end } = example;
  return (
    <div className="mt-5 space-y-1 border-t border-border pt-4 wrap-anywhere">
      <p lang="en" className="text-[17px] leading-7">
        {start >= 0 && start < end && end <= chars.length ? (
          <>
            {chars.slice(0, start).join("")}
            <mark className="bg-transparent font-semibold text-success">
              {chars.slice(start, end).join("")}
            </mark>
            {chars.slice(end).join("")}
          </>
        ) : (
          example.text
        )}
      </p>
      <p lang="zh" className="text-sm text-foreground-muted">
        {example.translation}
      </p>
    </div>
  );
}

type ExplanationProps = {
  question: LearningQuestion;
  userId: string;
  runId: string;
  onUnavailable: () => void;
};

function useChoiceExplanation(
  { question, runId, userId, onUnavailable }: ExplanationProps,
  readDetails: boolean
) {
  const options = question.meaning_choice?.options ?? question.options ?? [];
  return useQuery({
    queryKey: ["learning", userId, "choice-explanation", runId, question.id],
    enabled: readDetails,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const result = await api.learning.choiceExplanation(
          runId,
          question.id,
          { signal }
        );
        const ids = new Set(result.options.map((o) => o.option_id));
        if (
          result.question_id !== question.id ||
          ids.size !== result.options.length ||
          ids.size !== options.length ||
          options.some((o) => !ids.has(o.option_id))
        ) {
          throw new Error("Mismatched choice explanation");
        }
        return result;
      } catch (error) {
        if (
          !signal.aborted &&
          error instanceof HttpError &&
          [403, 404].includes(error.status)
        )
          onUnavailable();
        throw error;
      }
    }
  });
}

function ChoiceToggle({
  expanded,
  onChange
}: {
  expanded: boolean;
  onChange: (open: boolean) => void;
}) {
  const text = useWebText(webTask);
  return (
    <Button
      type="button"
      variant="ghost"
      className="-ml-3 min-h-11 px-3 text-foreground-muted @max-[330px]:-ml-2 @max-[330px]:px-2 @max-[330px]:[&_svg]:hidden"
      aria-expanded={expanded}
      onClick={() => onChange(!expanded)}
    >
      <BookOpen aria-hidden className="size-4" />
      {text(expanded ? "webTask:hide_explanation" : "webTask:show_explanation")}
      <ChevronDown
        aria-hidden
        className={cn("size-4", expanded && "rotate-180")}
      />
    </Button>
  );
}

function ChoiceDetails({
  details
}: {
  details: ReturnType<typeof useChoiceExplanation>;
}) {
  const text = useWebText(webTask);
  const revealed = details.isSuccess ? details.data : undefined;
  return (
    <>
      {details.isPending && (
        <p role="status" className="mt-4 text-sm text-foreground-muted">
          {text("webTask:loading_explanation")}
        </p>
      )}
      {details.isError && (
        <p
          role="alert"
          className="mt-4 flex items-center gap-2 text-sm text-danger"
        >
          {text("webTask:explanation_failed")}
          <Button
            type="button"
            variant="link"
            onClick={() => void details.refetch()}
          >
            {text("webTask:retry")}
          </Button>
        </p>
      )}
      {revealed?.example && <ChoiceExample example={revealed.example} />}
    </>
  );
}

export function ChoiceHistoryExplanation(props: ExplanationProps) {
  const [expanded, setExpanded] = useState(false);
  const details = useChoiceExplanation(props, expanded);
  return (
    <>
      <ChoiceToggle expanded={expanded} onChange={setExpanded} />
      {expanded && (
        <>
          {details.isSuccess && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm wrap-anywhere">
              {details.data.options.map((pair) => (
                <div key={pair.option_id} className="contents">
                  <dt lang="en" className="font-semibold">
                    {pair.spelling}
                  </dt>
                  <dd>{pair.definition}</dd>
                </div>
              ))}
            </dl>
          )}
          <ChoiceDetails details={details} />
        </>
      )}
    </>
  );
}
