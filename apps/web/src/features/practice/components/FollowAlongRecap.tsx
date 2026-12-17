"use client";

import { useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import type { LearningQuestion } from "@tsz/types";
import { Button } from "@tsz/ui/components";
import { PageHeader, PageShell, panelClass } from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";
import { useAdvanceClickGuard } from "../useAdvanceClickGuard";
import { FollowAlongQuestion } from "./FollowAlongQuestion";

const outcomes = ["confirmed", "uncertain", "skipped"] as const;

export function FollowAlongRecap({
  runId,
  taskHref,
  questions,
  confirmed,
  deadline,
  children
}: {
  runId: string;
  taskHref: string;
  questions: LearningQuestion[];
  confirmed: number;
  deadline: ReactNode;
  children?: ReactNode;
}) {
  const text = useWebText(webFollowAlong);
  const task = useWebText(webTask);
  const [filter, setFilter] = useState<(typeof outcomes)[number] | "all">(
    "all"
  );
  const [reviewId, setReviewId] = useState<string | null>(null);
  const advance = useAdvanceClickGuard();
  const review = questions.flatMap((q) => {
    const outcome = q.feedback?.follow_along_outcome;
    return q.content_available &&
      q.follow_along?.content_available &&
      (outcome === "uncertain" || outcome === "skipped")
      ? [q.follow_along]
      : [];
  });
  const index = review.findIndex((q) => q.id === reviewId);
  const current = review[index];
  if (current) {
    return (
      <PageShell size="lg">
        <div onClickCapture={advance.guard}>
          <FollowAlongQuestion
            key={current.id}
            runId={runId}
            question={{ ...current, position: index + 1 }}
            handled={index}
            total={review.length}
            progressState="idle"
            onExitReview={() => setReviewId(null)}
            onAdvance={(_, event) => {
              advance.remember(event);
              setReviewId(review[index + 1]?.id ?? null);
            }}
            onRefresh={async () => {}}
            onRetry={() => {}}
          />
        </div>
      </PageShell>
    );
  }

  const visible =
    filter === "all"
      ? questions
      : questions.filter((q) => q.feedback?.follow_along_outcome === filter);
  // Hidden feedback can include skips, so the assessed denominator is unknown.
  const incomplete = questions.some((q) => !q.feedback?.follow_along_outcome);
  const assessed =
    confirmed +
    questions.filter((q) => q.feedback?.follow_along_outcome === "uncertain")
      .length;
  return (
    <PageShell size="md">
      <PageHeader
        back={{ href: taskHref, label: task("webTask:task_and_history") }}
        title={text("webFollowAlong:completed")}
        eyebrow={text("webFollowAlong:title")}
        description={deadline}
      />
      <div className="space-y-5">
        <section className={panelClass}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-foreground-muted">
              {text("webFollowAlong:confirmation_rate")}{" "}
              <strong className="ml-1 text-xl tabular-nums text-foreground">
                {!incomplete && assessed
                  ? `${Math.round((100 * confirmed) / assessed)}%`
                  : "—"}
              </strong>
            </p>
            {review.length > 0 && (
              <Button
                type="button"
                className="min-h-11"
                onClick={() => setReviewId(review[0]!.id)}
              >
                <RotateCcw className="size-4" aria-hidden />
                {text("webFollowAlong:review", { count: review.length })}
              </Button>
            )}
          </div>
          <p className="mt-2 text-sm text-foreground-muted">
            {incomplete
              ? text("webFollowAlong:incomplete_results", { count: confirmed })
              : text("webFollowAlong:rate_basis")}
          </p>
          <div
            role="group"
            aria-label={task("webTask:filter_page_records")}
            className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {(["all", ...outcomes] as const).map((value) => {
              const count =
                value === "all"
                  ? questions.length
                  : questions.filter(
                      (q) => q.feedback?.follow_along_outcome === value
                    ).length;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === filter}
                  onClick={() => setFilter(value)}
                  disabled={!count}
                  className="min-h-11 rounded-xl border border-border px-2 py-2 text-sm tabular-nums hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:text-foreground-muted aria-pressed:border-primary aria-pressed:bg-primary-muted aria-pressed:font-semibold"
                >
                  {value === "all"
                    ? task("webTask:all_records")
                    : text(`webFollowAlong:count_${value}`)}{" "}
                  ({count})
                </button>
              );
            })}
          </div>
        </section>
        {children}
        <section
          aria-label={task("webTask:practice_records")}
          className={panelClass}
        >
          <ul className="divide-y divide-border/70" aria-live="polite">
            {visible.map((q) => {
              const outcome = q.feedback?.follow_along_outcome;
              const available =
                q.content_available && q.follow_along?.content_available;
              return (
                <li
                  key={q.id}
                  className="flex items-baseline gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <span className="w-6 shrink-0 text-sm tabular-nums text-foreground-muted">
                    {q.position + 1}.
                  </span>
                  {available ? (
                    <span
                      className="tsz-words min-w-0 flex-1 wrap-anywhere"
                      lang={q.follow_along?.locale}
                    >
                      {q.follow_along?.word}
                    </span>
                  ) : (
                    <span className="flex-1 text-sm text-foreground-muted">
                      {text("webFollowAlong:question_unavailable")}
                    </span>
                  )}
                  {outcome && (
                    <span
                      className={`shrink-0 text-sm ${outcome === "confirmed" ? "text-success" : "text-foreground-muted"}`}
                    >
                      {text(`webFollowAlong:count_${outcome}`)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
