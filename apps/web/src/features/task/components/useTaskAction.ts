import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { HttpError } from "@tsz/api-client";
import { randomUuid } from "@tsz/shared";
import type { StartLearningRun, StudyTask } from "@tsz/types";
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
  const intent = useRef<StartLearningRun | null>(null);
  const running = useRef(false);
  return async (
    task: Pick<StudyTask, "id" | "revision" | "legacy" | "run_id">
  ) => {
    if (running.current || !op.current()) return;
    running.current = true;
    try {
      intent.current ??= {
        idempotency_key: randomUuid(),
        expected_revision: task.revision,
        after_run_id: task.run_id
      };
      const run = await (task.legacy ? api.learning : api.learningPlans).start(
        task.id,
        intent.current,
        op.options()
      );
      if (op.current())
        router.push(
          "/student/practice/" + run.id + (origin ? "?from=" + origin : "")
        );
    } catch (e) {
      if (e instanceof HttpError && e.status < 500 && e.status !== 408)
        intent.current = null;
      throw e;
    } finally {
      running.current = false;
    }
  };
}
