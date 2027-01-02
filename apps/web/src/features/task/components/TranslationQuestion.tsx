"use client";

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type Ref
} from "react";
import { createPortal } from "react-dom";
import { Check, X, TriangleAlert } from "@/icons";
import type {
  LearningTranslationAction,
  LearningTranslationQuestion,
  TranslationAssessment
} from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { usePracticeViewport } from "./usePracticeViewport";
import { useReloadProtection } from "@tsz/shared/recovery";
import { cn } from "@nyaapet/ui/lib/cn";
import {
  PracticeStageAction,
  PracticeStagePrompt
} from "@/features/practice/components/PracticeStage";
import { partsOfSpeech } from "@/features/practice/parts-of-speech";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";

export function translationMeaning(
  question: LearningTranslationQuestion,
  skillPractice = false
) {
  if (!question.first_answer && question.stage === "complete")
    return skillPractice ? "missed" : "skipped";
  return question.first_assessment?.meaning ?? "uncertain";
}

export const translationVerdicts = {
  correct: "webTask:translation_correct",
  needs_work: "webTask:translation_needs_work",
  uncertain: "webTask:translation_uncertain",
  missed: "webTask:skill_translation_missed",
  skipped: "webTask:translation_skipped"
} as const;

function normalizedAnswer(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function usedTarget(assessment?: TranslationAssessment) {
  return (
    assessment?.meaning === "correct" && assessment.target_usage === "correct"
  );
}

export function TranslationDetails({
  question,
  skillPractice = false,
  compact = false,
  showVerdict = true
}: {
  question: LearningTranslationQuestion;
  skillPractice?: boolean;
  compact?: boolean;
  showVerdict?: boolean;
}) {
  const uiText = useWebText(webTask);
  const meaning = translationMeaning(question, skillPractice);
  const first = question.first_assessment;
  const rewrite = question.rewrite_assessment;
  const shownAnswer = question.rewrite_answer ?? question.first_answer;
  const referenceMatches = (value: string | undefined) =>
    value !== undefined &&
    question.reference !== undefined &&
    normalizedAnswer(value) === normalizedAnswer(question.reference);
  return (
    <div className="space-y-3 wrap-anywhere text-sm leading-6">
      {showVerdict && (
        <p
          className={cn(
            "font-semibold",
            meaning === "correct" && "text-success",
            (meaning === "needs_work" || meaning === "missed") && "text-danger"
          )}
        >
          {uiText(translationVerdicts[meaning])}
        </p>
      )}
      {first?.comment && <p>{first.comment}</p>}
      {(!compact || question.rewrite_answer) &&
        question.stage !== "rewrite" &&
        question.first_answer && (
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
      {skillPractice &&
        first?.meaning === "correct" &&
        first.target_usage !== "correct" && (
          <p>
            {uiText(
              first.target_usage === "needs_work"
                ? "webTask:skill_usage_missing"
                : "webTask:skill_usage_uncertain"
            )}
          </p>
        )}
      {question.rewrite_answer && (
        <div>
          {!compact && !referenceMatches(question.rewrite_answer) && (
            <p className="text-foreground-muted">
              {uiText("webTask:translation_rewritten")}
              <span lang="en" className="font-medium text-foreground">
                {question.rewrite_answer}
              </span>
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
      {!compact &&
        question.reference &&
        (!referenceMatches(shownAnswer) || question.rewrite_answer) && (
          <div className="border-t border-border/60 pt-3">
            <p className="text-foreground-muted">
              {uiText(
                referenceMatches(question.rewrite_answer)
                  ? "webTask:translation_matches_reference"
                  : "webTask:translation_reference"
              )}
            </p>
            <p lang="en" className="text-base font-medium">
              {question.reference}
            </p>
          </div>
        )}
      {question.stage === "complete" && question.clues.length > 1 && (
        <div className="space-y-1 border-t border-border/60 pt-3" lang="zh">
          {question.clues.slice(1).map((clue) => (
            <p key={`${clue.style}:${clue.text}`}>
              <span className="mr-2 text-xs text-foreground-muted">
                {uiText(`webTask:${clue.style}`)}
              </span>
              <span>{clue.text}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function TranslationQuestion({
  mayLeaveRef,
  question,
  busy,
  retrySubmission,
  skillPractice = false,
  deferFeedback = false,
  error,
  continueLabel,
  continueRef,
  onAction,
  onContinue
}: {
  mayLeaveRef?: Ref<() => boolean>;
  question: LearningTranslationQuestion;
  busy: boolean;
  retrySubmission: boolean;
  skillPractice?: boolean;
  deferFeedback?: boolean;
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
  const styles = [
    "word_for_word",
    "balanced_fluency",
    "adapted_creation"
  ] as const;
  const clue = clues[0];
  const submitted = question.rewrite_answer ?? question.first_answer;
  const verdict = (
    question.rewrite_answer
      ? question.rewrite_assessment
      : question.first_assessment
  )?.meaning;
  const rewrite = stage === "rewrite";
  const initialAnswer = rewrite ? (question.first_answer ?? "") : "";
  const [draft, setDraft] = useState(initialAnswer);
  const [showOriginal, setShowOriginal] = useState(false);
  const changed = normalizedAnswer(draft) !== normalizedAnswer(initialAnswer);
  const canSubmit = changed && !!draft.trim() && !busy && !retrySubmission;
  const [showPasteWarning, setShowPasteWarning] = useState(false);
  const pasteWarningTimeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pasteWarningTimeout.current), []);
  const editable = stage === "answer" || rewrite;
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const composing = usePracticeViewport(
    formRef,
    editable ? stage : undefined,
    "sentence"
  );
  const dirty = editable && draft !== initialAnswer;
  useImperativeHandle(
    mayLeaveRef,
    () => () => {
      if (busy) return false;
      if (retrySubmission)
        return window.confirm(uiText("webTask:leave_unconfirmed"));
      if (!dirty || window.confirm(uiText("webTask:leave_spelling")))
        return true;
      inputRef.current?.focus({ preventScroll: true });
      return false;
    },
    [busy, dirty, retrySubmission, uiText]
  );
  useReloadProtection(
    "translation-answer",
    retrySubmission
      ? "dirty"
      : busy && editable
        ? "saving"
        : dirty
          ? "dirty"
          : "clean"
  );
  const pos = partsOfSpeech.find((tag) => tag === part_of_speech);
  const target =
    target_word &&
    (pos
      ? uiText("webTask:translation_try_pos", {
          v0: target_word,
          v1: posText(`webFollowAlong:${pos}`).toLowerCase()
        })
      : uiText("webTask:translation_try_word", { v0: target_word }));
  const [confirmReveal, setConfirmReveal] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  function reveal() {
    setConfirmReveal(false);
    onAction({ action: "reveal" });
  }
  return (
    <form
      ref={formRef}
      className="sentence-practice any-pointer-coarse:[&_button]:min-h-11"
      onSubmit={(event) => {
        event.preventDefault();
        if (editable && canSubmit && !composing.current) {
          onAction({ action: rewrite ? "rewrite" : "submit", answer: draft });
        }
      }}
    >
      <PracticeStagePrompt className="min-w-0 space-y-3 px-4 py-4 sm:px-7 sm:py-6 landscape:min-[960px]:self-center">
        <h1>{uiText("webTask:translation_prompt")}</h1>
        {clue && (
          <ul data-practice-clue="">
            <li>
              {styles.includes(clue.style) && (
                <span data-style={clue.style}>
                  {uiText(`webTask:${clue.style}`)}
                </span>
              )}
              <span>{clue.text}</span>
            </li>
          </ul>
        )}
        <p className="sentence-instruction">
          {uiText("webTask:sentence_instruction")}
        </p>
        {rewrite && (
          <div
            aria-live="polite"
            className="space-y-2 border-t border-border/60 pt-3"
          >
            <TranslationDetails question={question} />
            {target && (
              <p className="font-medium wrap-anywhere text-primary">{target}</p>
            )}
          </div>
        )}
      </PracticeStagePrompt>
      <PracticeStageAction className="min-w-0 space-y-3 px-4 py-4 sm:px-7 sm:py-6 landscape:min-[960px]:border-t-0 landscape:min-[960px]:border-l">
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
          (stage === "review" || stage === "complete") && (
            <div aria-live="polite">
              {submitted && (
                <div className="sentence-result">
                  <strong>{uiText("webTask:write_sentence")}</strong>
                  <div>
                    <p lang="en">{submitted}</p>
                    {verdict === "correct" ? (
                      <Check aria-hidden />
                    ) : verdict === "needs_work" ? (
                      <X aria-hidden />
                    ) : null}
                  </div>
                  {question.reference &&
                    normalizedAnswer(question.reference) !==
                      normalizedAnswer(submitted) && (
                      <p>
                        {uiText("webTask:correct_answer")}{" "}
                        <b lang="en">{question.reference}</b>{" "}
                        <Check aria-hidden />
                      </p>
                    )}
                </div>
              )}
              <TranslationDetails
                question={question}
                compact={!!submitted}
                skillPractice={skillPractice}
              />
            </div>
          )
        )}
        {editable && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm font-medium">
              {!rewrite && (
                <strong className="text-lg">
                  {uiText("webTask:write_sentence")}
                </strong>
              )}
              <label
                className={rewrite ? undefined : "sr-only"}
                htmlFor={inputId}
              >
                {uiText(
                  rewrite
                    ? "webTask:translation_rewrite_answer"
                    : "webTask:translation_answer"
                )}
              </label>
              {initialAnswer && (
                <button
                  type="button"
                  className="min-h-11 py-2 text-primary hover:underline"
                  aria-expanded={showOriginal}
                  aria-controls={`${inputId}-original`}
                  onClick={() => setShowOriginal(!showOriginal)}
                >
                  {uiText(
                    showOriginal
                      ? "webTask:translation_hide_original"
                      : "webTask:translation_original"
                  )}
                </button>
              )}
            </div>
            {showOriginal && (
              <p
                data-original-answer=""
                id={`${inputId}-original`}
                lang="en"
                className="wrap-anywhere text-sm leading-6 text-foreground-muted"
              >
                {initialAnswer}
              </p>
            )}
            <textarea
              data-sentence-input=""
              ref={inputRef}
              id={inputId}
              aria-describedby={
                rewrite && !changed ? `${inputId}-hint` : undefined
              }
              lang="en"
              rows={3}
              maxLength={600}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={(event) => {
                if (!event.clipboardData.getData("text/plain")) return;

                window.clearTimeout(pasteWarningTimeout.current);
                setShowPasteWarning(true);
                pasteWarningTimeout.current = window.setTimeout(
                  () => setShowPasteWarning(false),
                  4000
                );
              }}
              onKeyDown={(event) => {
                if (event.altKey || event.shiftKey) return;

                const key = event.key.toLowerCase();
                const copyShortcut =
                  (key === "c" && (event.metaKey || event.ctrlKey)) ||
                  (key === "insert" && event.ctrlKey);
                if (copyShortcut) event.preventDefault();
              }}
              disabled={busy || retrySubmission}
              autoComplete="off"
              className="block min-h-24 w-full resize-y rounded-2xl border border-border bg-surface px-4 py-3 text-base leading-6 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-70"
            />
            {rewrite && (
              <p
                id={`${inputId}-hint`}
                className={cn(
                  "text-xs text-foreground-muted",
                  changed && "invisible"
                )}
              >
                {uiText("webTask:translation_unchanged")}
              </p>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div
          data-sentence-actions=""
          className="flex flex-wrap items-center justify-end gap-2 [&_button]:h-auto [&_button]:whitespace-normal"
        >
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
                className="mr-auto px-2"
                onClick={() => {
                  if (editable && changed && draft.trim())
                    setConfirmReveal(true);
                  else reveal();
                }}
              >
                {uiText(
                  deferFeedback
                    ? "webTask:translation_skip_action"
                    : rewrite
                      ? "webTask:translation_end_rewrite"
                      : stage === "answer"
                        ? skillPractice
                          ? "webTask:skill_translation_unsure"
                          : "webTask:translation_skip"
                        : "webTask:translation_show_reference"
                )}
              </Button>
              {retrySubmission ? (
                <Button
                  ref={retryRef}
                  type="button"
                  disabled={busy}
                  onClick={() => onAction()}
                >
                  {uiText("webTask:retry_original_answer")}
                </Button>
              ) : editable ? (
                <Button type="submit" disabled={!canSubmit}>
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
      {confirmReveal && (
        <LibraryDialog
          title={uiText(
            rewrite
              ? "webTask:translation_end_title"
              : skillPractice
                ? "webTask:skill_translation_unsure_title"
                : "webTask:translation_skip_title"
          )}
          className="max-w-sm"
          initialFocusRef={cancelRef}
          returnFocusRef={retrySubmission ? retryRef : inputRef}
          onClose={() => setConfirmReveal(false)}
        >
          <p className="text-sm leading-6">
            {uiText(
              deferFeedback
                ? "webTask:adaptive_translation_discard"
                : rewrite
                  ? "webTask:translation_discard_rewrite"
                  : skillPractice
                    ? "webTask:skill_translation_discard"
                    : "webTask:translation_discard"
            )}
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              ref={cancelRef}
              type="button"
              variant="outline"
              onClick={() => setConfirmReveal(false)}
            >
              {uiText(
                retrySubmission
                  ? "webTask:cancel"
                  : "webTask:translation_keep_editing"
              )}
            </Button>
            <Button type="button" disabled={busy} onClick={reveal}>
              {uiText(
                rewrite
                  ? "webTask:translation_end_action"
                  : skillPractice
                    ? "webTask:skill_translation_unsure"
                    : "webTask:translation_skip_action"
              )}
            </Button>
          </div>
        </LibraryDialog>
      )}
      {showPasteWarning &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center">
            <div
              role="alert"
              className="flex max-w-sm items-center gap-2 rounded-2xl bg-surface px-4 py-3 text-sm font-medium text-foreground shadow-float"
            >
              <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
              {uiText("webTask:translation_paste_warning")}
            </div>
          </div>,
          document.body
        )}
    </form>
  );
}
