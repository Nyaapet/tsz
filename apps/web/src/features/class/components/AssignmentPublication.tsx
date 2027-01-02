"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  useMutation,
  useQueryClient,
  type QueryClient
} from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import { useReloadProtection } from "@tsz/shared/recovery";
import type { AssignmentPublication, ClassTask } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { webClass } from "@/i18n/messages/class";
import { useWebText } from "@/i18n/client";
import { authRuntime } from "@/lib/auth";
import { api } from "@/lib/request";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { PageShell } from "@/features/shell/Page";
import { Problem, httpStatus, useRefresh } from "./classroom-ui";
import { useCurrentSession } from "./shared";

type Pending = {
  userId: string;
  generation: number;
  classId?: string;
  input: AssignmentPublication;
  request: Promise<ClassTask>;
  unknown: boolean;
};
// 教师资格重查可能卸载整页。只在此客户端的当前登录会话中保留尚未查明的发布。
const pending = new WeakMap<QueryClient, Pending>();
export function unresolvedPublication(client: QueryClient, userId: string) {
  const item = pending.get(client);
  return item?.userId === userId &&
    item.generation === authRuntime.tokens.getSessionGeneration()
    ? item
    : undefined;
}
function uncertain(error: unknown, replaying = false) {
  const status = httpStatus(error);
  // 登录检查或限流可先于回执查找，不能据此推断先前超时的请求未提交。
  return (
    !status ||
    status >= 500 ||
    status === 408 ||
    (replaying && [401, 403, 429].includes(status))
  );
}
export function publicationConflict(error: unknown) {
  return (
    error instanceof HttpError &&
    error.status === 409 &&
    error.code === "idempotency_conflict"
  );
}
export function ConflictDialog() {
  const t = useWebText(webClass);
  const router = useRouter();
  const review = () => router.replace("/teacher/tasks");
  return (
    <LibraryDialog title={t("webClass:preview")} onClose={review}>
      <p role="alert" className="mb-4 text-sm text-danger">
        {t("webClass:publication_conflict")}
      </p>
      <Button type="button" onClick={review}>
        {t("webClass:existing_tasks")}
      </Button>
    </LibraryDialog>
  );
}

export function usePublication(
  userId: string,
  classId?: string,
  onPublished?: () => void
) {
  const client = useQueryClient();
  const current = useCurrentSession(userId);
  const generation = authRuntime.tokens.getSessionGeneration();
  const refresh = useRefresh(userId);
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: (submission: AssignmentPublication | Pending) => {
      if ("request" in submission) return submission.request;
      if (
        !current() ||
        generation !== authRuntime.tokens.getSessionGeneration()
      )
        throw new DOMException("Session changed", "AbortError");
      const previous = unresolvedPublication(client, userId);
      if (previous && (!previous.unknown || previous.input !== submission))
        return previous.request;
      const request = api.teacherClasses.publishAssignment(submission);
      const item = {
        userId,
        generation,
        classId,
        input: submission,
        request,
        unknown: false
      };
      pending.set(client, item);
      const clear = () => {
        if (pending.get(client) === item) pending.delete(client);
      };
      void request.then(clear, (error) => {
        if (uncertain(error, !!previous)) item.unknown = true;
        else clear();
      });
      return request;
    },
    onSuccess: (task) => {
      if (
        !current() ||
        generation !== authRuntime.tokens.getSessionGeneration()
      )
        return;
      onPublished?.();
      void refresh();
      router.push(
        "/teacher/tasks/" +
          encodeURIComponent(task.id) +
          (classId && task.classes.some((c) => c.id === classId)
            ? "?class_id=" + encodeURIComponent(classId)
            : "")
      );
    }
  });
  const unknown =
    mutation.isError && unresolvedPublication(client, userId)?.unknown === true;
  const busy = mutation.isPending || mutation.isSuccess;
  useReloadProtection(
    "class-assignment-publish",
    busy || unknown ? "saving" : "clean"
  );
  return { mutation, busy, unknown };
}

export function RecoverPublication({
  item,
  close
}: {
  item: Pending;
  close: () => void;
}) {
  const t = useWebText(webClass);
  const { mutation, unknown } = usePublication(item.userId, item.classId);
  const { mutate } = mutation;
  const observed = useRef(false);
  useEffect(() => {
    if (observed.current) return;
    observed.current = true;
    // 只等待已有回执。新的 POST 必须由老师按下重试，复用原请求与原键。
    mutate(item);
  }, [item, mutate]);
  if (publicationConflict(mutation.error)) return <ConflictDialog />;
  return (
    <PageShell>
      <section className="glass space-y-4 rounded-3xl p-6">
        <h1 className="break-words text-xl font-semibold">{item.input.name}</h1>
        {mutation.isError ? (
          <>
            <Problem error={mutation.error} />
            {unknown ? (
              <Button type="button" onClick={() => mutate(item.input)}>
                {t("webClass:retry")}
              </Button>
            ) : (
              <Button type="button" onClick={close}>
                {t("webClass:change")}
              </Button>
            )}
          </>
        ) : (
          <p role="status">{t("webClass:posting")}</p>
        )}
      </section>
    </PageShell>
  );
}
