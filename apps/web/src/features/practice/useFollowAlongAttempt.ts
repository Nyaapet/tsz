"use client";

import { randomUuid } from "@tsz/shared";
import { useEffect, useRef, useState } from "react";
import { HttpError } from "@tsz/api-client";
import type { FollowAlongOutcome } from "@tsz/types";
import {
  FollowAlongRecordingError,
  maxRecordingSeconds,
  recordFollowAlong
} from "./follow-along-recording";

import {
  followAlongNeedsRefresh,
  type FollowAlongTransport
} from "./follow-along";

type RecordingFailure = FollowAlongRecordingError["reason"];

type Attempt = { id: string; wav: Blob };
type Assessment =
  | {
      phase:
        | "ready"
        | "requesting_microphone"
        | "processing"
        | "refreshing_question"
        | "question_refresh_failed";
    }
  | { phase: "recording"; startedAt: number }
  | {
      phase: "assessing" | "assessment_failed" | "assessment_pending";
      attempt: Attempt;
      rateLimited?: boolean;
    }
  | {
      phase: "cancelling_assessment" | "cancel_assessment_failed";
      attemptId: string;
    }
  | {
      phase: "result";
      outcome: FollowAlongOutcome;
      attemptId: string;
      wav: Blob;
    }
  | { phase: "recorded"; wav: Blob }
  | { phase: "recording_error"; reason: RecordingFailure };

export function useFollowAlongAttempt(
  runId: string,
  questionId: string,
  refreshQuestion: (signal: AbortSignal) => Promise<void>,
  transport: FollowAlongTransport | null
) {
  const [assessment, setAssessment] = useState<Assessment>({ phase: "ready" });
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const request = useRef<AbortController | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const recordingStartedAt =
    assessment.phase === "recording" ? assessment.startedAt : null;

  useEffect(() => {
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    if (recordingStartedAt === null) return;
    const timer = setInterval(() => {
      const seconds = (performance.now() - recordingStartedAt) / 1_000;
      setElapsed(Math.min(maxRecordingSeconds, Math.floor(seconds)));
    }, 250);
    return () => clearInterval(timer);
  }, [recordingStartedAt]);

  function discard() {
    request.current?.abort();
    request.current = null;
    stop.current = null;
    setLevel(0);
    setAssessment({ phase: "ready" });
  }

  async function refresh(controller: AbortController) {
    setAssessment({ phase: "refreshing_question" });
    try {
      await refreshQuestion(controller.signal);
      if (!controller.signal.aborted) setAssessment({ phase: "ready" });
    } catch {
      if (!controller.signal.aborted)
        setAssessment({ phase: "question_refresh_failed" });
    }
  }

  async function assess(attempt: Attempt, controller: AbortController) {
    if (!transport) {
      setAssessment({ phase: "recorded", wav: attempt.wav });
      return;
    }
    setAssessment({ phase: "assessing", attempt });
    try {
      const result = await transport.assess(
        runId,
        questionId,
        attempt.id,
        attempt.wav,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      if (result.attempt_id !== attempt.id)
        throw new Error("Assessment returned a different attempt");
      setAssessment({
        phase: "result",
        outcome: result.outcome,
        attemptId: attempt.id,
        wav: attempt.wav
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (followAlongNeedsRefresh(error)) {
        await refresh(controller);
        return;
      }
      setAssessment({
        phase:
          error instanceof HttpError &&
          error.code === "follow_along_attempt_in_progress"
            ? "assessment_pending"
            : "assessment_failed",
        attempt,
        rateLimited:
          error instanceof HttpError && error.code === "speech_rate_limited"
      });
    }
  }

  async function start() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setElapsed(0);
    setLevel(0);
    setAssessment({ phase: "requesting_microphone" });
    try {
      const wav = await recordFollowAlong(
        controller.signal,
        (stopRecording) => {
          if (controller.signal.aborted) return;
          stop.current = stopRecording;
          setAssessment({ phase: "recording", startedAt: performance.now() });
        },
        () => {
          if (controller.signal.aborted) return;
          stop.current = null;
          setLevel(0);
          setAssessment({ phase: "processing" });
        },
        (next) => {
          if (!controller.signal.aborted) setLevel(next);
        }
      );
      if (!controller.signal.aborted)
        await assess({ id: randomUuid(), wav }, controller);
    } catch (error) {
      if (!controller.signal.aborted)
        setAssessment({
          phase: "recording_error",
          reason:
            error instanceof FollowAlongRecordingError
              ? error.reason
              : "recording_failed"
        });
    } finally {
      if (request.current === controller) {
        request.current = null;
        stop.current = null;
        setLevel(0);
      }
    }
  }

  function stopRecording() {
    const stopCapture = stop.current;
    if (!stopCapture) return;
    stop.current = null;
    setLevel(0);
    setAssessment({ phase: "processing" });
    stopCapture();
  }

  async function retry() {
    if (
      request.current ||
      !(
        assessment.phase === "assessment_failed" ||
        assessment.phase === "assessment_pending" ||
        assessment.phase === "question_refresh_failed"
      )
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    try {
      if (assessment.phase === "question_refresh_failed")
        await refresh(controller);
      else if ("attempt" in assessment)
        await assess(assessment.attempt, controller);
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  async function cancel() {
    if (
      assessment.phase === "processing" ||
      assessment.phase === "requesting_microphone"
    ) {
      discard();
      return;
    }
    const attemptId =
      assessment.phase === "assessing"
        ? assessment.attempt.id
        : assessment.phase === "cancel_assessment_failed"
          ? assessment.attemptId
          : null;
    if (!attemptId || !transport) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setAssessment({ phase: "cancelling_assessment", attemptId });
    try {
      await transport.cancel(runId, questionId, attemptId, {
        signal: controller.signal
      });
      if (!controller.signal.aborted) setAssessment({ phase: "ready" });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (followAlongNeedsRefresh(error)) {
        await refresh(controller);
      } else {
        setAssessment({ phase: "cancel_assessment_failed", attemptId });
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return {
    assessment,
    elapsed,
    level,
    start,
    stopRecording,
    retry,
    cancel,
    discard
  };
}
