"use client";

import { useId, useState, type Ref } from "react";
import type {
  LearningTranslationAction,
  LearningTranslationQuestion,
  TranslationAssessment
} from "@tsz/types";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import {
  PracticeStageAction,
  PracticeStagePrompt
} from "@/features/practice/components/PracticeStage";
import { partsOfSpeech } from "@/features/practice/parts-of-speech";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";

export function translationMeaning(question: LearningTranslationQuestion) {
  if (!question.first_answer && question.stage === "complete") return "skipped";
  return question.first_assessment?.meaning ?? "uncertain";
}

export const translationVerdicts = {
  correct: "webTask:translation_correct",
  needs_work: "webTask:translation_needs_work",
  uncertain: "webTask:translation_uncertain",
  skipped: "webTask:translation_skipped"
} as const;

function usedTarget(assessment?: TranslationAssessment) {
  return (
    assessment?.meaning === "correct" && assessment.target_usage === "correct"
  );
}

export function TranslationDetails({
  question,
  showVerdict = true
}: {
  question: LearningTranslationQuestion;
  showVerdict?: boolean;
}) {
  const uiText = useWebText(webTask);
  const meaning = translationMeaning(question);
  const first = question.first_assessment;
  const rewrite = question.rewrite_assessment;
  const shownAnswer = question.rewrite_answer ?? question.first_answer;
  const referenceMatches = (value: string | undefined) =>
    value !== undefined &&
    value.trim().replace(/\s+/g, " ") === question.reference;
  return (
    <div className="space-y-3 wrap-anywhere text-sm leading-6">
      {showVerdict && (
        <p
          className={cn(
            "font-semibold",
            meaning === "correct" && "text-success",
            meaning === "needs_work" && "text-danger"
          )}
        >
          {uiText(translationVerdicts[meaning])}
        </p>
      )}
      {first?.comment && <p>{first.comment}</p>}
      {question.first_answer && (
        <p className="text-foreground-muted">
          {uiText("webTask:your_answer")}
          <span lang="en" className="font-medium text-foreground">
            {question.first_answer}
          </span>
        </p>
      )}
      {usedTarget(first) && (
        <p className="font-medium text-success">
          {uiText("webTask:translation_independent")}
        </p>
      )}
      {question.rewrite_answer && (
        <div>
          {!referenceMatches(question.rewrite_answer) && (
            <p lang="en" className="font-medium">
              {question.rewrite_answer}
            </p>
          )}
          {usedTarget(rewrite) ? (
            <p className="font-medium text-success">
              {uiText("webTask:translation_assisted")}
            </p>
          ) : rewrite?.comment ? (
            <p>{rewrite.comment}</p>
          ) : question.stage === "complete" ? (
            <p>
              {uiText(
                rewrite?.meaning === "needs_work" ||
                  rewrite?.target_usage === "needs_work"
                  ? "webTask:translation_rewrite_needs_work"
                  : "webTask:translation_uncertain"
              )}
            </p>
          ) : null}
        </div>
      )}
      {question.reference &&
        (!referenceMatches(shownAnswer) || question.rewrite_answer) && (
          <div className="border-t border-border/60 pt-3">
            <p className="text-foreground-muted">
              {uiText("webTask:translation_reference")}
            </p>
            <p lang="en" className="text-base font-medium">
              {question.reference}
            </p>
          </div>
        )}
    </div>
  );
}

export function TranslationQuestion({
  question,
  busy,
  retrySubmission,
  error,
  continueLabel,
  continueRef,
  onAction,
  onContinue
}: {
  question: LearningTranslationQuestion;
  busy: boolean;
  retrySubmission: boolean;
  error: string;
  continueLabel: string;
  continueRef: Ref<HTMLButtonElement>;
  onAction: (action?: LearningTranslationAction) => void;
  onContinue: () => void;
}) {
  const uiText = useWebText(webTask);
  const posText = useWebText(webFollowAlong);
  const inputId = useId();
  const { stage, clues, target_word, part_of_speech } = question;
  const rewrite = stage === "rewrite";
  const [draft, setDraft] = useState(
    rewrite ? (question.first_answer ?? "") : ""
  );
  const editable = stage === "answer" || rewrite;
  const [main, ...otherClues] = clues;
  const pos = partsOfSpeech.find((tag) => tag === part_of_speech);
  const target =
    target_word &&
    (pos
      ? uiText("webTask:translation_try_pos", {
          v0: target_word,
          v1: posText(`webFollowAlong:${pos}`).toLowerCase()
        })
      : uiText("webTask:translation_try_word", { v0: target_word }));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (editable && draft.trim() && !busy && !retrySubmission) {
          onAction({ action: rewrite ? "rewrite" : "submit", answer: draft });
        }
      }}
    >
      <PracticeStagePrompt className="space-y-4">
        <h1 className="text-sm font-medium text-foreground-muted">
          {uiText("webTask:translation_prompt")}
        </h1>
        <p className="text-xl font-semibold leading-snug wrap-anywhere sm:text-2xl">
          {main?.text}
        </p>
        {otherClues.length > 0 && (
          <details className="text-sm text-foreground-muted">
            <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-primary">
              {uiText("webTask:translation_more_clues")}
            </summary>
            <ul className="mt-3 space-y-2">
              {otherClues.map((clue) => (
                <li className="wrap-anywhere" key={clue.text}>
                  <span className="mr-2 text-xs">
                    {uiText(`webTask:translation_${clue.style}`)}
                  </span>
                  <span className="text-foreground">{clue.text}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </PracticeStagePrompt>
      <PracticeStageAction className="space-y-4">
        {stage === "checking" ? (
          <div
            role="status"
            className="space-y-2 text-sm text-foreground-muted"
          >
            <p>{uiText("webTask:translation_checking")}</p>
            <p lang="en" className="wrap-anywhere">
              {question.rewrite_answer ?? question.first_answer}
            </p>
          </div>
        ) : (
          (rewrite || stage === "review" || stage === "complete") && (
            <div aria-live="polite">
              <TranslationDetails question={question} />
            </div>
          )
        )}
        {editable && (
          <div className="space-y-2">
            {rewrite && target && (
              <p className="font-medium text-primary">{target}</p>
            )}
            <label className="block text-sm font-medium" htmlFor={inputId}>
              {uiText(
                rewrite
                  ? "webTask:translation_rewrite_answer"
                  : "webTask:translation_answer"
              )}
            </label>
            <textarea
              id={inputId}
              lang="en"
              rows={3}
              maxLength={600}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={busy || retrySubmission}
              autoComplete="off"
              className="block min-h-24 w-full resize-y rounded-2xl border border-border bg-surface px-4 py-3 text-base leading-6 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-70"
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {stage === "complete" ? (
            <Button
              ref={continueRef}
              type="button"
              disabled={busy}
              onClick={onContinue}
            >
              {continueLabel}
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => onAction({ action: "reveal" })}
              >
                {uiText(
                  stage === "answer" && !retrySubmission
                    ? "webTask:not_sure"
                    : "webTask:translation_show_reference"
                )}
              </Button>
              {retrySubmission ? (
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction()}
                >
                  {uiText("webTask:retry_original_answer")}
                </Button>
              ) : editable ? (
                <Button type="submit" disabled={busy || !draft.trim()}>
                  {uiText(
                    busy
                      ? "webTask:translation_checking"
                      : rewrite
                        ? "webTask:translation_submit_rewrite"
                        : "webTask:submit_answer"
                  )}
                </Button>
              ) : null}
              {!retrySubmission && question.can_retry && (
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction({ action: "retry" })}
                >
                  {uiText("webTask:translation_retry_assessment")}
                </Button>
              )}
            </>
          )}
        </div>
      </PracticeStageAction>
    </form>
  );
}
