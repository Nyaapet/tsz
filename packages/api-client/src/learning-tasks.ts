import { createSkillEndpoints } from "./learning-skills";
import type {
  CreateLearningTask,
  PreviewLearningTask,
  StartLearningRun,
  SubmitLearningAnswer,
  LearningTask,
  LearningTaskDetail,
  LearningTaskPage,
  LearningPreview,
  LearningRun,
  LearningRunPage,
  LearningQuestionPageResponse,
  LearningAnswerReceipt,
  LearningTranslationReceipt,
  SubmitLearningTranslation,
  LearningPageQuery,
  LearningCapabilities,
  LearningQuestionAudio,
  LearningChoiceExplanation,
  RecognizeHandwriting,
  HandwritingRecognition,
  FollowAlongAssessment,
  FollowAlongAudio
} from "@tsz/types";
import type { HttpClient } from "./http";
import { learningOptions } from "./learning-capabilities";
import {
  validateRuntimeSchema,
  type RuntimeSchemaRoot
} from "./runtime-schema";
type Options = { signal?: AbortSignal };
function decode<T>(root: RuntimeSchemaRoot, value: unknown): T {
  const result = validateRuntimeSchema(root, value);
  if (!result.valid)
    throw new Error(
      `学习响应不符合接口契约：${result.path} (${result.reason})`
    );
  return value as T;
}
function query(q: LearningPageQuery) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q))
    if (v !== undefined) p.set(k, String(v));
  const encoded = p.toString();
  return encoded ? `?${encoded}` : "";
}
function followAlongPath(runId: string, questionId: string) {
  return `/me/learning-runs/${runId}/questions/${questionId}/follow-along`;
}

export function createLearningTaskEndpoints(http: HttpClient) {
  return {
    ...createSkillEndpoints(http),
    capabilities: (o?: Options) =>
      http
        .get<unknown>(
          "/me/learning-capabilities",
          learningOptions(o, "class-task-v2")
        )
        .then((v) => decode<LearningCapabilities>("LearningCapabilities", v)),
    preview: (data: PreviewLearningTask, o?: Options) =>
      http
        .post<unknown>("/me/learning-tasks/preview", data, learningOptions(o))
        .then((v) => decode<LearningPreview>("LearningPreview", v)),
    create: (data: CreateLearningTask, o?: Options) =>
      http
        .post<unknown>("/me/learning-tasks", data, learningOptions(o))
        .then((v) => decode<LearningTask>("LearningTask", v)),
    list: (q: LearningPageQuery = {}, o?: Options) =>
      http
        .get<unknown>(`/me/learning-tasks${query(q)}`, learningOptions(o))
        .then((v) => decode<LearningTaskPage>("LearningTaskPage", v)),
    detail: (id: string, o?: Options) =>
      http
        .get<unknown>(`/me/learning-tasks/${id}`, learningOptions(o))
        .then((v) => decode<LearningTaskDetail>("LearningTaskDetail", v)),
    rename: (
      id: string,
      data: { expected_revision: number; name: string },
      o?: Options
    ) =>
      http
        .patch<unknown>(`/me/learning-tasks/${id}`, data, learningOptions(o))
        .then((v) => decode<LearningTask>("LearningTask", v)),
    archive: (id: string, data: { expected_revision: number }, o?: Options) =>
      http
        .post<unknown>(
          `/me/learning-tasks/${id}/archive`,
          data,
          learningOptions(o)
        )
        .then((v) => decode<LearningTask>("LearningTask", v)),
    start: (id: string, data: StartLearningRun, o?: Options) =>
      http
        .post<unknown>(
          `/me/learning-tasks/${id}/runs`,
          data,
          learningOptions(o)
        )
        .then((v) => decode<LearningRun>("LearningRun", v)),
    history: (id: string, q: LearningPageQuery = {}, o?: Options) =>
      http
        .get<unknown>(
          `/me/learning-tasks/${id}/runs${query(q)}`,
          learningOptions(o)
        )
        .then((v) => decode<LearningRunPage>("LearningRunPage", v)),
    run: (id: string, o?: Options) =>
      http
        .get<unknown>(`/me/learning-runs/${id}`, learningOptions(o))
        .then((v) => decode<LearningRun>("LearningRun", v)),
    continuePhase: (runId: string, phaseId: string, o?: Options) =>
      http
        .post<unknown>(
          `/me/learning-runs/${runId}/phases/${phaseId}/continue`,
          undefined,
          learningOptions(o)
        )
        .then((v) => decode<LearningRun>("LearningRun", v)),
    questions: (
      id: string,
      q: LearningPageQuery = {},
      {
        includeCurrentRun,
        ...options
      }: Options & { includeCurrentRun?: boolean } = {}
    ) =>
      http
        .get<unknown>(
          `/me/learning-runs/${id}/questions${query(q)}`,
          learningOptions(
            options,
            includeCurrentRun ? "run-page-v1" : undefined
          )
        )
        .then((v) =>
          decode<LearningQuestionPageResponse>(
            "LearningQuestionPageResponse",
            v
          )
        ),
    choiceExplanation: (id: string, questionId: string, o?: Options) =>
      http
        .get<unknown>(
          `/me/learning-runs/${id}/questions/${questionId}/choice-explanation`,
          learningOptions(o)
        )
        .then((v) =>
          decode<LearningChoiceExplanation>("LearningChoiceExplanation", v)
        ),
    audio: (id: string, questionId: string, accent: "uk" | "us", o?: Options) =>
      http
        .get<unknown>(
          `/me/learning-runs/${id}/questions/${questionId}/audio?accent=${accent}`,
          learningOptions(o)
        )
        .then((v) => decode<LearningQuestionAudio>("LearningQuestionAudio", v)),
    practiceAudio: (path: string, signal: AbortSignal) => {
      if (
        !/^\/me\/learning-runs\/[0-9a-f-]{36}\/questions\/[0-9a-f-]{36}\/practice-audio\/(follow|(uk|us)(-strong|-weak)?)$/.test(
          path
        )
      )
        throw new Error("无效的练习音频地址");
      return http.getBlob(path, learningOptions({ signal }));
    },
    followAlongAudio: (id: string, questionId: string, o?: Options) =>
      http
        .get<unknown>(
          `${followAlongPath(id, questionId)}/audio`,
          learningOptions(o)
        )
        .then((v) => decode<FollowAlongAudio>("FollowAlongAudio", v)),
    assessFollowAlong: (
      id: string,
      questionId: string,
      attemptId: string,
      wav: Blob,
      o?: Options
    ) =>
      http
        .putBlob<unknown>(
          `${followAlongPath(id, questionId)}/attempts/${attemptId}`,
          wav,
          learningOptions(o)
        )
        .then((v) => decode<FollowAlongAssessment>("FollowAlongAssessment", v)),
    cancelFollowAlong: (
      id: string,
      questionId: string,
      attemptId: string,
      o?: Options
    ) =>
      http.del<void>(
        `${followAlongPath(id, questionId)}/attempts/${attemptId}`,
        undefined,
        learningOptions(o)
      ),
    recognizeHandwriting: (
      id: string,
      questionId: string,
      data: RecognizeHandwriting,
      o?: Options
    ) =>
      http
        .post<unknown>(
          `/me/learning-runs/${id}/questions/${questionId}/handwriting`,
          data,
          learningOptions(o)
        )
        .then((v) =>
          decode<HandwritingRecognition>("HandwritingRecognition", v)
        ),
    translation: (
      id: string,
      questionId: string,
      data: SubmitLearningTranslation,
      o?: Options
    ) =>
      http
        .post<unknown>(
          `/me/learning-runs/${id}/questions/${questionId}/translation`,
          data,
          learningOptions(o)
        )
        .then((v) =>
          decode<LearningTranslationReceipt>("LearningTranslationReceipt", v)
        ),
    answer: (id: string, data: SubmitLearningAnswer, o?: Options) =>
      http
        .post<unknown>(
          `/me/learning-runs/${id}/answers`,
          data,
          learningOptions(o)
        )
        .then((v) => decode<LearningAnswerReceipt>("LearningAnswerReceipt", v))
  };
}
