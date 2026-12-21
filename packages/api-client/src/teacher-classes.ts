import type {
  StudentClass,
  StudentClassMembers,
  StudentClassTask,
  StudentClassReading,
  StudentClassSource,
  ClassPage,
  ClassRequest,
  ClassSort,
  ClassMember,
  ClassStudy,
  ClassStudyList,
  WordlistItems,
  WordlistItemsQuery,
  ClassSources,
  ClassWordlistQuery,
  LibrarySelectionInput,
  LibrarySelection,
  ClassTask,
  ClassTaskQuestionTypes,
  ClassTaskQuestionTypesV2,
  TaskPreviewV2,
  TaskPreviewMembers,
  TaskPreviewMembersInput,
  TaskDraftV2,
  AssignmentPublication,
  LearningQuestionAudio,
  ClassRemedy,
  TaskDraft,
  TaskPreview,
  ClassTaskDetail,
  SourceEdit,
  SourcePreview,
  ClassConfirmation,
  ClassResponse,
  JoinInfo,
  ClassTurn,
  ClassWork,
  ClassAnswer,
  ClassTranslationReceipt,
  SubmitLearningTranslation,
  FollowAlongAudio,
  FollowAlongAssessment,
  ClassSearch,
  ClassTaskSearch,
  ClassNameSuggestionQuery,
  ClassNameSuggestions,
  CreateTeacherClass,
  TeacherClass,
  TeacherClassList
} from "@tsz/types";
import type { HttpClient } from "./http";
import { validateRuntimeSchema } from "./runtime-schema";
import { ClientResponseError } from "./client-response-error";

import { classOptions, type ClassVersion } from "./class-version";
type Responses = {
  ClassTaskQuestionTypesV2: ClassTaskQuestionTypesV2;
  TaskPreviewV2: TaskPreviewV2;
  TaskPreviewMembers: TaskPreviewMembers;
  ClassRemedy: ClassRemedy;
  LearningQuestionAudio: LearningQuestionAudio;
  JoinInfo: JoinInfo;
  ClassStudy: ClassStudy;
  ClassStudyList: ClassStudyList;
  WordlistItems: WordlistItems;
  ClassSources: ClassSources;
  LibrarySelection: LibrarySelection;
  SourcePreview: SourcePreview;
  ClassTaskDetail: ClassTaskDetail;
  ClassTaskQuestionTypes: ClassTaskQuestionTypes;
  TaskPreview: TaskPreview;
  ClassTask: ClassTask;
  ClassTurn: ClassTurn;
  ClassTranslationReceipt: ClassTranslationReceipt;
  FollowAlongAudio: FollowAlongAudio;
  FollowAlongAssessment: FollowAlongAssessment;
  ClassAnswer: ClassAnswer;
  JoinList: ClassPage<JoinInfo>;
  ClassRequests: ClassPage<ClassRequest>;
  ClassMembers: ClassPage<ClassMember>;
  ClassTasks: ClassPage<ClassTask>;
  ClassWork: ClassWork;
  ClassWorks: ClassPage<ClassWork>;
  StudentClass: StudentClass;
  StudentClasses: ClassPage<StudentClass>;
  StudentClassTasks: ClassPage<StudentClassTask>;
  StudentClassTask: StudentClassTask;
  StudentClassSources: ClassPage<StudentClassSource>;
  StudentClassReading: StudentClassReading;
  StudentClassMembers: StudentClassMembers;
  TeacherClass: TeacherClass;
  TeacherClassList: TeacherClassList;
  ClassNameSuggestions: ClassNameSuggestions;
};
function decode<K extends keyof Responses>(
  schema: K,
  value: unknown
): Responses[K] {
  const check = validateRuntimeSchema(schema, value);
  if (!check.valid)
    throw new ClientResponseError(`${schema}: ${check.path} (${check.reason})`);
  return value as Responses[K];
}

type Options = { signal?: AbortSignal };
function search(
  query:
    | WordlistItemsQuery
    | (ClassTaskSearch & {
        task_id?: string;
        class_id?: string;
        sort?: ClassSort;
        code?: string;
        kind?: ClassNameSuggestionQuery["kind"];
        school_name?: string;
      })
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== "") params.set(key, String(value));
  const encoded = params.toString();
  return encoded ? "?" + encoded : "";
}
const segment = encodeURIComponent;
const studentPath = (id: string) => "/me/classes/" + segment(id);
const classPath = (id: string) => "/teacher/classes/" + segment(id);
const workPath = (id: string) => "/me/class-tasks/" + segment(id);
const questionPath = (id: string, question: string) =>
  workPath(id) + "/questions/" + segment(question);
const remedyPath = (id: string, question: string) =>
  workPath(id) + "/remedies/" + segment(question);
type ExerciseOptions = Options & { remedy?: boolean };
const exercisePath = (id: string, question: string, opts?: ExerciseOptions) =>
  opts?.remedy ? remedyPath(id, question) : questionPath(id, question);
const attemptPath = (
  id: string,
  question: string,
  attempt: string,
  opts?: ExerciseOptions
) =>
  exercisePath(id, question, opts) +
  "/follow-along/attempts/" +
  segment(attempt);

export function discoverClassTypes(http: HttpClient, opts?: Options) {
  return http
    .get<unknown>("/teacher/task-question-types", classOptions("v2", opts))
    .then((value) => {
      if (
        typeof value === "object" &&
        value !== null &&
        "assignment_version" in value
      ) {
        if (value.assignment_version !== 2)
          throw new ClientResponseError(
            "ClassTaskQuestionTypes: $.assignment_version (unsupported version)"
          );
        return decode("ClassTaskQuestionTypesV2", value);
      }
      return decode("ClassTaskQuestionTypes", value);
    });
}

export function createTeacherClassEndpoints(
  http: HttpClient,
  version: ClassVersion = async () => "v1"
) {
  const student = async (opts?: ExerciseOptions) =>
    classOptions(opts?.remedy ? "v2" : await version("student"), {
      signal: opts?.signal
    });
  const teacher = async (opts?: Options) =>
    classOptions(await version("teacher"), opts);
  return {
    lookup: (code: string, opts?: Options) =>
      http
        .get<unknown>("/me/classes/lookup" + search({ code }), opts)
        .then((value) => decode("JoinInfo", value)),
    apply: (code: string) =>
      http
        .post<unknown>("/me/classes/applications", { code })
        .then((value) => decode("JoinInfo", value)),
    mine: (opts?: Options) =>
      http
        .get<unknown>("/me/classes", opts)
        .then((value) => decode("JoinList", value)),
    joined: async (opts?: Options) =>
      http
        .get<unknown>("/me/classes/joined", await student(opts))
        .then((value) => decode("StudentClasses", value)),
    studentClass: async (id: string, opts?: Options) =>
      http
        .get<unknown>(studentPath(id), await student(opts))
        .then((value) => decode("StudentClass", value)),
    studentTasks: async (id: string, query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>(
          studentPath(id) + "/tasks" + search(query),
          await student(opts)
        )
        .then((value) => decode("StudentClassTasks", value)),
    studentTask: async (id: string, taskId: string, opts?: Options) =>
      http
        .get<unknown>(
          studentPath(id) + "/tasks/" + segment(taskId),
          await student(opts)
        )
        .then((value) => decode("StudentClassTask", value)),
    studentSources: (id: string, query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>(studentPath(id) + "/wordlists" + search(query), opts)
        .then((value) => decode("StudentClassSources", value)),
    sourceItems: (
      role: "teacher" | "student",
      id: string,
      sourceId: string,
      query: WordlistItemsQuery = {},
      opts?: Options
    ) =>
      http
        .get<unknown>(
          (role === "teacher" ? classPath(id) : studentPath(id)) +
            "/wordlists/" +
            segment(sourceId) +
            "/items" +
            search(query),
          opts
        )
        .then((value) => decode("WordlistItems", value)),
    studentReading: (id: string, sourceId: string, opts?: Options) =>
      http
        .get<unknown>(studentPath(id) + "/wordlists/" + segment(sourceId), opts)
        .then((value) => decode("StudentClassReading", value)),
    studentMembers: (
      id: string,
      query: ClassSearch & { sort: "progress" | "accuracy" },
      opts?: Options
    ) =>
      http
        .get<unknown>(studentPath(id) + "/members" + search(query), opts)
        .then((value) => decode("StudentClassMembers", value)),
    leave: (id: string, membership_id: string) =>
      http.post<void>(studentPath(id) + "/leave", { membership_id }),
    applications: (id: string, query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>(classPath(id) + "/applications" + search(query), opts)
        .then((value) => decode("ClassRequests", value)),
    review: (id: string, requestId: string, approve: boolean) =>
      http.post<void>(classPath(id) + "/applications/" + segment(requestId), {
        approve
      }),
    members: async (
      id: string,
      query: ClassSearch & { sort: ClassSort },
      opts?: Options
    ) =>
      http
        .get<unknown>(
          classPath(id) + "/members" + search(query),
          await teacher(opts)
        )
        .then((value) => decode("ClassMembers", value)),
    removeMember: (id: string, memberId: string) =>
      http.del<void>(classPath(id) + "/members/" + segment(memberId)),
    study: async (
      id: string,
      memberId: string,
      task_id?: string,
      opts?: Options
    ) =>
      http
        .get<unknown>(
          classPath(id) + "/members/" + segment(memberId) + search({ task_id }),
          await teacher(opts)
        )
        .then((value) => decode("ClassStudy", value)),
    wordlistSelection: (input: LibrarySelectionInput, opts?: Options) =>
      http
        .post<unknown>("/teacher/classes/wordlist-selection", input, opts)
        .then((value) => decode("LibrarySelection", value)),
    wordlistMatches: async (
      input: ClassWordlistQuery,
      query: ClassSearch = {},
      opts?: Options
    ) =>
      http
        .post<unknown>(
          "/teacher/classes/wordlist-matches" + search(query),
          input,
          await teacher(opts)
        )
        .then((value) => decode("TeacherClassList", value)),
    sources: (id: string, opts?: Options) =>
      http
        .get<unknown>(classPath(id) + "/wordlists", {
          ...opts,
          headers: { "X-TSZ-Class-Reader": "v1" }
        })
        .then((value) => decode("ClassSources", value)),
    source: (id: string, wordlistId: string, opts?: Options) =>
      http
        .get<unknown>(classPath(id) + "/wordlists/" + segment(wordlistId), opts)
        .then((value) => decode("ClassStudyList", value)),
    previewSources: (id: string, input: SourceEdit, opts?: Options) =>
      http
        .post<unknown>(classPath(id) + "/wordlists/preview", input, {
          ...opts,
          headers: { "x-tsz-next-pre-a1": "v1" }
        })
        .then((value) => decode("SourcePreview", value)),
    saveSources: (id: string, input: SourceEdit & ClassConfirmation) =>
      http.put<void>(classPath(id) + "/wordlists", input),
    taskQuestionTypes: (opts?: Options) => discoverClassTypes(http, opts),
    estimateTask: (input: TaskDraftV2, opts?: Options) =>
      http
        .post<unknown>(
          "/teacher/tasks/preview",
          input,
          classOptions("v2", opts)
        )
        .then((value) => decode("TaskPreviewV2", value)),
    previewMembers: (input: TaskPreviewMembersInput, opts?: Options) =>
      http
        .post<unknown>(
          "/teacher/tasks/preview/members",
          input,
          classOptions("v2", opts)
        )
        .then((value) => decode("TaskPreviewMembers", value)),
    publishAssignment: (input: AssignmentPublication) =>
      http
        .post<unknown>("/teacher/tasks", input, classOptions("v2"))
        .then((value) => decode("ClassTask", value)),
    endTask: (
      id: string,
      input: { expected_revision: number; idempotency_key: string }
    ) =>
      http
        .post<unknown>(
          "/teacher/tasks/" + segment(id) + "/end",
          input,
          classOptions("v2")
        )
        .then((value) => decode("ClassTask", value)),
    dictationAudio: (id: string, question: string, opts?: ExerciseOptions) =>
      http
        .get<unknown>(
          exercisePath(id, question, opts) +
            (opts?.remedy ? "/audio" : "/dictation/audio"),
          classOptions("v2", { signal: opts?.signal })
        )
        .then((value) => decode("LearningQuestionAudio", value)),
    nextRemedy: (
      id: string,
      input: { idempotency_key: string },
      opts?: Options
    ) =>
      http
        .post<unknown>(
          workPath(id) + "/remedies/next",
          input,
          classOptions("v2", opts)
        )
        .then((value) => decode("ClassRemedy", value)),
    answerRemedy: (id: string, remedyId: string, input: ClassResponse) =>
      http
        .post<unknown>(
          remedyPath(id, remedyId) + "/answers",
          input,
          classOptions("v2")
        )
        .then((value) => decode("ClassAnswer", value)),
    tasks: async (
      query: ClassTaskSearch & { class_id?: string } = {},
      opts?: Options
    ) =>
      http
        .get<unknown>("/teacher/tasks" + search(query), await teacher(opts))
        .then((value) => decode("ClassTasks", value)),
    task: async (id: string, class_id?: string, opts?: Options) =>
      http
        .get<unknown>(
          "/teacher/tasks/" + segment(id) + search({ class_id }),
          await teacher(opts)
        )
        .then((value) => decode("ClassTaskDetail", value)),
    previewTask: (input: TaskDraft, opts?: Options) =>
      http
        .post<unknown>(
          "/teacher/tasks/preview",
          input,
          classOptions("v1", opts)
        )
        .then((value) => decode("TaskPreview", value)),
    publish: (input: TaskDraft & ClassConfirmation) =>
      http
        .post<unknown>("/teacher/tasks", input, classOptions("v1"))
        .then((value) => decode("ClassTask", value)),
    work: async (opts?: Options, query: ClassTaskSearch = {}) =>
      http
        .get<unknown>("/me/class-tasks" + search(query), await student(opts))
        .then((value) => decode("ClassWorks", value)),
    workDetail: async (id: string, opts?: Options) =>
      http
        .get<unknown>(workPath(id), await student(opts))
        .then((value) => decode("ClassWork", value)),
    next: async (id: string, opts?: Options) =>
      http
        .get<unknown>(workPath(id) + "/next", await student(opts))
        .then((value) => decode("ClassTurn", value)),
    answer: async (id: string, input: ClassResponse) =>
      http
        .post<unknown>(workPath(id) + "/answers", input, await student())
        .then((value) => decode("ClassAnswer", value)),
    followAlongAudio: async (
      id: string,
      question: string,
      opts?: ExerciseOptions
    ) =>
      http
        .get<unknown>(
          exercisePath(id, question, opts) + "/follow-along/audio",
          await student(opts)
        )
        .then((value) => decode("FollowAlongAudio", value)),
    assessFollowAlong: async (
      id: string,
      question: string,
      attempt: string,
      wav: Blob,
      opts?: ExerciseOptions
    ) =>
      http
        .putBlob<unknown>(
          attemptPath(id, question, attempt, opts),
          wav,
          await student(opts)
        )
        .then((value) => decode("FollowAlongAssessment", value)),
    cancelFollowAlong: async (
      id: string,
      question: string,
      attempt: string,
      opts?: ExerciseOptions
    ) =>
      http.del<void>(
        attemptPath(id, question, attempt, opts),
        undefined,
        await student(opts)
      ),
    translation: async (id: string, question: string, opts?: ExerciseOptions) =>
      http
        .get<unknown>(
          exercisePath(id, question, opts) + "/translation",
          await student(opts)
        )
        .then((value) => decode("ClassTranslationReceipt", value)),
    submitTranslation: async (
      id: string,
      question: string,
      input: SubmitLearningTranslation,
      opts?: ExerciseOptions
    ) =>
      http
        .post<unknown>(
          exercisePath(id, question, opts) + "/translation",
          input,
          await student(opts)
        )
        .then((value) => decode("ClassTranslationReceipt", value)),
    list: async (query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>("/teacher/classes" + search(query), await teacher(opts))
        .then((value) => decode("TeacherClassList", value)),
    suggestNames: (query: ClassNameSuggestionQuery, opts?: Options) =>
      http
        .get<unknown>("/teacher/classes/name-suggestions" + search(query), opts)
        .then((value) => decode("ClassNameSuggestions", value)),
    detail: async (id: string, opts?: Options) =>
      http
        .get<unknown>(classPath(id), await teacher(opts))
        .then((value) => decode("TeacherClass", value)),
    updateCampus: async (id: string, campus_name: string | null) =>
      http
        .patch<unknown>(classPath(id), { campus_name }, await teacher())
        .then((value) => decode("TeacherClass", value)),
    create: (input: CreateTeacherClass) =>
      http
        .post<unknown>("/teacher/classes", input)
        .then((value) => decode("TeacherClass", value))
  };
}
