"use client";
import { useRef, useState } from "react";
import { Button, Input } from "@tsz/ui/components";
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
  total
}: {
  onPractising?: (open: boolean) => void;
  runId: string;
  refresh: () => void;
  corrected: number;
  total: number;
}) {
  const t = useWebText(webTask);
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
    } catch {
      setFailed(true);
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  const q = view?.question;
  const choice = q?.meaning_choice;
  const finished = view?.status === "finished" || corrected >= total;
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
        {view?.status === "cooldown"
          ? t("webTask:skill_cooldown")
          : finished
            ? t("webTask:skill_remedy_done")
            : null}
      </div>
      {failed ? (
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
