"use client";
import { useStudentMembership, studentClassPath } from "../student-membership";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input, Label, EmptyState } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { randomUuid } from "@tsz/shared";
import type { ClassAnswer, ClassExercise, ClassWork } from "@tsz/types";
import { RefreshCw } from "lucide-react";
import {
  PageShell,
  PageHeader,
  PageNotice,
  Pager,
  panelClass
} from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import {
  Load,
  Problem,
  TaskStatus,
  TaskKind,
  Progress,
  hint,
  loadOptions,
  httpStatus
} from "./classroom-ui";

const WORK_PAGE_SIZE = 8;
export function StudentClasses({ userId }: { userId: string }) {
  const t = useWebText(webClass);
  const [page, setPage] = useState(1);
  const client = useQueryClient();
  const refresh = () =>
    void client.invalidateQueries({ queryKey: ["class-student", userId] });
  const mine = useStudentMembership(userId);
  const work = useQuery({
    queryKey: ["class-student", userId, "work", page],
    queryFn: ({ signal }) =>
      api.teacherClasses.work({ signal }, { page, page_size: WORK_PAGE_SIZE }),
    ...loadOptions,
    gcTime: 0
  });
  return (
    <section className="space-y-4" aria-label={t("webClass:class_tasks")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">
          {t("webClass:class_tasks")}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("webClass:refresh")}
          disabled={mine.isFetching || work.isFetching}
          onClick={refresh}
        >
          <RefreshCw aria-hidden className="size-4" />
        </Button>
      </div>
      {work.isError || !work.data ? (
        <Load query={work} />
      ) : work.data.items.length > 0 ? (
        <ul className="space-y-4">
          {work.data.items.map((w) => (
            <li key={w.id} className={cn(panelClass, "space-y-4")}>
              <WorkInfo work={w} />
              {w.status === "ready" && w.progress.total > 0 && (
                <Button asChild size="sm">
                  <Link href={"/student/class-tasks/" + w.id}>
                    {t(
                      w.progress.answered ? "webClass:resume" : "webClass:start"
                    )}
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        mine.data?.items.some((c) => c.status === "approved") && (
          <EmptyState description={t("webClass:no_tasks")} />
        )
      )}
      {work.isSuccess && (
        <Pager
          page={page}
          total={Math.ceil(work.data.total / WORK_PAGE_SIZE)}
          onChange={setPage}
        />
      )}
    </section>
  );
}
function WorkInfo({ work: w }: { work: ClassWork }) {
  const t = useWebText(webClass);
  const names = Array.from(new Set(w.class_names));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 break-words">
          <p className={hint}>
            {names.join(" · ")}
            {names.length < w.class_names.length &&
              t("webClass:class_count", { n: w.class_names.length })}
            {w.kind !== "fixed" && (
              <>
                {" "}
                {names.length > 0 && "· "}
                <TaskKind kind={w.kind} />
              </>
            )}
          </p>
          <h3 className="mt-1 text-xl font-bold">
            {w.kind === "fixed" ? t("webClass:fixed") : w.name}
          </h3>
        </div>
        <TaskStatus status={w.status} blocked={w.blocked} student />
      </div>
      {w.wordlists.length > 0 && (
        <details className="break-words text-sm text-foreground-muted">
          <summary className="cursor-pointer">
            {t("webClass:sources")} · {w.wordlists.length}
          </summary>
          <p className="mt-2">{w.wordlists.join(" · ")}</p>
        </details>
      )}
      {w.revision > 1 && (w.added > 0 || w.removed > 0) && (
        <p className={hint}>
          {t("webClass:updated", { added: w.added, removed: w.removed })}
        </p>
      )}
      <Progress p={w.progress} />
      {w.kind === "daily" && (
        <p className={hint}>
          {t("webClass:today")} {w.today_answered} / {w.today_total}
          {w.end_date && (
            <>
              {" "}
              · {t("webClass:ends")} {w.end_date}
            </>
          )}
        </p>
      )}
      {w.status === "ready" && !w.progress.total && (
        <p className={hint}>{t("webClass:no_goals")}</p>
      )}
    </>
  );
}
export function StudentExercise({
  id,
  classId
}: {
  id: string;
  classId?: string;
}) {
  const user = useUserStore((s) => s.user);
  const t = useWebText(webClass);
  if (user && !user.roles.includes("student"))
    return (
      <PageShell>
        <PageNotice tone="error">{t("webClass:teacher_limit")}</PageNotice>
      </PageShell>
    );
  return user ? (
    <Exercise key={user.id + id} userId={user.id} id={id} classId={classId} />
  ) : null;
}
function Exercise({
  id,
  userId,
  classId
}: {
  id: string;
  userId: string;
  classId?: string;
}) {
  const t = useWebText(webClass);
  const back = classId
    ? {
        label: t("webClass:detail"),
        href: studentClassPath(classId) + "?tab=tasks"
      }
    : { label: t("webClass:my_tasks"), href: "/student/practice" };
  const [round, advance] = useState(0);
  const q = useQuery({
    queryKey: ["class-turn", userId, id, round],
    queryFn: ({ signal }) => api.teacherClasses.next(id, { signal }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });
  const data = q.isError ? undefined : q.data;
  return (
    <PageShell size="sm">
      <PageHeader back={back} title={t("webClass:class_tasks")} />
      {!data ? (
        <Load query={q} />
      ) : (
        <section className={cn(panelClass, "space-y-5")}>
          {data.question && data.work.status === "ready" ? (
            <Answer
              key={data.question.id}
              id={id}
              userId={userId}
              work={data.work}
              question={data.question}
              back={back}
              next={() => advance((n) => n + 1)}
            />
          ) : (
            <>
              <WorkInfo work={data.work} />
              {data.work.status === "ready" && data.work.progress.total > 0 && (
                <p className={hint}>{t("webClass:no_goals")}</p>
              )}
              <Button variant="outline" asChild>
                <Link href={back.href}>{back.label}</Link>
              </Button>
            </>
          )}
        </section>
      )}
    </PageShell>
  );
}
// 每次都从取题时的快照推导反馈，重试或重渲染不会重复累计。下一次取题使用服务端进度。
function answeredWork(work: ClassWork, result: ClassAnswer): ClassWork {
  const p = work.progress;
  const covered = Math.min(p.total, p.covered + 1);
  const daily = work.kind === "daily" && work.today_total > 0;
  const today = daily
    ? Math.min(work.today_total, work.today_answered + 1)
    : work.today_answered;
  const done = p.total > 0 && covered === p.total && !work.blocked;
  return {
    ...work,
    status: done
      ? "completed"
      : daily && today === work.today_total
        ? "today_completed"
        : work.status,
    today_answered: today,
    progress: {
      ...p,
      covered,
      answered: p.answered + 1,
      graded: p.graded + 1,
      correct: p.correct + Number(result.correct)
    }
  };
}
function Answer({
  id,
  userId,
  work,
  question: q,
  back,
  next
}: {
  id: string;
  userId: string;
  work: ClassWork;
  question: ClassExercise;
  back: { label: string; href: string };
  next: () => void;
}) {
  const t = useWebText(webClass);
  const [answer, set] = useState("");
  const [key, renew] = useState(randomUuid);
  const client = useQueryClient();
  const result = useMutation({
    mutationFn: () =>
      api.teacherClasses.answer(id, {
        question_id: q.id,
        answer: answer.trim(),
        idempotency_key: key
      }),
    onSettled: () =>
      void client.invalidateQueries({ queryKey: ["class-student", userId] })
  });
  const invalid = httpStatus(result.error) === 400;
  const length = Array.from(answer.trim()).length;
  const tooLong = !q.options.length && length > 200;
  function edit(value: string) {
    if (invalid) {
      result.reset();
      renew(randomUuid());
    }
    set(value);
  }
  const feedback = result.data ? answeredWork(work, result.data) : work;
  const canSubmit =
    !!answer.trim() &&
    !tooLong &&
    !invalid &&
    !result.isPending &&
    !result.data;
  if ([403, 404, 409, 422].includes(httpStatus(result.error)))
    return (
      <>
        {httpStatus(result.error) === 422 ? (
          <p role="alert" className="text-sm text-danger">
            {t("webClass:answer_invalid")}
          </p>
        ) : (
          <Problem error={result.error} />
        )}
        <Button type="button" onClick={next}>
          {t("webClass:refresh")}
        </Button>
      </>
    );
  return (
    <>
      <WorkInfo work={feedback} />
      <form
        className="space-y-5 border-t border-border/60 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) result.mutate();
        }}
      >
        <fieldset disabled={!result.isIdle && !invalid} className="space-y-4">
          <legend className="mb-4 break-words text-2xl font-semibold">
            {q.definition} <span className={hint}>{q.part_of_speech}</span>
          </legend>
          {q.options.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {q.options.map((option) => (
                <label
                  className="flex cursor-pointer items-center gap-3 rounded-2xl border border-border p-4 has-checked:border-primary has-checked:bg-primary-muted"
                  key={option}
                >
                  <input
                    type="radio"
                    name="choice"
                    className="size-4 shrink-0 accent-primary"
                    checked={answer === option}
                    onChange={() => edit(option)}
                  />
                  <span className="tsz-words break-words">{option}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="class-answer">{t("webClass:answer")}</Label>
                {length > 0 && (
                  <span
                    id="class-answer-length"
                    className={cn(
                      "text-xs tabular-nums",
                      tooLong ? "text-danger" : "text-foreground-muted"
                    )}
                  >
                    {length} / 200
                  </span>
                )}
              </div>
              <Input
                id="class-answer"
                className="tsz-words"
                value={answer}
                onChange={(e) => edit(e.target.value)}
                aria-invalid={invalid || tooLong}
                aria-describedby={length ? "class-answer-length" : undefined}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                autoCorrect="off"
              />
            </div>
          )}
        </fieldset>
        {invalid ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-danger">
              {t("webClass:answer_invalid")}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={next}>
              {t("webClass:refresh")}
            </Button>
          </div>
        ) : (
          <Problem error={result.error} />
        )}
        {result.data ? (
          <>
            <div role="status" className="rounded-2xl bg-muted/70 p-4">
              <span
                className={result.data.correct ? "text-success" : "text-danger"}
              >
                {t(result.data.correct ? "webClass:correct" : "webClass:wrong")}
              </span>{" "}
              <strong className="tsz-words break-words">
                {result.data.answer}
              </strong>
            </div>
            {feedback.status === "completed" ||
            feedback.status === "today_completed" ? (
              <Button asChild>
                <Link href={back.href}>{back.label}</Link>
              </Button>
            ) : (
              <Button type="button" onClick={next}>
                {t("webClass:next")}
              </Button>
            )}
          </>
        ) : (
          <Button type="submit" disabled={!canSubmit}>
            {t(result.isPending ? "webClass:posting" : "webClass:submit")}
          </Button>
        )}
      </form>
    </>
  );
}
