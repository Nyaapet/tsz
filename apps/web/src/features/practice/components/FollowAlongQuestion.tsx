"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject
} from "react";
import {
  ArrowRight,
  AudioLines,
  ChevronDown,
  CircleCheck,
  Info,
  Mic,
  Volume2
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
import { useUserStore } from "@/stores/user";
import {
  followAlongNeedsRefresh,
  type FollowAlongTransport
} from "../follow-along";
import { maxRecordingSeconds } from "../follow-along-recording";
import { partsOfSpeech } from "../parts-of-speech";
import { useFollowAlongAttempt } from "../useFollowAlongAttempt";
import {
  PracticeStage,
  PracticeStageAction,
  PracticeStagePrompt
} from "./PracticeStage";
import { VoiceWaveButton, type VoiceWaveMode } from "./VoiceWaveButton";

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
  transport: FollowAlongTransport | null;
  playbackDisabled: boolean;
  demonstrationRef: RefObject<AudioButtonHandle | null>;
  onDemonstrationRequest: () => void;
  onRefresh: (signal: AbortSignal) => Promise<void>;
}) {
  const uiText = useWebText(webFollowAlong);
  const heading = useRef<HTMLHeadingElement>(null);
  const meaningsId = useId();
  const [expanded, setExpanded] = useState(false);
  const british = question.locale === "en-GB";
  const accentLabel = uiText(
    british ? "webFollowAlong:british" : "webFollowAlong:american"
  );
  const pronunciationLabel = uiText(
    british ? "webFollowAlong:play_british" : "webFollowAlong:play_american"
  );
  const pos = partsOfSpeech.find((tag) => tag === question.part_of_speech);
  const posLabel = question.part_of_speech
    ? pos
      ? uiText(`webFollowAlong:${pos}`)
      : question.part_of_speech
    : null;
  const seen = new Set<string>();
  const meanings = question.meanings.filter(({ text }) => {
    if (seen.has(text)) return false;
    seen.add(text);
    return true;
  });
  const userId = useUserStore((state) => state.user?.id);
  const autoKey = `follow-along-autoplay:${userId}`;
  const [autoplay, setAutoplay] = useState(() => {
    try {
      return !!transport && localStorage.getItem(autoKey) === "1";
    } catch {
      return false;
    }
  });
  const firstPlayback = useRef(true);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    // The next question may mount while the previous answer is still saving.
    if (!firstPlayback.current || playbackDisabled) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      firstPlayback.current = false;
      if (autoplay && !document.hidden) void demonstrationRef.current?.play();
    });
    return () => {
      cancelled = true;
    };
  }, [autoplay, demonstrationRef, playbackDisabled]);
  function toggleAutoplay() {
    firstPlayback.current = false;
    setAutoplay(!autoplay);
    if (autoplay) demonstrationRef.current?.stop();
    else void demonstrationRef.current?.play();
    try {
      localStorage.setItem(autoKey, autoplay ? "0" : "1");
    } catch {
      // The current question still works when storage is blocked.
    }
  }
  const phonetics = question.ipa ? (
    <span
      lang={question.locale}
      className="tsz-phonetics min-w-0 wrap-anywhere text-sm sm:text-base"
    >
      {question.ipa}
    </span>
  ) : null;

  function meaning({ text, cefr }: Question["meanings"][number]) {
    return (
      <li key={text} className="flex items-baseline gap-2.5">
        {cefr && (
          <span className="shrink-0 rounded-md bg-primary-muted px-1.5 py-0.5 text-xs font-semibold text-foreground">
            {cefr}
          </span>
        )}
        <span className="min-w-0 break-words">{text}</span>
      </li>
    );
  }

  return (
    <div className="w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div aria-hidden="true" className="flex flex-wrap items-center gap-1.5">
          {posLabel && (
            <span className="rounded-full bg-primary-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
              {posLabel}
            </span>
          )}
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
            {uiText("webFollowAlong:read_aloud")}
          </span>
        </div>
        {transport ? (
          <button
            type="button"
            role="switch"
            aria-checked={autoplay}
            aria-label={uiText("webFollowAlong:autoplay")}
            disabled={playbackDisabled}
            onClick={toggleAutoplay}
            className="-my-2 flex min-h-11 items-center gap-2 rounded-lg text-xs text-foreground-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
          >
            {uiText("webFollowAlong:autoplay_short")}
            <span
              aria-hidden
              className={cn(
                "flex h-5 w-8 items-center rounded-full p-0.5",
                autoplay ? "justify-end bg-primary" : "bg-foreground-subtle"
              )}
            >
              <span className="size-4 rounded-full bg-primary-foreground shadow-sm" />
            </span>
          </button>
        ) : (
          <span className="text-xs text-foreground-muted">{accentLabel}</span>
        )}
      </div>

      <div className="mt-2 flex flex-col items-center text-center sm:mt-3">
        <h2
          ref={heading}
          tabIndex={-1}
          className="max-w-full focus:outline-hidden"
        >
          <span className="sr-only">
            {uiText("webFollowAlong:read_aloud")}
            {posLabel ? ` ${posLabel} ` : " "}
          </span>
          <span
            lang={question.locale}
            className="block font-(family-name:--tsz-font-words) text-[clamp(1.85rem,5.2vw,3.5rem)] font-bold leading-[1.12] tracking-tight break-normal [overflow-wrap:anywhere] text-foreground"
          >
            {question.word}
          </span>
        </h2>

        <div className="mt-2 flex max-w-full items-center justify-center">
          {!transport ? (
            phonetics
          ) : playbackDisabled ? (
            <Button
              type="button"
              variant="ghost"
              disabled
              aria-label={pronunciationLabel}
              className="min-h-11 max-w-full border border-border/80 bg-muted/60 px-4 py-1 whitespace-normal"
            >
              <Volume2 className="size-4" aria-hidden />
              {accentLabel}
              {phonetics}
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
            >
              {accentLabel}
              {phonetics}
            </AudioButton>
          )}
        </div>
      </div>

      {meanings.length > 0 && (
        <div className="mx-auto mt-3 w-full max-w-xl rounded-2xl border border-border/60 bg-muted/50 px-3 py-2 text-left sm:mt-4 sm:px-5 sm:py-3">
          <ul className="space-y-1 text-sm leading-5 text-foreground sm:text-[15px] sm:leading-6">
            {meanings.slice(0, 3).map(meaning)}
          </ul>
          {meanings.length > 3 && (
            <>
              <ul
                id={meaningsId}
                hidden={!expanded}
                className="mt-2 space-y-2 text-sm leading-6 text-foreground sm:text-[15px]"
              >
                {meanings.slice(3).map(meaning)}
              </ul>
              <Button
                type="button"
                variant="ghost"
                size="compact"
                className="-ml-2 mt-1.5 text-primary"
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
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function FollowAlongQuestion({
  runId,
  question,
  handled,
  total,
  moreRounds = false,
  progressState,
  transport = api.followAlong,
  onExitReview,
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
  moreRounds?: boolean;
  progressState: "idle" | "saving" | "retry";
  transport?: FollowAlongTransport;
  exitHref?: string;
  onExitReview?: () => void;
  onRefresh: (signal: AbortSignal) => Promise<void>;
  onAdvance: (attemptId: string | null, event: MouseEvent) => void;
  onFinish?: () => void;
  onRetry: () => void;
}) {
  const uiText = useWebText(webFollowAlong);
  const review = !!onExitReview;
  const last = !moreRounds && question.position === total;
  const capture = useFollowAlongAttempt(
    runId,
    question.id,
    onRefresh,
    review ? null : transport
  );
  const { assessment, elapsed, level } = capture;
  const phase = assessment.phase;
  const recordingLabel = useId();
  const feedbackId = useId();
  const advanceHintId = useId();
  const [finishOpen, setFinishOpen] = useState(false);
  const [playingMine, setPlayingMine] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const demonstrationRef = useRef<AudioButtonHandle>(null);
  const myPlayback = useRef<{ element: HTMLAudioElement; url: string } | null>(
    null
  );
  const unavailableHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => unavailableHeading.current?.focus(), []);
  const recording = phase === "recording";
  const pendingSave = progressState !== "idle";
  const resultWav =
    assessment.phase === "recorded" ||
    (assessment.phase === "result" && assessment.outcome !== "no_speech")
      ? assessment.wav
      : null;

  const advanceButton = useRef<HTMLButtonElement>(null);
  const restoreMicFocus = useRef(false);
  useLayoutEffect(() => {
    // Both transitions replace the focused button. Respect intentional focus changes.
    if (document.activeElement === document.body) {
      if (resultWav) advanceButton.current?.focus({ preventScroll: true });
      else if (restoreMicFocus.current) {
        document
          .getElementById(`${recordingLabel}-button`)
          ?.focus({ preventScroll: true });
      }
    }
    restoreMicFocus.current = false;
  }, [resultWav, recordingLabel]);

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
    setPlaybackFailed(false);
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
    if (typeof URL.createObjectURL !== "function") {
      setPlaybackFailed(true);
      return;
    }
    setPlaybackFailed(false);
    demonstrationRef.current?.stop();
    const url = URL.createObjectURL(resultWav);
    const element = new Audio(url);
    myPlayback.current = { element, url };
    const finish = () => {
      if (myPlayback.current?.element === element) stopMyPlayback();
    };
    const fail = () => {
      if (myPlayback.current?.element !== element) return;
      stopMyPlayback();
      setPlaybackFailed(true);
    };
    element.onended = finish;
    element.onerror = fail;
    setPlayingMine(true);
    void element.play().catch(fail);
  }

  const canAdvance =
    phase === "recorded" ||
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

  let feedback = "";
  let micLabel = uiText("webFollowAlong:record_again");
  let micAction: () => void = () => {
    stopMyPlayback();
    void capture.start();
  };
  let waveMode: VoiceWaveMode = "idle";

  switch (assessment.phase) {
    case "ready":
      micLabel = uiText("webFollowAlong:start_recording");
      break;
    case "recording":
      feedback = uiText("webFollowAlong:recording");
      micLabel = uiText("webFollowAlong:stop_recording");
      micAction = capture.stopRecording;
      waveMode = "recording";
      break;
    case "requesting_microphone":
      feedback = uiText("webFollowAlong:requesting_microphone");
      micLabel = uiText("webFollowAlong:cancel_recording");
      micAction = () => void capture.cancel();
      waveMode = "busy";
      break;
    case "recorded":
      feedback = uiText("webFollowAlong:recorded");
      break;
    case "processing":
    case "assessing":
      feedback = uiText(
        review ? "webFollowAlong:processing" : "webFollowAlong:assessing"
      );
      micLabel = uiText(
        review
          ? "webFollowAlong:cancel_recording"
          : "webFollowAlong:cancel_assessment"
      );
      micAction = () => void capture.cancel();
      waveMode = "busy";
      break;
    case "cancelling_assessment":
    case "cancel_assessment_failed":
      feedback = uiText(`webFollowAlong:${assessment.phase}`);
      micLabel = uiText("webFollowAlong:cancel_assessment");
      micAction = () => void capture.cancel();
      waveMode = "busy";
      break;
    case "result":
      feedback =
        assessment.outcome === "confirmed"
          ? uiText("webFollowAlong:confirmed", { word: question.word })
          : uiText(`webFollowAlong:${assessment.outcome}`);
      break;
    case "recording_error":
      feedback = uiText(`webFollowAlong:${assessment.reason}`);
      break;
    case "refreshing_question":
      feedback = uiText("webFollowAlong:loading");
      micLabel = uiText("webFollowAlong:retry_progress");
      waveMode = "busy";
      break;
    case "question_refresh_failed":
      feedback = uiText("webFollowAlong:load_failed");
      micLabel = uiText("webFollowAlong:retry_progress");
      micAction = () => void capture.retry();
      waveMode = "retry";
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

  const showStatus = Boolean(feedback) || recording;
  const recordingProgress = Math.min(elapsed / maxRecordingSeconds, 1);

  const stageFooter = question.content_available ? (
    <footer className="flex min-h-11 items-center justify-end gap-2 px-1">
      {resultId && !pendingSave && (
        <p
          id={advanceHintId}
          className="mr-auto text-xs leading-5 text-foreground-muted sm:text-sm"
        >
          {uiText(
            last
              ? "webFollowAlong:finish_records_result"
              : "webFollowAlong:advance_records_result"
          )}
        </p>
      )}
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
          <Button
            type="button"
            className="min-h-11 sm:min-h-10"
            onClick={() => {
              stopMyPlayback();
              onRetry();
            }}
          >
            {uiText("webFollowAlong:retry_progress")}
          </Button>
        </>
      ) : (
        <Button
          type="button"
          ref={advanceButton}
          variant={resultWav ? "default" : "outline"}
          className={cn(
            "min-h-11 shrink-0",
            resultWav && "min-w-28 sm:min-w-36"
          )}
          disabled={pendingSave || !canAdvance}
          aria-describedby={
            resultId && !pendingSave ? advanceHintId : undefined
          }
          onKeyDown={(event) => {
            if (event.repeat && (event.key === "Enter" || event.key === " "))
              event.preventDefault();
          }}
          onClick={(event) => {
            // Keep the result until the server confirms the transition.
            stopMyPlayback();
            onAdvance(resultId, event);
          }}
        >
          {uiText(
            !resultWav
              ? "webFollowAlong:skip"
              : !last
                ? "webFollowAlong:next"
                : review
                  ? "webFollowAlong:review_done"
                  : "webFollowAlong:finish"
          )}
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      )}
    </footer>
  ) : undefined;

  return (
    <div className="flex min-h-[calc(var(--tsz-viewport-height)-11rem)] flex-col justify-center [@media(max-height:600px)]:-mt-3">
      <PracticeStage
        className="space-y-2 sm:space-y-3"
        header={
          <header className="space-y-1.5 px-1 sm:space-y-2.5">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <h1 className="inline-flex items-center gap-2 truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full bg-primary"
                />
                <span className="truncate">
                  {uiText(
                    review
                      ? "webFollowAlong:review_title"
                      : "webFollowAlong:title"
                  )}
                </span>
              </h1>
              <div className="whitespace-nowrap text-center text-sm tabular-nums text-foreground-muted">
                <span aria-hidden="true">
                  <span className="font-semibold text-foreground">
                    {question.position}
                  </span>
                  {" / "}
                  {total}
                </span>
                <span className="sr-only">
                  {uiText("webFollowAlong:position", {
                    current: question.position,
                    total
                  })}
                </span>
              </div>
              {onExitReview ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  className="justify-self-end"
                  onClick={onExitReview}
                >
                  {uiText("webFollowAlong:review_back")}
                </Button>
              ) : exitHref ? (
                <Button
                  asChild
                  variant="ghost"
                  size="compact"
                  className="justify-self-end whitespace-nowrap text-foreground-muted"
                >
                  <Link href={exitHref}>
                    {uiText("webFollowAlong:back_to_task")}
                  </Link>
                </Button>
              ) : onFinish ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="compact"
                  className="justify-self-end whitespace-nowrap text-foreground-muted"
                  disabled={pendingSave}
                  onClick={() => setFinishOpen(true)}
                >
                  {uiText("webFollowAlong:end_practice")}
                </Button>
              ) : (
                <span />
              )}
            </div>
            <LearningProgressBar
              label={uiText("webFollowAlong:progress")}
              value={handled}
              max={total}
            />
          </header>
        }
        footer={stageFooter}
      >
        {question.content_available ? (
          <>
            <PracticeStagePrompt className="px-4 py-3 sm:px-8 sm:py-4">
              <Prompt
                runId={runId}
                question={question}
                transport={review ? null : transport}
                demonstrationRef={demonstrationRef}
                onDemonstrationRequest={stopMyPlayback}
                onRefresh={onRefresh}
                playbackDisabled={
                  pendingSave || recording || phase === "requesting_microphone"
                }
              />
            </PracticeStagePrompt>
            <PracticeStageAction className="px-3 py-2 sm:px-6 sm:py-3">
              <div className="flex min-h-28 flex-col items-center justify-center gap-1.5 text-center sm:min-h-32">
                {review && (
                  <p className="text-xs leading-5 text-foreground-muted">
                    {uiText("webFollowAlong:review_note")}
                  </p>
                )}
                <div
                  role="status"
                  className={cn(
                    !showStatus || recording
                      ? "sr-only"
                      : "text-sm leading-5 text-foreground-muted"
                  )}
                >
                  <div
                    className={cn(
                      resultWav &&
                        "flex items-center justify-center gap-2 text-base font-semibold text-foreground"
                    )}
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
                    <span id={feedbackId} className="wrap-anywhere">
                      {feedback}
                    </span>
                  </div>
                  {resultId && !confirmed && (
                    <p className="mt-1">{uiText("webFollowAlong:compare")}</p>
                  )}
                </div>
                {resultWav ? (
                  <>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 px-3"
                        disabled={progressState === "saving"}
                        onClick={toggleMyRecording}
                      >
                        <AudioLines
                          className={cn(
                            "size-4",
                            playingMine &&
                              "text-primary motion-safe:animate-pulse"
                          )}
                          aria-hidden
                        />
                        {uiText(
                          playingMine
                            ? "webFollowAlong:stop_playback"
                            : "webFollowAlong:play_my_recording"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 px-3"
                        disabled={pendingSave}
                        onClick={(event) => {
                          restoreMicFocus.current =
                            event.currentTarget === document.activeElement;
                          micAction();
                        }}
                      >
                        <Mic className="size-4" aria-hidden />
                        {micLabel}
                      </Button>
                    </div>
                    {playbackFailed && (
                      <p role="alert" className="text-sm text-danger">
                        {uiText("webFollowAlong:replay_failed")}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <VoiceWaveButton
                      mode={waveMode}
                      level={level}
                      progress={recordingProgress}
                      labelId={recordingLabel}
                      describedById={showStatus ? feedbackId : undefined}
                      disabled={
                        pendingSave ||
                        phase === "cancelling_assessment" ||
                        phase === "refreshing_question"
                      }
                      onClick={micAction}
                    />
                    <label
                      id={recordingLabel}
                      htmlFor={`${recordingLabel}-button`}
                      className="-mt-1 flex min-h-7 cursor-pointer items-center justify-center gap-2 px-4 text-sm font-semibold text-foreground"
                    >
                      {micLabel}
                      {recording && (
                        <span
                          aria-hidden="true"
                          className="rounded-full bg-danger-highlight px-2.5 py-0.5 text-xs font-semibold tabular-nums text-danger"
                        >
                          {uiText("webFollowAlong:recording_time", {
                            elapsed,
                            limit: maxRecordingSeconds
                          })}
                        </span>
                      )}
                    </label>
                  </>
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
                onClick={(event) => {
                  discard();
                  onAdvance(null, event);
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
