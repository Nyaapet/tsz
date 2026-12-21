export interface ClassPage<T> {
  items: T[];
  total: number;
}
export interface ClassCounts {
  missing_settings: number;
  member_count: number;
  wordlist_count: number;
  task_count: number;
  pending_count: number;
}
export interface JoinInfo {
  class_id: string;
  class_name: string;
  campus_name: string | null;
  teacher_name: string;
  status: string;
}
export interface ClassRequest {
  id: string;
  student_name: string;
  avatar_url: string;
  created_at: string;
}
export interface ClassProgress {
  covered: number;
  total: number;
  answered: number;
  correct: number;
  graded: number;
}
export interface ClassMember {
  report?: MemberAssignmentReport;
  class_id: string;
  id: string;
  student_name: string;
  avatar_url: string;
  cefr_level: string | null;
  english_variant: string | null;
  joined_at: string;
  progress: ClassProgress;
}
export interface ClassSource {
  interaction?: string;
  id: string;
  name: string;
  author_name: string;
  is_private: boolean;
  available: boolean;
  changed: boolean;
  item_count: number;
  custom_count: number;
  min_questions: number | null;
  max_questions: number | null;
  like_count: number;
  favorite_count: number;
  tip_amount: string;
  other_task_count: number;
}
export interface ClassUnit {
  word: string;
  definition: string;
  answered: number;
  correct: number;
  question_type: string;
  graded?: number;
}
export interface ClassStudyList {
  source: ClassSource;
  progress: ClassProgress;
  units: ClassUnit[];
}
export interface ClassStudy {
  member: ClassMember;
  wordlists: ClassStudyList[];
}
export interface ClassTarget {
  id: string;
  name: string;
  member_count: number;
}
export type ClassQuestionType =
  import("./learning-plans").PracticeTypeReadiness["question_type"];
export interface ClassTaskQuestionTypes {
  question_types: ClassQuestionType[];
}
export interface ClassTask {
  assignment_version?: 2;
  target_type?: "classes" | "members";
  minimum_counts?: ClassMinimumCounts;
  report?: AssignmentReport;
  question_types?: ClassQuestionTypeV2[];
  wordlist_count: number;
  id: string;
  name: string;
  kind: string;
  question_type: string;
  classes: ClassTarget[];
  item_count: number;
  daily_count: number | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  average: number | null;
  median: number | null;
  today: number | null;
  accuracy: number | null;
  completed: number;
  participating: number;
  started: number;
  excluded: number;
  blocked: boolean;
}
export interface ClassTaskDetail {
  task: ClassTask;
  members: ClassMember[];
  sources: ClassSource[];
}
export interface TaskDraft {
  name: string;
  class_ids: string[];
  wordlist_ids: string[];
  kind: string;
  question_type: string;
  question_types?: ClassQuestionType[];
  daily_count: number | null;
  start_date: string | null;
  end_date: string | null;
}
export interface TaskPreview {
  fingerprint: string;
  classes: ClassTarget[];
  participating: number;
  excluded: number;
  min_questions: number;
  max_questions: number;
  private_count: number;
  insufficient_days: boolean;
  missing_settings: number;
  missing_question_types?: ClassQuestionType[];
}
export interface SourceDraft {
  wordlist_ids: string[];
}
export interface SourceEdit extends SourceDraft {
  refresh_ids: string[];
  revision: number;
}
export interface SourcePreview {
  missing_starter_students?: number;
  fingerprint: string;
  member_count: number;
  added: number;
  removed: number;
  private_count: number;
  min_questions: number;
  max_questions: number;
}
export interface ClassSources {
  revision: number;
  items: ClassSource[];
}
export interface ClassWork {
  assignment_version?: number;
  batch_answered?: number;
  batch_total?: number;
  can_remedy?: boolean;
  remedy_days_left?: number;
  invalid_count?: number;
  shortfall?: number;
  added: number;
  removed: number;
  revision: number;
  id: string;
  name: string;
  class_names: string[];
  kind: string;
  status: string;
  progress: ClassProgress;
  today_answered: number;
  today_total: number;
  end_date: string | null;
  blocked: boolean;
  wordlists: string[];
}
export interface ClassExercise {
  id: string;
  definition: string;
  part_of_speech: string;
  options: string[];
  question_type?: ClassQuestionTypeV2;
  can_skip?: boolean;
  meaning_choice?: NonNullable<
    import("./learning-tasks").LearningQuestion["meaning_choice"]
  >;
  multi_select?: NonNullable<
    import("./learning-tasks").LearningQuestion["multi_select"]
  >;
  follow_along?: import("./follow-along").FollowAlongQuestion;
  translation?: import("./learning-tasks").LearningTranslationQuestion;
}
export interface ClassAnswer {
  skipped?: boolean;
  correct: boolean;
  answer: string;
  graded?: boolean;
}
export interface ClassTurn {
  work: ClassWork;
  question: ClassExercise | null;
}
export interface ClassTranslationReceipt {
  work: ClassWork;
  question: import("./learning-tasks").LearningTranslationQuestion;
}
export interface ClassResponse {
  skip?: boolean;
  question_id: string;
  answer: string;
  idempotency_key: string;
  selected_option_ids?: string[];
  follow_along_attempt_id?: string;
}
export interface ClassConfirmation {
  fingerprint: string;
  idempotency_key: string;
}
export type ClassSort = "progress" | "accuracy" | "answered" | "joined";

// Student projections deliberately exclude teacher-only actions and member details.
export interface StudentClass {
  id: string;
  name: string;
  campus_name: string | null;
  teacher_name: string;
  code: string | null;
  membership_id: string;
  joined_at: string;
  active: boolean;
  member_count: number;
  wordlist_count: number;
  task_count: number;
}
export interface StudentClassTask {
  id: string;
  name: string;
  kind: string;
  created_at: string;
  start_date: string | null;
  end_date: string | null;
  daily_count: number | null;
  work: ClassWork | null;
}
export interface StudentClassSource {
  id: string;
  name: string;
  author_name: string;
  is_private: boolean;
  available: boolean;
  item_count: number;
  custom_count: number;
  total: number;
  covered: number;
  interaction: string;
}
export interface StudentClassUnit {
  word: string;
  definition: string;
  covered: boolean;
}
export interface StudentClassReading {
  source: StudentClassSource;
  units: StudentClassUnit[];
}
export interface StudentClassMember {
  id: string;
  student_name: string;
  avatar_url: string;
  cefr_level: string | null;
  english_variant: string | null;
  progress: number | null;
  accuracy: number | null;
  rank: number | null;
  is_me: boolean;
}
export interface StudentClassMembers extends ClassPage<StudentClassMember> {
  my_rank: number | null;
  my_tied: boolean;
  my_page: number;
  has_task: boolean;
}

// 另发作业单独协商版本，个人学习与旧版任务仍保留各自的题型集合。
export type ClassQuestionTypeV2 = ClassQuestionType | "dictation";
export interface ClassTaskQuestionTypesV2 {
  assignment_version: 2;
  question_types: ClassQuestionTypeV2[];
  business_day: string;
  max_daily_count: number;
  max_classes: number;
  max_wordlists: number;
}
export type ClassMinimumCounts = Partial<Record<ClassQuestionTypeV2, number>>;
export interface TaskDraftV2 {
  mode: "estimate" | "confirm";
  name?: string;
  kind: "daily" | "longterm";
  target_type: "classes" | "members";
  class_ids: string[];
  member_ids: string[];
  wordlist_ids: string[];
  question_type: "configured";
  question_types: ClassQuestionTypeV2[];
  minimum_counts: ClassMinimumCounts;
  daily_count: number | null;
  start_date?: string | null;
  end_date?: string | null;
}
export type AssignmentPublication = Required<Omit<TaskDraftV2, "mode">> &
  ClassConfirmation & {
    confirm_partial: boolean;
    confirmed_private_class_ids: string[];
  };
export interface TaskPreviewV2 extends Omit<
  TaskPreview,
  "classes" | "fingerprint" | "missing_question_types"
> {
  fingerprint: string | null;
  missing_question_types: ClassQuestionTypeV2[];
  selected_count: number;
  classes: (ClassTarget & {
    selected_count: number;
    participating: number;
    excluded: number;
  })[];
  business_day: string;
  preview_revision: string;
  sources: Pick<
    ClassSource,
    "id" | "name" | "author_name" | "item_count" | "custom_count" | "is_private"
  >[];
  can_publish: boolean;
  min_learning_days: number | null;
  max_learning_days: number | null;
  required_private_class_ids: string[];
  blocking_reasons: string[];
  warnings: string[];
  groups: {
    cefr_level: string;
    english_variant: string;
    student_count: number;
    total_questions: number;
    assigned_counts: ClassMinimumCounts;
    gaps: {
      question_type: ClassQuestionTypeV2;
      required: number;
      actual: number;
      reason: string;
    }[];
  }[];
  exclusions: { reason: string; count: number }[];
}
export interface TaskPreviewMembersInput {
  draft: TaskDraftV2;
  preview_revision: string;
  page: number;
  page_size: number;
  excluded_only: boolean;
}
export type TaskPreviewMembers = ClassPage<{
  student_name: string;
  member_ids: string[];
  class_ids: string[];
  reason: string | null;
  cefr_level: string | null;
  english_variant: string | null;
}>;
export interface ClassTypeReport {
  question_type: ClassQuestionTypeV2;
  total: number;
  answered: number;
  correct: number;
  graded: number;
  ungraded: number;
  skipped: number;
}
export interface AssignmentReport {
  revision: number;
  published: number;
  active: number;
  unstarted: number;
  partial: number;
  blocked_count: number;
  shortfall: number;
  exclusions: Record<string, number>;
  by_type: ClassTypeReport[];
  can_end: boolean;
  end_affected: number;
  end_unfinished: number;
  ended_at: string | null;
}
export interface MemberAssignmentReport {
  status: string;
  today_answered: number;
  today_total: number;
  invalid_count: number;
  shortfall: number;
  by_type: ClassTypeReport[];
}
export interface ClassRemedy {
  status: "ready" | "waiting" | "completed" | "answered";
  remedy_id: string | null;
  question: ClassExercise | null;
}
