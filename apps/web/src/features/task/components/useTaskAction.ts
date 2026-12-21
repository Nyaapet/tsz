import { StartWaitCancelled, usePlanStart } from "./usePlanStart";
import { rejectedLearningIntent, sendLearningIntent } from "./learningIntent";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { HttpError } from "@tsz/api-client";
import { randomUuid } from "@tsz/shared";
import type { StartLearningRun, StudyTask } from "@tsz/types";
import { recordingRun } from "@/lib/site";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import { localText, webErrorText } from "@/i18n/catalog";
import { webTask } from "@/i18n/messages/task";
export function learningError(error: unknown) {
  if (error instanceof HttpError && error.status === 404)
    return localText(
      webTask,
      "webTask:learning_is_not_ready_or_the_record_does_not_exist_try_again_later"
    );
  return webErrorText(
    error,
    localText(webTask, "webTask:request_failed_try_again")
  );
}
export function useOperation(userId: string) {
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    return () => c.abort();
  }, []);
  return {
    options: () => ({ signal: controller.current?.signal }),
    current: () =>
      !controller.current?.signal.aborted &&
      useUserStore.getState().user?.id === userId
  };
}

export function useTaskAction(userId: string, origin?: "home" | "tasks") {
  const router = useRouter();
  const op = useOperation(userId);
  const pending = useRef(new Map<string, string>());
  const running = useRef(false);
  const { start, waiting } = usePlanStart(userId, op.current);
  const launch = async (
    task: Pick<StudyTask, "id" | "revision" | "legacy" | "run_id">
  ) => {
    if (running.current || !op.current()) return;
    running.current = true;
    // The same action hook can start different tasks. Only replay an exact
    // operation in this tab, even when navigation interrupted the response.
    const key = JSON.stringify([
      "tsz:learning:start",
      userId,
      task.legacy,
      task.id,
      task.revision,
      task.run_id
    ]);
    try {
      const intent: StartLearningRun = {
        idempotency_key: pending.current.get(key) ?? randomUuid(),
        expected_revision: task.revision,
        after_run_id: task.run_id
      };
      const run = await sendLearningIntent(
        userId,
        task.legacy ? "legacy:" + task.id : "start:" + task.id,
        intent,
        op.current,
        (body) => {
          pending.current.set(key, body.idempotency_key);
          return task.legacy
            ? api.learning.start(task.id, body, op.options())
            : start(task.id, body, {
                ...op.options(),
                fromPracticeRun: recordingRun.test(window.location.pathname)
              });
        }
      );
      pending.current.delete(key);
      if (op.current())
        router.push(
          "/student/practice/" + run.id + (origin ? "?from=" + origin : "")
        );
    } catch (e) {
      if (e instanceof StartWaitCancelled) return;
      if (rejectedLearningIntent(e)) pending.current.delete(key);
      throw e;
    } finally {
      running.current = false;
    }
  };
  return { launch, waiting };
}
