import type { SkillRemedy, SubmitLearningTranslation } from "@tsz/types";
import type { HttpClient } from "./http";
import { learningOptions } from "./learning-capabilities";
import { validateRuntimeSchema } from "./runtime-schema";

function decode(value: unknown): SkillRemedy {
  const result = validateRuntimeSchema("SkillRemedy", value);
  if (!result.valid) throw new Error("练习响应不符合接口契约");
  return value as SkillRemedy;
}
export function createSkillEndpoints(http: HttpClient) {
  return {
    nextRemedy: (id: string, key: string, options?: { signal?: AbortSignal }) =>
      http
        .post<unknown>(
          `/me/learning-runs/${id}/remedies/next`,
          { idempotency_key: key },
          learningOptions(options)
        )
        .then(decode),
    translateRemedy: (
      id: string,
      remedyId: string,
      body: SubmitLearningTranslation,
      options?: { signal?: AbortSignal }
    ) =>
      http
        .post<unknown>(
          `/me/learning-runs/${id}/remedies/${remedyId}/translation`,
          body,
          learningOptions(options)
        )
        .then(decode),
    answerRemedy: (
      id: string,
      remedyId: string,
      body: { idempotency_key: string; answer: string },
      options?: { signal?: AbortSignal }
    ) =>
      http
        .post<unknown>(
          `/me/learning-runs/${id}/remedies/${remedyId}/answers`,
          body,
          learningOptions(options)
        )
        .then(decode)
  };
}
