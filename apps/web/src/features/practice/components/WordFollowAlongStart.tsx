"use client";

import { randomUuid } from "@tsz/shared";
import { useState } from "react";
import { HttpError } from "@tsz/api-client";
import { Button } from "@tsz/ui/components";
import { useRouter } from "next/navigation";
import {
  PageHeader,
  PageNotice,
  PageShell,
  panelClass
} from "@/features/shell/Page";
import { useWebText } from "@/i18n/client";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";
import { api } from "@/lib/request";
import {
  followAlongWordlistHref,
  useFollowAlongAvailability,
  useFollowAlongWrite
} from "../follow-along";
import { FollowAlongStudent } from "./WordFollowAlong";

export function WordFollowAlongStart({
  wordlistId,
  owned
}: {
  wordlistId: string;
  owned: boolean;
}) {
  return (
    <FollowAlongStudent>
      {(userId) => (
        <Start
          key={`${userId}:${wordlistId}`}
          wordlistId={wordlistId}
          owned={owned}
          userId={userId}
        />
      )}
    </FollowAlongStudent>
  );
}

function Start({
  wordlistId,
  owned,
  userId
}: {
  wordlistId: string;
  owned: boolean;
  userId: string;
}) {
  const uiText = useWebText(webFollowAlong);
  const router = useRouter();
  const [opening, setOpening] = useState(false);
  const availability = useFollowAlongAvailability(
    wordlistId,
    userId,
    !!wordlistId
  );
  const start = useFollowAlongWrite<{ operation_id: string }>(
    (operation, signal) =>
      api.followAlong.start(wordlistId, operation, { signal }),
    (run) => {
      setOpening(true);
      router.push(
        `/student/follow-along/${encodeURIComponent(run.id)}?source=${owned ? "owned" : "public"}`
      );
    }
  );
  const busy = opening || start.state === "saving";
  const count = availability.data?.eligible_count ?? 0;
  const isMissing =
    availability.error instanceof HttpError &&
    [404, 403].includes(availability.error.status);

  return (
    <PageShell size="sm">
      <PageHeader
        title={uiText("webFollowAlong:title")}
        back={{
          href: followAlongWordlistHref(wordlistId, owned),
          label: uiText("webFollowAlong:back_to_word_list")
        }}
      />
      {wordlistId && availability.isPending ? (
        <PageNotice>
          <p role="status">{uiText("webFollowAlong:loading")}</p>
        </PageNotice>
      ) : availability.isError && !isMissing ? (
        <PageNotice tone="error">
          <p>{uiText("webFollowAlong:load_failed")}</p>
          <Button
            className="mt-3"
            type="button"
            variant="outline"
            onClick={() => void availability.refetch()}
          >
            {uiText("webFollowAlong:retry")}
          </Button>
        </PageNotice>
      ) : wordlistId && availability.data?.available ? (
        <section className={panelClass}>
          <p className="text-sm leading-6 text-foreground-muted">
            {uiText("webFollowAlong:eligible", { count })}
          </p>
          {start.state === "retry" && (
            <p className="mt-3 text-sm text-danger" role="alert">
              {uiText(
                start.error instanceof HttpError &&
                  start.error.code === "learning_insufficient_questions"
                  ? "webFollowAlong:no_eligible_words"
                  : "webFollowAlong:start_failed"
              )}
            </p>
          )}
          <Button
            className="mt-5"
            type="button"
            disabled={busy}
            onClick={() => void start.submit({ operation_id: randomUuid() })}
          >
            {uiText(
              busy
                ? "webFollowAlong:loading"
                : start.state === "retry"
                  ? "webFollowAlong:retry"
                  : "webFollowAlong:start_practice"
            )}
          </Button>
        </section>
      ) : (
        <PageNotice>{uiText("webFollowAlong:unavailable")}</PageNotice>
      )}
    </PageShell>
  );
}
