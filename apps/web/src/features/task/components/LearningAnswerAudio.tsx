"use client";
import { localText, LocalWebError } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { LearningAudioSelection, LearningQuestionAudio } from "@tsz/types";
import { authRuntime } from "@/lib/auth";
import { api } from "@/lib/request";
import {
  AudioButton,
  type AudioButtonHandle
} from "@/features/audio/AudioButton";
import { cn } from "@nyaapet/ui/lib/cn";

type AudioProps = {
  runId: string;
  questionId: string;
  userId: string;
  available: boolean;
  accent: "uk" | "us";
  prompt?: "word" | "usage";
  history?: boolean;
  hideEmpty?: boolean;
};

// Only cap background history requests. The current prompt and playback can
// always request a fresh URL immediately.
const pending = new Set<() => void>();
let loading = 0;
function historyAudio(
  signal: AbortSignal,
  load: () => Promise<LearningQuestionAudio>
) {
  return new Promise<LearningQuestionAudio>((resolve, reject) => {
    function cancel() {
      pending.delete(start);
      reject(signal.reason);
    }
    function start() {
      pending.delete(start);
      signal.removeEventListener("abort", cancel);
      loading++;
      void Promise.resolve()
        .then(() => {
          signal.throwIfAborted();
          return load();
        })
        .then(resolve, reject)
        .finally(() => {
          loading--;
          pending.values().next().value?.();
        });
    }
    if (signal.aborted) return cancel();
    if (loading < 2) return start();
    pending.add(start);
    signal.addEventListener("abort", cancel, { once: true });
  });
}

export function LearningAnswerAudio(props: AudioProps) {
  if (props.history && props.available)
    return <VisibleHistoryAudio {...props} />;
  return <QuestionAudio {...props} />;
}

function VisibleHistoryAudio(props: AudioProps) {
  const uiText = useWebText(webTask);
  const target = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const mounted =
    engaged || visible || typeof IntersectionObserver === "undefined";
  useEffect(() => {
    if (
      engaged ||
      !target.current ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry?.isIntersecting ?? false)
    );
    observer.observe(target.current);
    return () => observer.disconnect();
  }, [engaged]);
  // Scrolling may cancel background prefetch, but must not tear down a player
  // once the user has focused or activated it.
  return (
    <div
      ref={target}
      className="min-h-11"
      role="group"
      aria-label={uiText("webTask:pronunciation")}
      tabIndex={mounted ? -1 : 0}
      onFocusCapture={() => setEngaged(true)}
      onClickCapture={() => setEngaged(true)}
    >
      {mounted && <QuestionAudio {...props} />}
    </div>
  );
}

function QuestionAudio({
  hideEmpty,
  runId,
  questionId,
  userId,
  available,
  accent,
  prompt,
  history
}: AudioProps) {
  const uiText = useWebText(webTask);
  const session = authRuntime.tokens.getSessionGeneration();
  const audio = useQuery({
    queryKey: ["learning", userId, "audio", runId, questionId, accent, session],
    enabled: available,
    retry: false,
    staleTime: history ? 30_000 : 0,
    refetchOnWindowFocus: !history,
    queryFn: ({ signal }) => {
      const load = () =>
        api.learning.audio(runId, questionId, accent, { signal });
      return history ? historyAudio(signal, load) : load();
    }
  });
  if (hideEmpty && !audio.isError && !audio.data?.audio) return null;
  if (prompt && (!available || audio.isError || !audio.data?.audio))
    return null;

  return (
    <div
      className={cn(
        "flex min-h-11 items-center gap-2 text-xs text-foreground-muted",
        !prompt && "mt-2"
      )}
    >
      {available && audio.isPending ? (
        uiText("webTask:loading_final_audio")
      ) : !available || audio.isError || !audio.data?.audio ? (
        <span>
          {audio.isError ? (
            <>
              <span>{uiText("webTask:could_not_load_published_audio")}</span>
              <button
                type="button"
                className="ml-2 min-h-11 text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => void audio.refetch()}
              >
                {uiText("webTask:retry_audio")}
              </button>
            </>
          ) : (
            uiText("webTask:no_published_audio_available")
          )}
        </span>
      ) : (
        <>
          {!prompt && (
            <span>
              {accent === "uk"
                ? uiText("webTask:british")
                : uiText("webTask:american")}
              {uiText("webTask:pronunciation")}
            </span>
          )}
          <LearningPronunciationButton
            runId={runId}
            questionId={questionId}
            accent={accent}
            prompt={
              prompt === "usage" &&
              audio.data.policy_version === "next_form_primary_v1"
                ? "word"
                : prompt
            }
            prepared={audio.data.audio}
            session={session}
          />
        </>
      )}
    </div>
  );
}

// The selection lives in React Query across filter changes. Consume it only
// once, including when the previous player failed and was then unmounted.
const usedSelections = new WeakSet<LearningAudioSelection>();

function takePrepared(
  prepared: LearningAudioSelection | null | undefined,
  session?: number
) {
  if (
    !prepared ||
    usedSelections.has(prepared) ||
    session !== authRuntime.tokens.getSessionGeneration() ||
    !(Date.parse(prepared.expires_at) > Date.now() + 5000)
  )
    return;
  // AudioButton caches subsequent plays and discards a failed URL.
  usedSelections.add(prepared);
  return prepared;
}

export function LearningPronunciationButton({
  runId,
  questionId,
  accent,
  prompt,
  prepared,
  session
}: {
  runId: string;
  questionId: string;
  accent: "uk" | "us";
  prompt?: "word" | "usage";
  prepared?: LearningAudioSelection;
  session?: number;
}) {
  const uiText = useWebText(webTask);
  return (
    <AudioButton
      label={uiText(
        prompt === "usage"
          ? "webTask:play_usage_pronunciation"
          : prompt === "word"
            ? "webTask:play_word_pronunciation"
            : "webTask:play_answer_pronunciation"
      )}
      resourceKey={`learning:${runId}:${questionId}:${accent}`}
      sign={async (signal) => {
        const ready = takePrepared(prepared, session);
        if (ready) return ready;
        const result = await api.learning.audio(runId, questionId, accent, {
          signal
        });
        if (!result.audio)
          throw new LocalWebError(
            localText(webTask, "webTask:published_audio_is_unavailable")
          );
        return result.audio;
      }}
    />
  );
}

// A revealed hint is one learner action. Do not fetch it before that action:
// the server records assisted recall when an actual hint is returned.
export function LearningReadings({
  runId,
  questionId,
  accent,
  rows,
  playable
}: {
  runId: string;
  questionId: string;
  accent: "uk" | "us";
  rows: NonNullable<LearningQuestionAudio["readings"]>;
  playable: boolean;
}) {
  const text = useWebText(webTask);
  const session = useRef(authRuntime.tokens.getSessionGeneration());
  const strong = useRef<AudioButtonHandle>(null);
  const weak = useRef<AudioButtonHandle>(null);
  const sequence = useRef(false);
  const first =
    rows.find((r) => r.style === "strong" && r.audio) ??
    rows.find((r) => r.style === "weak" && r.audio);
  useEffect(() => {
    if (!playable || !first) return;
    const timer = window.setTimeout(() => {
      sequence.current = first.style === "strong";
      void (sequence.current ? strong : weak).current?.play();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      sequence.current = false;
    };
  }, [playable, first]);
  return (
    <div className="reading-rows">
      {rows.map((row) => {
        if (row.style !== "strong" && row.style !== "weak") return null;
        const isStrong = row.style === "strong";
        const label = text(
          isStrong ? "webTask:reading_strong" : "webTask:reading_weak"
        );
        const ipa = row.phonetic.trim();
        return (
          <div key={row.style}>
            <span className="reading-style" data-style={row.style}>
              {label}
            </span>
            <span className="tsz-phonetics">
              {ipa.startsWith("/") ? ipa : "/" + ipa + "/"}
            </span>
            {row.audio && playable && (
              <AudioButton
                ref={isStrong ? strong : weak}
                label={label + " " + text("webTask:play_word_pronunciation")}
                resourceKey={[
                  runId,
                  questionId,
                  accent,
                  row.style,
                  row.audio.asset_id
                ].join(":")}
                onPlayRequest={() => {
                  (isStrong ? weak : strong).current?.stop();
                  if (!isStrong) sequence.current = false;
                }}
                onEnded={() => {
                  if (isStrong && sequence.current) {
                    sequence.current = false;
                    void weak.current?.play();
                  }
                }}
                sign={async (signal) => {
                  const ready = takePrepared(row.audio, session.current);
                  if (ready) return ready;
                  const result = await api.learning.audio(
                    runId,
                    questionId,
                    accent,
                    { signal }
                  );
                  const source = result.readings?.find(
                    (item) => item.style === row.style
                  )?.audio;
                  if (!source)
                    throw new LocalWebError(
                      localText(
                        webTask,
                        "webTask:published_audio_is_unavailable"
                      )
                    );
                  return source;
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
