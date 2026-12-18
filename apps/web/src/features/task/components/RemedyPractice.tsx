"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@tsz/ui/components";
import { HttpError } from "@tsz/api-client";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";
import { partsOfSpeech } from "@/features/practice/parts-of-speech";
import { randomUuid } from "@tsz/shared";
import type { SkillRemedy } from "@tsz/types";
import { api } from "@/lib/request";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";

export function RemedyPractice({
  onPractising,
  runId,
  refresh,
  corrected,
  remaining,
  total
}: {
  onPractising?: (open: boolean) => void;
  runId: string;
  refresh: () => void;
  corrected: number;
  remaining: number;
  total: number;
}) {
  const t = useWebText(webTask);
  const followText = useWebText(webFollowAlong);
  const [message, setMessage] = useState("");
  const [view, setView] = useState<SkillRemedy>();
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<{ key: string; answer?: string } | null>(null);
  const active = useRef(false);
  async function submit(value?: string) {
    if (active.current) return;
    active.current = true;
    const intent = request.current ?? { key: randomUuid(), answer: value };
    request.current = intent;
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      const next =
        view?.remedy_id && intent.answer !== undefined
          ? await api.learning.answerRemedy(runId, view.remedy_id, {
              idempotency_key: intent.key,
              answer: intent.answer
            })
          : await api.learning.nextRemedy(runId, intent.key);
      onPractising?.(!!next.question);
      setView(next);
      setAnswer("");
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
  const q = finished ? undefined : view?.question;
  const choice = q?.meaning_choice;
  const pos = partsOfSpeech.find((tag) => tag === q?.prompt?.part_of_speech);
  useEffect(() => {
    if (finished && view?.question) onPractising?.(false);
  }, [finished, onPractising, view?.question]);
  return (
    <div className="space-y-3">
      <div role="status" className="text-sm text-foreground-muted">
        {view?.status === "answered" && (
          <strong className="mr-3">
            {t(
              view.is_correct ? "webTask:skill_corrected" : "webTask:incorrect"
            )}
          </strong>
        )}
        {!finished && view?.status === "cooldown"
          ? t("webTask:skill_cooldown")
          : finished
            ? t("webTask:skill_remedy_done")
            : null}
      </div>
      {!finished && message && <div role="alert">{message}</div>}
      {!finished && failed ? (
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
            if (answer.trim()) void submit(answer);
          }}
        >
          {!choice && (
            <p className="text-sm text-foreground-muted">
              {t("webTask:spell_base_form")}{" "}
              <span className="word-part">
                {pos
                  ? followText(`webFollowAlong:${pos}`)
                  : q.prompt?.part_of_speech}
              </span>
            </p>
          )}
          <div className="text-xl font-semibold">
            {choice?.spelling ?? q.prompt?.definition}
          </div>
          {choice ? (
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
                  {o.definition}
                </Button>
              ))}
            </div>
          ) : (
            <div className="flex gap-2">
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
              <Button type="submit" disabled={busy || !answer.trim()}>
                {t("webTask:submit_answer")}
              </Button>
            </div>
          )}
          <Button
            type="button"
            variant="link"
            disabled={busy}
            onClick={() => void submit("不确定")}
          >
            {t("webTask:not_sure")}
          </Button>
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
