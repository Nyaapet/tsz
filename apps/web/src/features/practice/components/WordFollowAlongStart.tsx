"use client";

import { randomUuid } from "@tsz/shared";
import { useState } from "react";
import { HttpError } from "@tsz/api-client";
import { Button } from "@nyaapet/ui/components";
import { LearningPreferences } from "@/features/student-home/LearningPreferences";
import { useOpenPracticeRun } from "../useOpenPracticeRun";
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
  const [opening, setOpening] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [emptyAfterStart, setEmptyAfterStart] = useState(false);
  const availability = useFollowAlongAvailability(
    wordlistId,
    userId,
    !!wordlistId
  );
  const openPracticeRun = useOpenPracticeRun(() => {
    setOpening(false);
    void availability.refetch();
  });
  const start = useFollowAlongWrite<{ operation_id: string }>(
    (operation, signal) =>
      api.followAlong.start(wordlistId, operation, { signal }),
    (run) => {
      setOpening(true);
      openPracticeRun(
        `/student/follow-along/${encodeURIComponent(run.id)}?source=${owned ? "owned" : "public"}`
      );
    },
    (error) => {
      if (
        !(error instanceof HttpError) ||
        error.code !== "learning_insufficient_questions"
      )
        return false;
      setEmptyAfterStart(true);
      void availability.refetch().then((result) => {
        if (result.data?.readiness || result.data?.eligible_count) {
          setEmptyAfterStart(false);
        }
      });
      return true;
    }
  );
  const readiness = availability.data?.readiness;
  const accent =
    readiness && "locale" in readiness
      ? uiText(
          readiness.locale === "en-US"
            ? "webFollowAlong:accent_us"
            : "webFollowAlong:accent_uk"
        )
      : undefined;
  const count = availability.data?.eligible_count ?? 0;
  const empty =
    readiness?.state === "empty" ||
    (emptyAfterStart &&
      (availability.isFetching || (!readiness && count === 0)));
  const canStart = readiness
    ? readiness.state === "start" || readiness.state === "resume"
    : availability.data?.available;
  const busy = opening || start.state === "saving";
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
      ) : wordlistId && empty ? (
        <section className={panelClass}>
          <p role="status">
            {accent
              ? uiText("webFollowAlong:empty_accent", { accent })
              : uiText("webFollowAlong:no_eligible_words")}
          </p>
          <Button
            className="mt-4"
            type="button"
            variant="outline"
            aria-expanded={preferencesOpen}
            onClick={() => setPreferencesOpen((current) => !current)}
          >
            {uiText("webFollowAlong:preferences")}
          </Button>
          {preferencesOpen && (
            <div className="mt-4">
              <LearningPreferences userId={userId} accentOnly />
            </div>
          )}
        </section>
      ) : wordlistId && canStart ? (
        <section className={panelClass}>
          {count > 0 && (
            <p className="text-sm leading-6 text-foreground-muted">
              {uiText("webFollowAlong:eligible", { count })}
            </p>
          )}
          {accent && <p>{uiText("webFollowAlong:round_accent", { accent })}</p>}
          <p className="mt-2 text-sm text-foreground-muted">
            {uiText("webFollowAlong:microphone_notice")}
          </p>
          {start.state === "retry" && (
            <p className="mt-3 text-sm text-danger" role="alert">
              {uiText("webFollowAlong:start_failed")}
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
                  : readiness?.state === "resume"
                    ? "webFollowAlong:resume_practice"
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
