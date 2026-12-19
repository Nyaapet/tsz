"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button, Input } from "@tsz/ui/components";
import { HttpError } from "@tsz/api-client";

import { DictationAudio, DictationPrompt } from "./DictationPrompt";
import { SpellingPart } from "./SpellingPart";
import { randomUuid } from "@tsz/shared";
import type { LearningTranslationAction, SkillRemedy } from "@tsz/types";
import { api } from "@/lib/request";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { AnswerDetails } from "./AnswerDetails";
import {
  ChoiceAnswerField,
  HighlightedUsage,
  choiceInstruction
} from "./ChoiceAnswerField";
import { TranslationDetails, TranslationQuestion } from "./TranslationQuestion";

type RemedyIntent = {
  key: string;
  remedyId?: string;
  value?: string | LearningTranslationAction;
};

function sendRemedy(runId: string, { key, remedyId, value }: RemedyIntent) {
  if (value === undefined) return api.learning.nextRemedy(runId, key);
  if (!remedyId) throw new Error("Missing correction identity");
  return typeof value === "string"
    ? api.learning.answerRemedy(runId, remedyId, {
        idempotency_key: key,
        answer: value
      })
    : api.learning.translateRemedy(runId, remedyId, {
        idempotency_key: key,
        ...value
      });
}

export function RemedyPractice({
  accent = "uk",
  onPractising,
  runId,
  refresh,
  corrected,
  remaining,
  total
}: {
  accent?: "uk" | "us";
  onPractising?: (open: boolean) => void;
  runId: string;
  refresh: () => void;
  corrected: number;
  remaining: number;
  total: number;
}) {
  const t = useWebText(webTask);

  const [message, setMessage] = useState("");
  const [view, setView] = useState<SkillRemedy>();
  const [answer, setAnswer] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<RemedyIntent | null>(null);
  const active = useRef(false);
  async function submit(value?: string | LearningTranslationAction) {
    if (active.current) return;
    active.current = true;
    const intent =
      value === undefined && request.current
        ? request.current
        : { key: randomUuid(), remedyId: view?.remedy_id ?? undefined, value };
    request.current = intent;
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      const next = await sendRemedy(runId, intent);
      onPractising?.(next.status === "ready" && !!next.question);
      setView(next);
      setAnswer("");
      setSelected([]);
      if (next.question?.translation?.stage !== "checking")
        request.current = null;
      if (next.status === "answered") refresh();
    } catch (error) {
      if (
        error instanceof HttpError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408
      ) {
        request.current = null;
        setMessage(error.message);
        if ([403, 404, 409].includes(error.status)) {
          setView(undefined);
          setAnswer("");
          setSelected([]);
          onPractising?.(false);
          refresh();
        }
      } else {
        setFailed(true);
      }
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  const finished =
    view?.status === "finished" || corrected >= total || remaining === 0;
  const q = !finished && view?.status === "ready" ? view.question : undefined;
  const choice = q?.meaning_choice;
  const multi = q?.multi_select;
  const usage = multi ?? choice?.usage;

  const submitted = view?.status === "answered" ? view.question : undefined;
  const [heard, setHeard] = useState<string>();
  const dictation = q?.skill_kind === "dictation";
  const waitingForAudio = dictation && heard !== view?.remedy_id;
  const canSubmit = multi
    ? selected.length > 0
    : !waitingForAudio && !!answer.trim();
  useEffect(() => {
    if (finished && view?.status === "ready") onPractising?.(false);
  }, [finished, onPractising, view?.status]);

  // Re-read a pending assessment by its original key, without claiming another correction.
  const poll = useEffectEvent(() => void submit());
  useEffect(() => {
    if (q?.translation?.stage !== "checking" || busy || failed || message)
      return;
    const timer = window.setTimeout(poll, 1500);
    return () => window.clearTimeout(timer);
  }, [q, busy, failed, message]);

  return (
    <div className="space-y-3">
      <div role="status" className="text-sm text-foreground-muted">
        {view?.status === "answered" && (
          <strong className="mr-3">
            {t(
              view.is_correct === null
                ? "webTask:translation_uncertain"
                : view.is_correct
                  ? "webTask:skill_corrected"
                  : "webTask:incorrect"
            )}
          </strong>
        )}
        {!finished && view?.status === "cooldown"
          ? t("webTask:skill_cooldown")
          : finished
            ? t("webTask:skill_remedy_done")
            : null}
      </div>
      {submitted?.translation ? (
        <div className="space-y-2">
          <p>{submitted.translation.clues[0]?.text}</p>
          <TranslationDetails question={submitted.translation} skillPractice />
        </div>
      ) : (
        submitted?.feedback && <AnswerDetails question={submitted} />
      )}
      {!finished && !q?.translation && message && (
        <div role="alert">{message}</div>
      )}
      {q?.translation ? (
        <TranslationQuestion
          key={`${q.id}:${q.translation.stage}`}
          question={q.translation}
          skillPractice
          busy={busy}
          retrySubmission={failed}
          error={failed ? t("webTask:skill_retry") : message}
          continueLabel={t("webTask:continue_practice")}
          continueRef={null}
          onAction={(action) => void submit(action)}
          onContinue={() => void submit()}
        />
      ) : !finished && failed ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          {t("webTask:skill_retry")}
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            {t("webTask:retry_original_request")}
          </Button>
        </div>
      ) : q ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit)
              void submit(
                multi ? JSON.stringify([...selected].sort()) : answer
              );
          }}
        >
          <p className="text-sm text-foreground-muted">
            {t(
              dictation
                ? "webTask:dictation_instruction"
                : choice || multi
                  ? choiceInstruction(q)
                  : q.form_spelling
                    ? "webTask:spell_base_form"
                    : "webTask:skill_spell"
            )}{" "}
            {!dictation && <SpellingPart code={q.prompt?.part_of_speech} />}
          </p>
          <div className="text-xl font-semibold wrap-anywhere">
            {dictation ? (
              <DictationPrompt text={q.prompt?.definition ?? ""} />
            ) : usage ? (
              <HighlightedUsage question={usage} />
            ) : (
              (choice?.spelling ?? q.prompt?.definition)
            )}
          </div>
          {dictation && q.content_available && (
            <DictationAudio
              key={view?.remedy_id}
              runId={runId}
              questionId={q.id}
              accent={accent}
              onHeard={() => setHeard(view?.remedy_id ?? undefined)}
              autoplay
            />
          )}
          {multi ? (
            <ChoiceAnswerField
              embedded
              question={q}
              value={selected}
              disabled={busy}
              onChange={(id) =>
                setSelected((old) =>
                  old.includes(id) ? old.filter((v) => v !== id) : [...old, id]
                )
              }
            />
          ) : choice ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {choice.options.map((o) => (
                <Button
                  type="button"
                  key={o.option_id}
                  variant="outline"
                  className="h-auto whitespace-normal"
                  disabled={busy}
                  onClick={() => void submit(o.option_id)}
                >
                  {o.definition} {o.pos_label}
                </Button>
              ))}
            </div>
          ) : (
            <Input
              aria-label={t("webTask:spelling")}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={busy}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              maxLength={200}
            />
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              type="button"
              variant="link"
              disabled={busy || waitingForAudio}
              onClick={() => void submit("不确定")}
            >
              {t("webTask:not_sure")}
            </Button>
            {!choice && (
              <Button type="submit" disabled={busy || !canSubmit}>
                {t("webTask:submit_answer")}
              </Button>
            )}
          </div>
        </form>
      ) : (
        !finished && (
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            {t(view ? "webTask:continue_practice" : "webTask:skill_remedies")}
          </Button>
        )
      )}
    </div>
  );
}
