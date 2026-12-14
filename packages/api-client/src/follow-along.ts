import type {
  FollowAlongAdvance,
  FollowAlongAssessment,
  FollowAlongAudio,
  FollowAlongAvailability,
  FollowAlongEntry,
  FollowAlongOperation,
  FollowAlongRun
} from "@tsz/types";
import type { HttpClient } from "./http";
import {
  validateRuntimeSchema,
  type RuntimeSchemaRoot
} from "./runtime-schema";

import { learningOptions } from "./learning-capabilities";

type Options = { signal?: AbortSignal };

function decode<T>(root: RuntimeSchemaRoot, value: unknown): T {
  const result = validateRuntimeSchema(root, value);
  if (!result.valid) {
    throw new Error(
      `Invalid follow-along response at ${result.path} (${result.reason})`
    );
  }
  return value as T;
}

function wordlistPath(id: string) {
  return `/me/wordlists/${id}/follow-along`;
}

function runPath(id: string) {
  return `/me/follow-along-runs/${id}`;
}

function attemptPath(id: string, questionId: string, attemptId: string) {
  return `${runPath(id)}/questions/${questionId}/attempts/${attemptId}`;
}

export function createFollowAlongEndpoints(http: HttpClient) {
  return {
    entry: (id: string, options?: Options) =>
      http
        .get<unknown>(
          `${wordlistPath(id)}/entry`,
          learningOptions(options, "follow-along-readiness-v1")
        )
        .then((value) => decode<FollowAlongEntry>("FollowAlongEntry", value)),
    availability: (id: string, options?: Options) =>
      http
        .get<unknown>(
          wordlistPath(id),
          learningOptions(options, "follow-along-readiness-v1")
        )
        .then((value) =>
          decode<FollowAlongAvailability>("FollowAlongAvailability", value)
        ),
    start: (id: string, data: FollowAlongOperation, options?: Options) =>
      http
        .post<unknown>(wordlistPath(id), data, options)
        .then((value) => decode<FollowAlongRun>("FollowAlongRun", value)),
    run: (id: string, options?: Options) =>
      http
        .get<unknown>(runPath(id), options)
        .then((value) => decode<FollowAlongRun>("FollowAlongRun", value)),
    audio: (id: string, questionId: string, options?: Options) =>
      http
        .get<unknown>(`${runPath(id)}/questions/${questionId}/audio`, options)
        .then((value) => decode<FollowAlongAudio>("FollowAlongAudio", value)),
    assess: (
      id: string,
      questionId: string,
      attemptId: string,
      wav: Blob,
      options?: Options
    ) =>
      http
        .putBlob<unknown>(attemptPath(id, questionId, attemptId), wav, options)
        .then((value) =>
          decode<FollowAlongAssessment>("FollowAlongAssessment", value)
        ),
    cancel: (
      id: string,
      questionId: string,
      attemptId: string,
      options?: Options
    ) =>
      http.del<void>(
        attemptPath(id, questionId, attemptId),
        undefined,
        options
      ),
    advance: (id: string, data: FollowAlongAdvance, options?: Options) =>
      http
        .post<unknown>(`${runPath(id)}/advance`, data, options)
        .then((value) => decode<FollowAlongRun>("FollowAlongRun", value)),
    finish: (id: string, data: FollowAlongOperation, options?: Options) =>
      http
        .post<unknown>(`${runPath(id)}/finish`, data, options)
        .then((value) => decode<FollowAlongRun>("FollowAlongRun", value))
  };
}
