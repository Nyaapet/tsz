"use client";

import { randomUuid } from "@tsz/shared";
import { useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import type { FollowAlongRun } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import {
  PageHeader,
  PageNotice,
  PageShell,
  panelClass
} from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import {
  followAlongNeedsRefresh,
  followAlongStartHref,
  followAlongWordlistHref,
  useFollowAlongWrite
} from "../follow-along";
import { FollowAlongQuestion } from "./FollowAlongQuestion";
import { useAdvanceClickGuard } from "../useAdvanceClickGuard";
import { SummaryRatioCard } from "./PracticeStage";

export function FollowAlongStudent({
  children
}: {
  children: (userId: string) => ReactNode;
}) {
  const uiText = useWebText(webFollowAlong);
  const user = useUserStore((state) => state.user);
  if (!user) return null;
  if (!user.roles.includes("student"))
    return (
      <PageShell>
        <PageNotice tone="error">
          {uiText("webFollowAlong:student_required")}
        </PageNotice>
      </PageShell>
    );
  return children(user.id);
}

export function WordFollowAlong({ id, owned }: { id: string; owned: boolean }) {
  return (
    <FollowAlongStudent>
      {(userId) => (
        <Run key={`${userId}:${id}`} id={id} owned={owned} userId={userId} />
      )}
    </FollowAlongStudent>
  );
}

type RunOperation =
  | { operation_id: string }
  | { operation_id: string; question_id: string; attempt_id: string | null };

function Run({
  id,
  owned,
  userId
}: {
  id: string;
  owned: boolean;
  userId: string;
}) {
  const uiText = useWebText(webFollowAlong);
  const client = useQueryClient();
  const queryKey = ["follow-along", userId, "run", id] as const;
  const query = useQuery({
    queryKey,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    queryFn: ({ signal }) => api.followAlong.run(id, { signal })
  });
  async function refreshRun(signal: AbortSignal) {
    const run = await api.followAlong.run(id, { signal });
    signal.throwIfAborted();
    return run;
  }
  function storeRun(run: FollowAlongRun) {
    void client.cancelQueries({ queryKey, exact: true });
    client.setQueryData(queryKey, run);
  }
  const progress = useFollowAlongWrite<RunOperation>(
    async (operation, signal) => {
      try {
        return await ("question_id" in operation
          ? api.followAlong.advance(id, operation, { signal })
          : api.followAlong.finish(id, operation, { signal }));
      } catch (error) {
        if (!followAlongNeedsRefresh(error)) throw error;
        return refreshRun(signal);
      }
    },
    storeRun
  );
  const advanceClick = useAdvanceClickGuard();
  const run = query.data;
  const question = run?.current_question;

  return (
    <PageShell size="lg">
      {!run ? (
        <>
          <PageHeader
            title={uiText("webFollowAlong:title")}
            back={{
              href: followAlongWordlistHref("", owned),
              label: uiText("webFollowAlong:back_to_word_list")
            }}
          />
          {query.isError ? (
            <PageNotice tone="error">
              <p>{uiText("webFollowAlong:load_failed")}</p>
              <Button
                className="mt-3"
                type="button"
                variant="outline"
                onClick={() => void query.refetch()}
              >
                {uiText("webFollowAlong:retry")}
              </Button>
            </PageNotice>
          ) : (
            <PageNotice>
              <p role="status">{uiText("webFollowAlong:loading")}</p>
            </PageNotice>
          )}
        </>
      ) : run.state === "completed" ? (
        <Summary run={run} owned={owned} />
      ) : question ? (
        <div onClickCapture={advanceClick.guard}>
          <FollowAlongQuestion
            key={`${question.id}:${question.content_available}`}
            runId={id}
            question={question}
            handled={run.handled_count}
            total={run.total_count}
            progressState={progress.state}
            onRefresh={async (signal) => storeRun(await refreshRun(signal))}
            onAdvance={(attempt_id, event) => {
              advanceClick.remember(event);
              void progress.submit({
                operation_id: randomUuid(),
                question_id: question.id,
                attempt_id
              });
            }}
            onFinish={() =>
              void progress.submit({ operation_id: randomUuid() })
            }
            onRetry={() => void progress.submit()}
          />
        </div>
      ) : (
        <PageNotice tone="error">
          {uiText("webFollowAlong:load_failed")}
        </PageNotice>
      )}
    </PageShell>
  );
}

function Summary({ run, owned }: { run: FollowAlongRun; owned: boolean }) {
  const uiText = useWebText(webFollowAlong);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const counts = [
    ["webFollowAlong:count_confirmed", run.confirmed_count],
    ["webFollowAlong:count_uncertain", run.uncertain_count],
    ["webFollowAlong:count_skipped", run.skipped_count],
    ["webFollowAlong:count_unpracticed", run.unpracticed_count]
  ] as const;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] text-foreground-muted">
            {uiText("webFollowAlong:title")}
          </p>
          <h1
            ref={heading}
            tabIndex={-1}
            className="mt-1.5 text-3xl font-bold tracking-tight focus:outline-hidden"
          >
            {uiText("webFollowAlong:completed")}
          </h1>
        </div>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap">
          <Button asChild className="w-full sm:w-auto">
            <Link href={followAlongStartHref(run.wordlist_id, owned)}>
              {uiText("webFollowAlong:restart")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href={followAlongWordlistHref(run.wordlist_id, owned)}>
              {uiText("webFollowAlong:back_to_word_list")}
            </Link>
          </Button>
        </div>
      </div>

      <SummaryRatioCard
        passLabel={uiText("webFollowAlong:count_confirmed")}
        passCount={run.confirmed_count}
        failLabel={uiText("webFollowAlong:count_uncertain")}
        failCount={run.uncertain_count}
        rateLabel={uiText("webFollowAlong:confirmation_rate")}
      />

      <section className={panelClass}>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {counts.map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-muted/70 px-4 py-3">
              <dt className="text-xs text-foreground-muted">{uiText(label)}</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
