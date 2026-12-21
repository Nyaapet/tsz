import { ClientResponseError } from "./client-response-error";
import type {
  StarterCourse,
  StarterPlan,
  CreateLearningPlan,
  PreviewLearningPlan,
  LearningPlanPreview,
  LearningPlan,
  LearningPlanPage,
  FeaturedLearningPlan,
  StudyOverview,
  StudyTaskPage,
  StudyTaskQuery,
  StartLearningRun,
  StartLearningRunResponse,
  LearningPageQuery,
  PreviewLearningCycle,
  CreateLearningCycle,
  LearningCyclePreview,
  LearningCycle,
  LearningCyclePage,
  LearningPlanRunPage
} from "@tsz/types";
import type { HttpClient } from "./http";
import { classOptions, type ClassVersion } from "./class-version";
import { learningOptions } from "./learning-capabilities";
import {
  validateRuntimeSchema,
  type RuntimeSchemaRoot
} from "./runtime-schema";
type Options = { signal?: AbortSignal };
function decode<T>(root: RuntimeSchemaRoot, value: unknown): T {
  const result = validateRuntimeSchema(root, value);
  if (!result.valid)
    throw new ClientResponseError(
      `学习计划响应不符合接口契约：${result.path} (${result.reason})`
    );
  return value as T;
}
function query(q: LearningPageQuery | StudyTaskQuery) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q))
    if (v !== undefined) p.set(k, String(v));
  const encoded = p.toString();
  return encoded ? `?${encoded}` : "";
}
export function createLearningPlanEndpoints(
  http: HttpClient,
  version?: ClassVersion
) {
  async function studyOptions(o?: Options) {
    const options = learningOptions(o);
    if (!version) return options;
    return {
      ...options,
      headers: {
        ...options.headers,
        ...classOptions(await version("student")).headers
      }
    };
  }
  const base = "/me/learning-plans";
  return {
    starterCourse: (o?: Options) =>
      http
        .get<unknown>("/me/starter-course", learningOptions(o))
        .then((v) => decode<StarterCourse>("StarterCourse", v)),
    starterPractice: (
      input: { group_id: string; fingerprint: string },
      o?: Options
    ) =>
      http
        .post<unknown>("/me/starter-course/practice", input, learningOptions(o))
        .then((v) => decode<StarterPlan>("StarterPlan", v)),
    overview: async (o?: Options) =>
      http
        .get<unknown>("/me/study-overview", await studyOptions(o))
        .then((v) => decode<StudyOverview>("StudyOverview", v)),
    studyTasks: async (q: StudyTaskQuery = {}, o?: Options) =>
      http
        .get<unknown>("/me/study-tasks" + query(q), await studyOptions(o))
        .then((v) => decode<StudyTaskPage>("StudyTaskPage", v)),
    featured: (o?: Options) =>
      http
        .get<unknown>(`${base}/featured`, learningOptions(o))
        .then((v) => decode<FeaturedLearningPlan>("FeaturedLearningPlan", v)),
    preview: (
      data: PreviewLearningPlan,
      {
        includeReadiness = true,
        ...options
      }: Options & { includeReadiness?: boolean } = {}
    ) =>
      http
        .post<unknown>(
          `${base}/preview`,
          data,
          learningOptions(
            options,
            includeReadiness
              ? "practice-readiness-v1,multiselect-diagnostics-v1"
              : "multiselect-diagnostics-v1"
          )
        )
        .then((v) => decode<LearningPlanPreview>("LearningPlanPreview", v)),
    create: (data: CreateLearningPlan, o?: Options) =>
      http
        .post<unknown>(base, data, learningOptions(o))
        .then((v) => decode<LearningPlan>("LearningPlan", v)),
    list: (q: LearningPageQuery = {}, o?: Options) =>
      http
        .get<unknown>(`${base}${query(q)}`, learningOptions(o))
        .then((v) => decode<LearningPlanPage>("LearningPlanPage", v)),
    detail: (id: string, o?: Options) =>
      http
        .get<unknown>(`${base}/${id}`, learningOptions(o))
        .then((v) => decode<LearningPlan>("LearningPlan", v)),
    rename: (
      id: string,
      data: { expected_revision: number; name: string },
      o?: Options
    ) =>
      http
        .patch<unknown>(`${base}/${id}`, data, learningOptions(o))
        .then((v) => decode<LearningPlan>("LearningPlan", v)),
    archive: (id: string, data: { expected_revision: number }, o?: Options) =>
      http
        .post<unknown>(`${base}/${id}/archive`, data, learningOptions(o))
        .then((v) => decode<LearningPlan>("LearningPlan", v)),
    start: (
      id: string,
      data: StartLearningRun,
      {
        includeInitialQuestions,
        preferFirstWindow,
        ...options
      }: Options & {
        includeInitialQuestions?: boolean;
        preferFirstWindow?: boolean;
      } = {}
    ) =>
      http
        .post<unknown>(
          `${base}/${id}/runs`,
          data,
          learningOptions(
            options,
            includeInitialQuestions
              ? preferFirstWindow
                ? "start-page-v1,first-window-v1"
                : "start-page-v1"
              : undefined
          )
        )
        .then((v) =>
          decode<StartLearningRunResponse>("StartLearningRunResponse", v)
        ),
    history: (id: string, q: LearningPageQuery = {}, o?: Options) =>
      http
        .get<unknown>(`${base}/${id}/runs${query(q)}`, learningOptions(o))
        .then((v) => decode<LearningPlanRunPage>("LearningPlanRunPage", v)),
    cyclePreview: (id: string, data: PreviewLearningCycle, o?: Options) =>
      http
        .post<unknown>(
          `${base}/${id}/cycles/preview`,
          data,
          learningOptions(o, "multiselect-diagnostics-v1")
        )
        .then((v) => decode<LearningCyclePreview>("LearningCyclePreview", v)),
    cycleCreate: (id: string, data: CreateLearningCycle, o?: Options) =>
      http
        .post<unknown>(`${base}/${id}/cycles`, data, learningOptions(o))
        .then((v) => decode<LearningCycle>("LearningCycle", v)),
    cycles: (id: string, q: LearningPageQuery = {}, o?: Options) =>
      http
        .get<unknown>(`${base}/${id}/cycles${query(q)}`, learningOptions(o))
        .then((v) => decode<LearningCyclePage>("LearningCyclePage", v))
  };
}
