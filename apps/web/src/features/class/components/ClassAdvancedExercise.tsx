"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@tsz/ui/components";
import { randomUuid } from "@tsz/shared";
import type {
  FollowAlongQuestion as SpokenQuestion,
  LearningTranslationQuestion,
  SubmitLearningTranslation,
  ClassWork
} from "@tsz/types";
import { FollowAlongQuestion } from "@/features/practice/components/FollowAlongQuestion";
import type { FollowAlongTransport } from "@/features/practice/follow-along";
import { TranslationQuestion } from "@/features/task/components/TranslationQuestion";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { Problem, httpStatus } from "./classroom-ui";

const transport: FollowAlongTransport = {
  audio: (...args) => api.teacherClasses.followAlongAudio(...args),
  assess: (...args) => api.teacherClasses.assessFollowAlong(...args),
  cancel: (...args) => api.teacherClasses.cancelFollowAlong(...args)
};

type Context = {
  work: ClassWork;
  userId: string;
  questionId: string;
  next: () => void;
};

export function ClassSpokenAnswer({
  work,
  userId,
  questionId,
  question,
  next
}: Context & { question: SpokenQuestion }) {
  const t = useWebText(webClass);
  const client = useQueryClient();
  const write = useMutation({
    mutationFn: ({
      attemptId,
      key
    }: {
      attemptId: string | null;
      key: string;
    }) =>
      api.teacherClasses.answer(work.id, {
        question_id: questionId,
        answer: "",
        idempotency_key: key,
        ...(attemptId ? { follow_along_attempt_id: attemptId } : {})
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["class-student", userId] });
      next();
    }
  });
  if ([400, 403, 404, 409, 422].includes(httpStatus(write.error))) {
    return (
      <>
        <Problem error={write.error} />
        <Button type="button" onClick={next}>
          {t("webClass:refresh")}
        </Button>
      </>
    );
  }
  const daily = work.today_total > 0;
  return (
    <FollowAlongQuestion
      runId={work.id}
      question={question}
      handled={daily ? work.today_answered : work.progress.answered}
      total={daily ? work.today_total : work.progress.total}
      transport={transport}
      progressState={
        write.isPending || write.isSuccess
          ? "saving"
          : write.isError
            ? "retry"
            : "idle"
      }
      onRefresh={async (signal) => {
        const latest = await api.teacherClasses.next(work.id, { signal });
        if (
          !signal.aborted &&
          (latest.question?.id !== questionId ||
            !latest.question?.follow_along?.content_available)
        )
          next();
      }}
      onAdvance={(attemptId) => write.mutate({ attemptId, key: randomUuid() })}
      onRetry={() => write.variables && write.mutate(write.variables)}
    />
  );
}

export function ClassTranslationAnswer({
  work,
  userId,
  questionId,
  question,
  next
}: Context & { question: LearningTranslationQuestion }) {
  const t = useWebText(webClass);
  const client = useQueryClient();
  const continueRef = useRef<HTMLButtonElement>(null);
  const queryKey = ["class-translation", userId, work.id, questionId];
  const receipt = useQuery({
    queryKey,
    initialData: { work, question },
    queryFn: ({ signal }) =>
      api.teacherClasses.translation(work.id, questionId, { signal }),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchInterval: (q) =>
      q.state.data?.question.stage === "checking" && !q.state.error
        ? 1200
        : false
  });
  const write = useMutation({
    mutationFn: (input: SubmitLearningTranslation) =>
      api.teacherClasses.submitTranslation(work.id, questionId, input),
    onMutate: () => client.cancelQueries({ queryKey, exact: true }),
    onSuccess: (value) => {
      client.setQueryData(queryKey, value);
      if (value.question.stage === "complete") {
        void client.invalidateQueries({ queryKey: ["class-student", userId] });
      }
    }
  });
  const error = write.error ?? receipt.error;
  if ([403, 404, 409, 422].includes(httpStatus(error)) || receipt.isError) {
    return (
      <>
        <Problem error={error} />
        <Button type="button" onClick={next}>
          {t("webClass:refresh")}
        </Button>
      </>
    );
  }
  const state = receipt.data.question;
  return (
    <TranslationQuestion
      key={state.stage}
      question={state}
      busy={write.isPending}
      retrySubmission={write.isError}
      error={error ? t("webClass:answer_invalid") : ""}
      continueLabel={t("webClass:next")}
      continueRef={continueRef}
      onAction={(action) => {
        if (action) write.mutate({ ...action, idempotency_key: randomUuid() });
        else if (write.variables) write.mutate(write.variables);
      }}
      onContinue={() => {
        void client.invalidateQueries({ queryKey: ["class-student", userId] });
        next();
      }}
    />
  );
}
