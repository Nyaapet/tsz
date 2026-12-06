"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type Ref
} from "react";
import {
  ArrowRight,
  AudioLines,
  ChevronDown,
  CircleCheck,
  Info,
  Mic,
  Square,
  Volume2,
  X
} from "lucide-react";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import Link from "next/link";
import type { FollowAlongQuestion as Question } from "@tsz/types";
import {
  AudioButton,
  type AudioButtonHandle
} from "@/features/audio/AudioButton";
import { LearningProgressBar } from "@/features/task/components/LearningProgressBar";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";
import { api } from "@/lib/request";
import {
  followAlongNeedsRefresh,
  type FollowAlongTransport
} from "../follow-along";
import { maxRecordingSeconds } from "../follow-along-recording";
import { useFollowAlongAttempt } from "../useFollowAlongAttempt";
import {
  PracticeStage,
  PracticeStageAction,
  PracticeStagePrompt
} from "./PracticeStage";

const partsOfSpeech = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "pronoun",
  "determiner",
  "preposition",
  "conjunction",
  "interjection",
  "numeral",
  "particle"
] as const;

function Prompt({
  runId,
  question,
  transport,
  playbackDisabled,
  demonstrationRef,
  onDemonstrationRequest,
  onRefresh
}: {
  runId: string;
  question: Question;
  transport: FollowAlongTransport;
  playbackDisabled: boolean;
  demonstrationRef: Ref<AudioButtonHandle>;
  onDemonstrationRequest: () => void;
  onRefresh: (signal: AbortSignal) => Promise<void>;
}) {
  const uiText = useWebText(webFollowAlong);
  const heading = useRef<HTMLHeadingElement>(null);
  const meaningsId = useId();
  const [expanded, setExpanded] = useState(false);
  const british = question.locale === "en-GB";
  const pronunciationLabel = uiText(
    british ? "webFollowAlong:play_british" : "webFollowAlong:play_american"
  );
  const pos = partsOfSpeech.find((tag) => tag === question.part_of_speech);
  const seen = new Set<string>();
  const meanings = question.meanings.filter(({ text }) => {
    if (seen.has(text)) return false;
    seen.add(text);
    return true;
  });
  useEffect(() => heading.current?.focus(), []);

  function meaning({ text, cefr }: Question["meanings"][number]) {
    return (
      <li key={text} className="flex items-baseline gap-3">
        {cefr && (
          <span className="shrink-0 rounded-md bg-primary-muted px-1.5 py-0.5 text-xs font-medium text-primary">
            {cefr}
          </span>
        )}
        <span className="min-w-0 break-words">{text}</span>
      </li>
    );
  }

  return (
    <section className="w-full max-w-md min-w-0">
      <h2 ref={heading} tabIndex={-1} className="focus:outline-hidden">
        <span className="block text-base font-medium text-foreground-muted">
          {uiText("webFollowAlong:read_aloud")}
        </span>
        {question.part_of_speech && (
          <span className="mt-3 block text-sm text-foreground-muted">
            {pos ? uiText(`webFollowAlong:${pos}`) : question.part_of_speech}
          </span>
        )}
        <span
          lang={question.locale}
          className="mt-1 block font-(family-name:--tsz-font-words) text-5xl font-bold leading-tight break-words text-primary sm:text-7xl"
        >
          {question.word}
        </span>
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        {playbackDisabled ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled
            aria-label={pronunciationLabel}
          >
            <Volume2 className="size-4" aria-hidden />
          </Button>
        ) : (
          <AudioButton
            ref={demonstrationRef}
            onPlayRequest={onDemonstrationRequest}
            label={pronunciationLabel}
            key={`${runId}:${question.id}`}
            sign={async (signal) => {
              try {
                return await transport.audio(runId, question.id, {
                  signal
                });
              } catch (error) {
                if (!signal.aborted && followAlongNeedsRefresh(error))
                  await onRefresh(signal);
                throw error;
              }
            }}
            showPlaybackStatus
          />
        )}
        {question.ipa && (
          <span
            lang={question.locale}
            className="tsz-phonetics min-w-0 break-words text-foreground"
          >
            {question.ipa}
          </span>
        )}
        <span className="text-sm text-foreground-muted">
          {uiText(
            british ? "webFollowAlong:british" : "webFollowAlong:american"
          )}
        </span>
      </div>
      {meanings.length > 0 && (
        <ul className="mt-5 space-y-2.5 text-sm leading-6 text-foreground sm:text-base">
          {meanings.slice(0, 3).map(meaning)}
        </ul>
      )}
      {meanings.length > 3 && (
        <>
          <Button
            type="button"
            variant="ghost"
            className="-ml-4 mt-2 text-primary"
            aria-expanded={expanded}
            aria-controls={meaningsId}
            onClick={() => setExpanded(!expanded)}
          >
            {uiText(
              expanded
                ? "webFollowAlong:fewer_meanings"
                : "webFollowAlong:more_meanings"
            )}
            <ChevronDown
              className={expanded ? "size-4 rotate-180" : "size-4"}
              aria-hidden
            />
          </Button>
          <ul
            id={meaningsId}
            hidden={!expanded}
            className="mt-2 space-y-2.5 text-sm leading-6 text-foreground sm:text-base"
          >
            {meanings.slice(3).map(meaning)}
          </ul>
        </>
      )}
    </section>
  );
}

export function FollowAlongQuestion({
  runId,
  question,
  handled,
  total,
  progressState,
  transport = api.followAlong,
  exitHref,
  onRefresh,
  onAdvance,
  onFinish,
  onRetry
}: {
  runId: string;
  question: Question;
  handled: number;
  total: number;
  progressState: "idle" | "saving" | "retry";
  transport?: FollowAlongTransport;
  exitHref?: string;
  onRefresh: (signal: AbortSignal) => Promise<void>;
  onAdvance: (attemptId: string | null) => void;
  onFinish?: () => void;
  onRetry: () => void;
}) {
  const uiText = useWebText(webFollowAlong);
  const capture = useFollowAlongAttempt(
    runId,
    question.id,
    onRefresh,
    transport
  );
  const { assessment, elapsed } = capture;
  const phase = assessment.phase;
  const recordingLabel = useId();
  const feedbackId = useId();
  const advanceHintId = useId();
  const [finishOpen, setFinishOpen] = useState(false);
  const [playingMine, setPlayingMine] = useState(false);
  const demonstrationRef = useRef<AudioButtonHandle>(null);
  const myPlayback = useRef<{ element: HTMLAudioElement; url: string } | null>(
    null
  );
  const unavailableHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => unavailableHeading.current?.focus(), []);
  const recording = phase === "recording";
  const pendingSave = progressState !== "idle";
  const resultWav =
    assessment.phase === "result" && assessment.outcome !== "no_speech"
      ? assessment.wav
      : null;

  const releaseMyPlayback = useCallback(() => {
    const playback = myPlayback.current;
    if (!playback) return;
    myPlayback.current = null;
    playback.element.onended = null;
    playback.element.onerror = null;
    playback.element.pause();
    URL.revokeObjectURL(playback.url);
  }, []);
  useLayoutEffect(() => releaseMyPlayback, [releaseMyPlayback]);

  function stopMyPlayback() {
    releaseMyPlayback();
    setPlayingMine(false);
  }

  function discard() {
    stopMyPlayback();
    capture.discard();
  }

  function toggleMyRecording() {
    if (!resultWav) return;
    if (myPlayback.current) {
      stopMyPlayback();
      return;
    }
    if (typeof URL.createObjectURL !== "function") return;
    demonstrationRef.current?.stop();
    const url = URL.createObjectURL(resultWav);
    const element = new Audio(url);
    myPlayback.current = { element, url };
    const finish = () => {
      if (myPlayback.current?.element === element) stopMyPlayback();
    };
    element.onended = finish;
    element.onerror = finish;
    setPlayingMine(true);
    void element.play().catch(finish);
  }
  const canAdvance =
    phase === "ready" ||
    phase === "result" ||
    phase === "recording_error" ||
    phase === "assessment_failed" ||
    phase === "assessment_pending";
  const resultId =
    assessment.phase === "result" && assessment.outcome !== "no_speech"
      ? assessment.attemptId
      : null;
  const confirmed =
    assessment.phase === "result" && assessment.outcome === "confirmed";
  const ResultIcon = confirmed ? CircleCheck : Info;

  let feedback: string;
  let micLabel = uiText("webFollowAlong:record_again");
  let micAction: () => void = () => {
    stopMyPlayback();
    void capture.start();
  };
  let MicIcon = Mic;
  switch (assessment.phase) {
    case "ready":
      feedback = uiText("webFollowAlong:recording_notice");
      micLabel = uiText("webFollowAlong:start_recording");
      break;
    case "recording":
      feedback = uiText("webFollowAlong:recording");
      micLabel = uiText("webFollowAlong:stop_recording");
      micAction = capture.stopRecording;
      MicIcon = Square;
      break;
    case "requesting_microphone":
      feedback = uiText("webFollowAlong:requesting_microphone");
      micLabel = uiText("webFollowAlong:cancel_recording");
      micAction = () => void capture.cancel();
      MicIcon = X;
      break;
    case "processing":
    case "assessing":
      feedback = uiText("webFollowAlong:assessing");
      micLabel = uiText("webFollowAlong:cancel_assessment");
      micAction = () => void capture.cancel();
      MicIcon = X;
      break;
    case "cancelling_assessment":
    case "cancel_assessment_failed":
      feedback = uiText(`webFollowAlong:${assessment.phase}`);
      micLabel = uiText("webFollowAlong:cancel_assessment");
      micAction = () => void capture.cancel();
      MicIcon = X;
      break;
    case "result":
      feedback = uiText(`webFollowAlong:${assessment.outcome}`);
      break;
    case "recording_error":
      feedback = uiText(`webFollowAlong:${assessment.reason}`);
      break;
    case "refreshing_question":
      feedback = uiText("webFollowAlong:loading");
      micLabel = uiText("webFollowAlong:retry_progress");
      break;
    case "question_refresh_failed":
      feedback = uiText("webFollowAlong:load_failed");
      micLabel = uiText("webFollowAlong:retry_progress");
      micAction = () => void capture.retry();
      break;
    case "assessment_pending":
      feedback = uiText("webFollowAlong:assessment_pending");
      break;
    case "assessment_failed":
      feedback = uiText(
        assessment.rateLimited
          ? "webFollowAlong:assessment_rate_limited"
          : "webFollowAlong:assessment_failed"
      );
      break;
  }

  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference * (1 - Math.min(elapsed / maxRecordingSeconds, 1));

  return (
    <div className="flex min-h-[calc(var(--tsz-viewport-height)-11rem)] flex-col justify-center py-2">
      <PracticeStage
        header={
          <header className="grid grid-cols-2 items-center gap-x-3 gap-y-3 px-1 sm:grid-cols-[1fr_minmax(8rem,12rem)_1fr]">
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
              {uiText("webFollowAlong:title")}
            </h1>
            <div className="col-span-2 row-start-2 mx-auto flex w-full max-w-48 flex-col gap-1.5 text-center sm:col-span-1 sm:col-start-2 sm:row-start-1">
              <span
                aria-hidden="true"
                className="text-sm font-semibold tabular-nums text-foreground-muted"
              >
                {question.position} / {total}
              </span>
              <span className="sr-only">
                {uiText("webFollowAlong:position", {
                  current: question.position,
                  total
                })}
              </span>
              <LearningProgressBar
                label={uiText("webFollowAlong:progress")}
                value={handled}
                max={total}
              />
            </div>
            {exitHref ? (
              <Button
                asChild
                variant="ghost"
                size="compact"
                className="justify-self-end"
              >
                <Link href={exitHref}>
                  {uiText("webFollowAlong:back_to_task")}
                </Link>
              </Button>
            ) : onFinish ? (
              <Button
                type="button"
                variant="outline"
                size="compact"
                className="justify-self-end"
                disabled={pendingSave}
                onClick={() => setFinishOpen(true)}
              >
                {uiText("webFollowAlong:end_practice")}
              </Button>
            ) : null}
          </header>
        }
      >
        {question.content_available ? (
          <>
            <PracticeStagePrompt className="flex justify-center">
              <Prompt
                runId={runId}
                question={question}
                transport={transport}
                demonstrationRef={demonstrationRef}
                onDemonstrationRequest={stopMyPlayback}
                onRefresh={onRefresh}
                playbackDisabled={
                  pendingSave || recording || phase === "requesting_microphone"
                }
              />
            </PracticeStagePrompt>
            <PracticeStageAction className="space-y-5">
              <div className="flex flex-col items-center text-center">
                <div className="relative grid size-[5.5rem] place-items-center">
                  {recording && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-1 rounded-full bg-danger/15 motion-safe:animate-ping"
                    />
                  )}
                  <svg
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -rotate-90"
                    width="88"
                    height="88"
                    viewBox="0 0 88 88"
                  >
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      className={
                        recording ? "text-border/70" : "text-transparent"
                      }
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={
                        recording ? ringOffset : ringCircumference
                      }
                      className={
                        recording
                          ? "text-danger transition-[stroke-dashoffset] duration-200"
                          : "text-transparent"
                      }
                    />
                  </svg>
                  <Button
                    type="button"
                    size="icon"
                    className={
                      recording
                        ? "relative z-10 size-[4.25rem] bg-danger text-white shadow-md hover:bg-danger/90"
                        : "relative z-10 size-[4.25rem] shadow-md"
                    }
                    aria-labelledby={recordingLabel}
                    aria-describedby={feedbackId}
                    disabled={
                      pendingSave ||
                      phase === "cancelling_assessment" ||
                      phase === "refreshing_question"
                    }
                    onClick={micAction}
                  >
                    <MicIcon className="size-7" aria-hidden />
                  </Button>
                </div>
                <span id={recordingLabel} className="mt-3 text-sm font-medium">
                  {micLabel}
                </span>
                <div
                  role="status"
                  className={cn(
                    "mt-1.5 text-sm leading-6 text-foreground-muted",
                    resultId &&
                      "mt-3 w-full max-w-sm rounded-2xl border px-4 py-3",
                    resultId &&
                      (confirmed
                        ? "border-success/25 bg-success-muted"
                        : "border-border bg-surface")
                  )}
                >
                  <div
                    className={
                      resultId
                        ? "flex items-center justify-center gap-2 text-base font-semibold text-foreground"
                        : undefined
                    }
                  >
                    {resultId && (
                      <ResultIcon
                        className={cn(
                          "size-5 shrink-0",
                          confirmed ? "text-success" : "text-foreground-muted"
                        )}
                        aria-hidden
                      />
                    )}
                    <span id={feedbackId}>{feedback}</span>
                    {recording && (
                      <span aria-hidden className="ml-2 tabular-nums">
                        {uiText("webFollowAlong:recording_time", {
                          elapsed,
                          limit: maxRecordingSeconds
                        })}
                      </span>
                    )}
                  </div>
                  {resultId && (
                    <p id={advanceHintId} className="mt-1">
                      {uiText("webFollowAlong:advance_records_result")}
                    </p>
                  )}
                </div>
                {resultWav && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="compact"
                      disabled={pendingSave || recording}
                      onClick={toggleMyRecording}
                    >
                      <AudioLines className="size-4" aria-hidden />
                      {uiText(
                        playingMine
                          ? "webFollowAlong:stop_playback"
                          : "webFollowAlong:play_my_recording"
                      )}
                    </Button>
                  </div>
                )}
                {(phase === "assessment_failed" ||
                  phase === "assessment_pending") && (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-3"
                    disabled={pendingSave}
                    onClick={() => void capture.retry()}
                  >
                    {uiText("webFollowAlong:retry_assessment")}
                  </Button>
                )}
              </div>

              <footer className="flex flex-col items-end justify-end gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center">
                {progressState === "saving" && (
                  <p role="status" className="text-sm text-foreground-muted">
                    {uiText("webFollowAlong:saving")}
                  </p>
                )}
                {progressState === "retry" ? (
                  <>
                    <p role="alert" className="text-sm text-danger">
                      {uiText("webFollowAlong:save_failed")}
                    </p>
                    <Button type="button" onClick={onRetry}>
                      {uiText("webFollowAlong:retry_progress")}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant={
                      resultId || !question.content_available
                        ? "default"
                        : "outline"
                    }
                    disabled={pendingSave || !canAdvance}
                    aria-describedby={resultId ? advanceHintId : undefined}
                    onClick={() => {
                      discard();
                      onAdvance(resultId);
                    }}
                  >
                    {uiText(
                      resultId || !question.content_available
                        ? "webFollowAlong:next"
                        : "webFollowAlong:skip"
                    )}
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                )}
              </footer>
            </PracticeStageAction>
          </>
        ) : (
          <PracticeStagePrompt className="flex flex-col items-center gap-6 py-12 text-center">
            <h2
              ref={unavailableHeading}
              tabIndex={-1}
              className="text-base text-foreground-muted focus:outline-hidden"
            >
              {uiText("webFollowAlong:question_unavailable")}
            </h2>
            {progressState === "retry" ? (
              <Button type="button" onClick={onRetry}>
                {uiText("webFollowAlong:retry_progress")}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={pendingSave || !canAdvance}
                onClick={() => {
                  discard();
                  onAdvance(null);
                }}
              >
                {uiText("webFollowAlong:next")}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            )}
          </PracticeStagePrompt>
        )}
      </PracticeStage>

      {finishOpen && onFinish && (
        <LibraryDialog
          title={uiText("webFollowAlong:end_title")}
          onClose={() => setFinishOpen(false)}
        >
          <p className="text-sm leading-6 text-foreground-muted">
            {uiText("webFollowAlong:end_description")}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFinishOpen(false)}
            >
              {uiText("webFollowAlong:keep_practising")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                setFinishOpen(false);
                discard();
                onFinish();
              }}
            >
              {uiText("webFollowAlong:end_practice")}
            </Button>
          </div>
        </LibraryDialog>
      )}
    </div>
  );
}
