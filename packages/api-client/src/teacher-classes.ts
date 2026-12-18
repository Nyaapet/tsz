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
  ClassSources,
  ClassWordlistQuery,
  LibrarySelectionInput,
  LibrarySelection,
  ClassTask,
  ClassTaskQuestionTypes,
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

type Responses = {
  JoinInfo: JoinInfo;
  ClassStudy: ClassStudy;
  ClassStudyList: ClassStudyList;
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
const taskTypeOptions = (opts?: Options) => ({
  ...opts,
  headers: { "x-tsz-class-task-types": "v1" }
});
function search(
  query: ClassTaskSearch & {
    task_id?: string;
    class_id?: string;
    sort?: ClassSort;
    code?: string;
    kind?: ClassNameSuggestionQuery["kind"];
    school_name?: string;
  }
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
const attemptPath = (id: string, question: string, attempt: string) =>
  questionPath(id, question) + "/follow-along/attempts/" + segment(attempt);

export function createTeacherClassEndpoints(http: HttpClient) {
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
    joined: (opts?: Options) =>
      http
        .get<unknown>("/me/classes/joined", opts)
        .then((value) => decode("StudentClasses", value)),
    studentClass: (id: string, opts?: Options) =>
      http
        .get<unknown>(studentPath(id), opts)
        .then((value) => decode("StudentClass", value)),
    studentTasks: (id: string, query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>(studentPath(id) + "/tasks" + search(query), opts)
        .then((value) => decode("StudentClassTasks", value)),
    studentTask: (id: string, taskId: string, opts?: Options) =>
      http
        .get<unknown>(studentPath(id) + "/tasks/" + segment(taskId), opts)
        .then((value) => decode("StudentClassTask", value)),
    studentSources: (id: string, query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>(studentPath(id) + "/wordlists" + search(query), opts)
        .then((value) => decode("StudentClassSources", value)),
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
    members: (
      id: string,
      query: ClassSearch & { sort: ClassSort },
      opts?: Options
    ) =>
      http
        .get<unknown>(classPath(id) + "/members" + search(query), opts)
        .then((value) => decode("ClassMembers", value)),
    removeMember: (id: string, memberId: string) =>
      http.del<void>(classPath(id) + "/members/" + segment(memberId)),
    study: (id: string, memberId: string, task_id?: string, opts?: Options) =>
      http
        .get<unknown>(
          classPath(id) + "/members/" + segment(memberId) + search({ task_id }),
          taskTypeOptions(opts)
        )
        .then((value) => decode("ClassStudy", value)),
    wordlistSelection: (input: LibrarySelectionInput, opts?: Options) =>
      http
        .post<unknown>("/teacher/classes/wordlist-selection", input, opts)
        .then((value) => decode("LibrarySelection", value)),
    wordlistMatches: (
      input: ClassWordlistQuery,
      query: ClassSearch = {},
      opts?: Options
    ) =>
      http
        .post<unknown>(
          "/teacher/classes/wordlist-matches" + search(query),
          input,
          opts
        )
        .then((value) => decode("TeacherClassList", value)),
    sources: (id: string, opts?: Options) =>
      http
        .get<unknown>(classPath(id) + "/wordlists", opts)
        .then((value) => decode("ClassSources", value)),
    source: (id: string, wordlistId: string, opts?: Options) =>
      http
        .get<unknown>(classPath(id) + "/wordlists/" + segment(wordlistId), opts)
        .then((value) => decode("ClassStudyList", value)),
    previewSources: (id: string, input: SourceEdit, opts?: Options) =>
      http
        .post<unknown>(classPath(id) + "/wordlists/preview", input, opts)
        .then((value) => decode("SourcePreview", value)),
    saveSources: (id: string, input: SourceEdit & ClassConfirmation) =>
      http.put<void>(classPath(id) + "/wordlists", input),
    taskQuestionTypes: (opts?: Options) =>
      http
        .get<unknown>("/teacher/task-question-types", opts)
        .then((value) => decode("ClassTaskQuestionTypes", value)),
    tasks: (
      query: ClassTaskSearch & { class_id?: string } = {},
      opts?: Options
    ) =>
      http
        .get<unknown>("/teacher/tasks" + search(query), taskTypeOptions(opts))
        .then((value) => decode("ClassTasks", value)),
    task: (id: string, class_id?: string, opts?: Options) =>
      http
        .get<unknown>(
          "/teacher/tasks/" + segment(id) + search({ class_id }),
          taskTypeOptions(opts)
        )
        .then((value) => decode("ClassTaskDetail", value)),
    previewTask: (input: TaskDraft, opts?: Options) =>
      http
        .post<unknown>("/teacher/tasks/preview", input, opts)
        .then((value) => decode("TaskPreview", value)),
    publish: (input: TaskDraft & ClassConfirmation) =>
      http
        .post<unknown>("/teacher/tasks", input)
        .then((value) => decode("ClassTask", value)),
    work: (opts?: Options, query: ClassTaskSearch = {}) =>
      http
        .get<unknown>("/me/class-tasks" + search(query), opts)
        .then((value) => decode("ClassWorks", value)),
    workDetail: (id: string, opts?: Options) =>
      http
        .get<unknown>(workPath(id), opts)
        .then((value) => decode("ClassWork", value)),
    next: (id: string, opts?: Options) =>
      http
        .get<unknown>(workPath(id) + "/next", taskTypeOptions(opts))
        .then((value) => decode("ClassTurn", value)),
    answer: (id: string, input: ClassResponse) =>
      http
        .post<unknown>(workPath(id) + "/answers", input)
        .then((value) => decode("ClassAnswer", value)),
    followAlongAudio: (id: string, question: string, opts?: Options) =>
      http
        .get<unknown>(questionPath(id, question) + "/follow-along/audio", opts)
        .then((value) => decode("FollowAlongAudio", value)),
    assessFollowAlong: (
      id: string,
      question: string,
      attempt: string,
      wav: Blob,
      opts?: Options
    ) =>
      http
        .putBlob<unknown>(attemptPath(id, question, attempt), wav, opts)
        .then((value) => decode("FollowAlongAssessment", value)),
    cancelFollowAlong: (
      id: string,
      question: string,
      attempt: string,
      opts?: Options
    ) => http.del<void>(attemptPath(id, question, attempt), undefined, opts),
    translation: (id: string, question: string, opts?: Options) =>
      http
        .get<unknown>(questionPath(id, question) + "/translation", opts)
        .then((value) => decode("ClassTranslationReceipt", value)),
    submitTranslation: (
      id: string,
      question: string,
      input: SubmitLearningTranslation
    ) =>
      http
        .post<unknown>(questionPath(id, question) + "/translation", input)
        .then((value) => decode("ClassTranslationReceipt", value)),
    list: (query: ClassSearch = {}, opts?: Options) =>
      http
        .get<unknown>("/teacher/classes" + search(query), opts)
        .then((value) => decode("TeacherClassList", value)),
    suggestNames: (query: ClassNameSuggestionQuery, opts?: Options) =>
      http
        .get<unknown>("/teacher/classes/name-suggestions" + search(query), opts)
        .then((value) => decode("ClassNameSuggestions", value)),
    detail: (id: string, opts?: Options) =>
      http
        .get<unknown>(classPath(id), opts)
        .then((value) => decode("TeacherClass", value)),
    updateCampus: (id: string, campus_name: string | null) =>
      http
        .patch<unknown>(classPath(id), { campus_name })
        .then((value) => decode("TeacherClass", value)),
    create: (input: CreateTeacherClass) =>
      http
        .post<unknown>("/teacher/classes", input)
        .then((value) => decode("TeacherClass", value))
  };
}
