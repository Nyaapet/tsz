import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import type {
  LearningRun,
  LearningQuestionPage,
  StartLearningRun
} from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { hasPracticeDocumentPolicy } from "@/lib/site";
import { api } from "@/lib/request";

export class StartWaitCancelled extends Error {}

export function isStartBusy(error: unknown): error is HttpError {
  return (
    error instanceof HttpError &&
    error.status === 429 &&
    error.code === "learning_start_busy"
  );
}

// Charge the whole request and navigation against the server's remaining
// time. Leave a second for rendering near the business-day boundary.
function runReuseDeadline(run: LearningRun, sentAt: number) {
  const lifetime =
    run.expires_at == null
      ? 10000
      : Date.parse(run.expires_at) - Date.parse(run.server_time) - 1000;
  return sentAt + Math.min(10000, lifetime);
}

type FirstPage = {
  run: LearningRun;
  questions: LearningQuestionPage;
  reuseUntil: number;
};
const firstPageKey = (userId: string, id: string) => [
  "learning",
  userId,
  "start",
  id
];

export function useFirstPage(userId: string, id: string) {
  const client = useQueryClient();
  // Only the immediate navigation may skip the normal server reads. Never
  // overwrite an existing run (e.g. following an idempotent replay).
  const [page] = useState(() => {
    const entry = client.getQueryState<FirstPage>(firstPageKey(userId, id));
    if (
      !entry?.data ||
      entry.isInvalidated ||
      !(Date.now() < entry.data.reuseUntil) ||
      client.getQueryState(["learning", userId, "run", id]) ||
      client.getQueryState(["learning", userId, "questions", id, 1])
    )
      return;
    return entry.data;
  });
  useEffect(() => {
    client.removeQueries({ queryKey: firstPageKey(userId, id), exact: true });
  }, [client, userId, id]);
  return page;
}

export function usePlanStart(userId: string, current: () => boolean) {
  const client = useQueryClient();
  const [cancel, setCancel] = useState<(() => void) | null>(null);
  const t = useWebText(webTask);

  async function start(
    id: string,
    body: StartLearningRun,
    {
      signal,
      fromPracticeRun = false
    }: { signal?: AbortSignal; fromPracticeRun?: boolean }
  ) {
    const includeInitialQuestions =
      !hasPracticeDocumentPolicy() || fromPracticeRun;
    let remaining = 10000;
    for (let retry = 0; ; retry++) {
      if (!current() || signal?.aborted) throw new StartWaitCancelled();
      try {
        const sentAt = Date.now();
        const { initial_questions: questions, ...run } =
          await api.learningPlans.start(id, body, {
            signal,
            includeInitialQuestions,
            preferFirstWindow: includeInitialQuestions
          });
        if (
          includeInitialQuestions &&
          current() &&
          !signal?.aborted &&
          run.task_id === id &&
          run.state === "active" &&
          run.answered_count === 0 &&
          questions?.pagination.page === 1 &&
          (questions.pagination.page_size === 50 ||
            (questions.pagination.page_size === 2 &&
              run.practice_mode === "mastery_v1" &&
              [
                "choice_zh_to_en",
                "choice_en_to_zh",
                "spelling_zh_to_en"
              ].includes(run.question_type) &&
              !run.translation_summary &&
              run.target_count > 2 &&
              questions.pagination.total === run.target_count &&
              questions.items.length === 2 &&
              questions.items.every(
                (item, i) =>
                  item.position === i &&
                  !item.answered &&
                  item.content_available
              ))) &&
          questions.items.some((q) => q.content_available && !q.answered)
        ) {
          const reuseUntil = runReuseDeadline(run, sentAt);
          if (Date.now() < reuseUntil)
            client.setQueryData<FirstPage>(firstPageKey(userId, run.id), {
              run,
              questions,
              reuseUntil
            });
        }
        return run;
      } catch (error) {
        if (
          !isStartBusy(error) ||
          !error.retryAfterSeconds ||
          retry >= 3 ||
          !current() ||
          signal?.aborted
        )
          throw error;
        const delay =
          error.retryAfterSeconds * 1000 +
          Math.floor(Math.random() * 1000 * 2 ** retry);
        if (delay > remaining) throw error;
        remaining -= delay;
        await new Promise<void>((resolve, reject) => {
          function finish() {
            clearTimeout(timer);
            signal?.removeEventListener("abort", stop);
            setCancel(null);
          }
          function stop() {
            finish();
            reject(new StartWaitCancelled());
          }
          const timer = setTimeout(() => {
            finish();
            resolve();
          }, delay);
          signal?.addEventListener("abort", stop, { once: true });
          setCancel(() => stop);
        });
      }
    }
  }
  const waiting = cancel && (
    <div className="flex flex-wrap items-center gap-2 text-sm text-foreground-muted">
      <span role="status">{t("webTask:start_wait")}</span>
      <Button type="button" variant="outline" onClick={cancel}>
        {t("webTask:cancel_wait")}
      </Button>
    </div>
  );
  return { start, waiting };
}
