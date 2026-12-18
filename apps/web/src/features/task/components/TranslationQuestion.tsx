"use client";

import { useEffect, useId, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";
import type {
  LearningTranslationAction,
  LearningTranslationQuestion,
  TranslationAssessment
} from "@tsz/types";
import { Button } from "@tsz/ui/components";
import { useReloadProtection } from "@tsz/shared/recovery";
import { cn } from "@tsz/ui/lib/cn";
import {
  PracticeStageAction,
  PracticeStagePrompt
} from "@/features/practice/components/PracticeStage";
import { partsOfSpeech } from "@/features/practice/parts-of-speech";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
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
    question.reference !== undefined &&
    normalizedAnswer(value) === normalizedAnswer(question.reference);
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
      {question.stage !== "rewrite" && question.first_answer && (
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
      {question.reference &&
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
    </div>
  );
}

export function TranslationQuestion({
  question,
  busy,
  retrySubmission,
  deferFeedback = false,
  error,
  continueLabel,
  continueRef,
  onAction,
  onContinue
}: {
  question: LearningTranslationQuestion;
  busy: boolean;
  retrySubmission: boolean;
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
  const actionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const form = formRef.current;
    const input = inputRef.current;
    const actions = actionsRef.current;
    if (!editable || !viewport || !form || !input || !actions) return;

    const nav = form.closest("main")?.previousElementSibling?.firstElementChild;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (
          document.activeElement !== input ||
          viewport.scale !== 1 ||
          window.innerHeight - viewport.height < 100
        )
          return;

        // Safari may include document scrolling in offsetTop. Compare with
        // client rects in the same coordinate space instead.
        const offset = Math.max(0, viewport.pageTop - window.scrollY);
        const top =
          Math.max(offset, nav?.getBoundingClientRect().bottom ?? 0) + 8;
        const bottom = offset + viewport.height - 8;
        const inputTop = input.getBoundingClientRect().top;
        const actionsBottom = actions.getBoundingClientRect().bottom;
        const delta = Math.min(
          inputTop - top,
          Math.max(0, actionsBottom - bottom)
        );
        if (Math.abs(delta) > 1)
          window.scrollBy({ top: delta, behavior: "instant" });
      });
    };
    input.addEventListener("focus", schedule);
    // Let learners scroll back to the prompt until they resume editing.
    input.addEventListener("input", schedule);
    viewport.addEventListener("resize", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      input.removeEventListener("focus", schedule);
      input.removeEventListener("input", schedule);
      viewport.removeEventListener("resize", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [editable]);
  useReloadProtection(
    "translation-answer",
    retrySubmission
      ? "dirty"
      : busy && editable
        ? "saving"
        : editable && draft !== initialAnswer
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
      className="landscape:min-[960px]:grid landscape:min-[960px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] any-pointer-coarse:[&_button]:min-h-11"
      onSubmit={(event) => {
        event.preventDefault();
        if (editable && canSubmit) {
          onAction({ action: rewrite ? "rewrite" : "submit", answer: draft });
        }
      }}
    >
      <PracticeStagePrompt className="min-w-0 space-y-3 px-4 py-4 sm:px-7 sm:py-6 landscape:min-[960px]:self-center">
        <h1 className="inline-flex rounded-full bg-primary-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
          {uiText("webTask:translation_prompt")}
        </h1>
        <p className="text-xl font-bold leading-snug tracking-tight wrap-anywhere text-foreground sm:text-2xl">
          {clues[0]?.text}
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
              <TranslationDetails question={question} />
            </div>
          )
        )}
        {editable && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm font-medium">
              <label htmlFor={inputId}>
                {uiText(
                  rewrite
                    ? "webTask:translation_rewrite_answer"
                    : "webTask:translation_answer"
                )}
              </label>
              {initialAnswer && (
                <button
                  type="button"
                  className="-my-2 py-2 text-primary hover:underline"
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
                id={`${inputId}-original`}
                lang="en"
                className="wrap-anywhere text-sm leading-6 text-foreground-muted"
              >
                {initialAnswer}
              </p>
            )}
            <textarea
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
          ref={actionsRef}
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
                        ? "webTask:translation_skip"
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
