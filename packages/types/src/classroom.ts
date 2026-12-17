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
  question_types?: ClassQuestionType[];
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
  question_type?: ClassQuestionType;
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
