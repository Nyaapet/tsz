import type {
  LearningTaskType,
  LearningQuestionType,
  LearningChoicePolicy,
  LearningTask,
  LearningRun,
  LearningPreview,
  LearningPageQuery,
  LearningTaskDetail
} from "./learning-tasks";
import type { CoinEntryPage } from "./coins";
export interface LearningSchedule {
  start_date: string;
  end_date: string;
}
export interface PreviewLearningPlan {
  skill_config?: import("./learning-skills").SkillConfig;
  weak_from_run_id?: string;
  reuse_active?: boolean;
  choice_policy?: LearningChoicePolicy;
  follow_along_mode?: "mixed_v1" | "only_v1";
  translation_mode?: "mixed_v1" | "only_v1";
  practice_mode?: "mastery_v1" | "adaptive_v1" | "skill_v1";
  question_type?: LearningQuestionType;
  task_type: LearningTaskType;
  wordlist_ids: string[];
  daily_question_count: number | null;
  schedule: LearningSchedule | null;
}
export interface CreateLearningPlan extends PreviewLearningPlan {
  accept_partial_choice?: boolean;
  idempotency_key: string;
  name: string;
  preview_fingerprint: string;
}
export interface ChoicePlanPreview {
  total_count: number;
  unavailable_count: number;
  unavailable_truncated: boolean;
  unavailable_items: {
    unit_key: string;
    source_wordlist_id: string;
    entry_id: string | null;
    item_id: string | null;
    spelling: string;
    definition: string;
    reason:
      | "missing_structure"
      | "insufficient_correct_options"
      | "overlapping_correct_options"
      | "preparing_distractors"
      | "target_ineligible"
      | "evidence_incomplete"
      | "target_unaligned"
      | "insufficient_distractors"
      | "custom_source_unsupported";
  }[];
}
export interface PracticeTypeReadiness {
  question_type:
    | "single_choice"
    | "multi_select"
    | "spelling"
    | "follow_along"
    | "translation";
  source_count: number;
  first_batch_count: number;
  reasons: (
    | "no_eligible_source"
    | "missing_structure"
    | "insufficient_correct_options"
    | "overlapping_correct_options"
    | "preparing_distractors"
    | "evidence_incomplete"
    | "target_unaligned"
    | "insufficient_distractors"
    | "missing_spelling_clue"
    | "missing_official_audio"
    | "missing_translation_example"
    | "not_in_first_batch"
  )[];
}
export interface LearningPlanPreview extends Omit<
  LearningPreview,
  "can_start"
> {
  skill_preview?: import("./learning-skills").SkillPreview;
  adaptive?: LearningRun["adaptive"];
  previous_practice?: { run_id: string; weak_count: number };
  choice?: ChoicePlanPreview;
  practice_readiness?: PracticeTypeReadiness[];
  translation_count?: number;
  custom_word_count: number;
  estimated_learning_days: number | null;
  available_learning_days: number | null;
  can_create: boolean;
  reasons: string[];
  preview_fingerprint: string;
  server_time: string;
  business_day: string;
  timezone: string;
}
export type CycleOperation = "next" | "restart_blocked" | "refresh_sources";
export interface PreviewLearningCycle {
  operation: CycleOperation;
  after_cycle_id: string;
  expected_revision: number;
}
export interface CreateLearningCycle extends PreviewLearningCycle {
  accept_partial_choice?: boolean;
  preview_fingerprint: string;
  idempotency_key: string;
}
export interface LearningCyclePreview {
  source_refresh?: {
    refreshed_count: number;
    changed_content_count: number;
    unavailable_count: number;
  };
  preview: LearningPlanPreview;
  earliest_day: string;
  previous_covered_count: number;
  previous_total_count: number;
  previous_blocked_count: number;
}
export interface LearningCycle {
  id: string;
  cycle_number: number;
  state: "active" | "completed" | "cancelled";
  total_count: number;
  covered_count: number;
  remaining_count: number;
  available_remaining_count: number;
  blocked_count: number;
  earliest_day: string;
  created_at: string;
  completed_at: string | null;
}
export interface LearningPlanSource {
  id: string;
  available: boolean;
  name: string | null;
  personal_note: string | null;
  author_name: string | null;
  state: string | null;
  item_count: number | null;
}
export interface LearningPlan extends Omit<LearningTaskDetail, "task"> {
  question_types?: LearningQuestionType[];
  task: LearningTask;
  mode: "legacy_v1" | "coverage_v1" | "mastery_v1" | "adaptive_v1" | "skill_v1";
  mastery?: {
    new_count: number;
    learning_count: number;
    mastered_count: number;
    due_count: number;
    next_review_day: string | null;
  };
  schedule: LearningSchedule | null;
  sources: LearningPlanSource[];
  current_cycle: LearningCycle | null;
  today_available_count: number;
  estimated_learning_days: number | null;
  estimate_from_day: string | null;
  schedule_at_risk: boolean;
  status:
    | "archived"
    | "schedule_ended"
    | "cycle_completed"
    | "not_started"
    | "today_completed"
    | "source_blocked"
    | "ready"
    | "review_waiting";
  can_start: boolean;
  can_start_next_cycle: boolean;
  can_restart_blocked_cycle: boolean;
  reasons: string[];
  next_day_at: string;
}
export interface LearningPlanPage {
  items: LearningPlan[];
  pagination: CoinEntryPage["pagination"];
}
export interface LearningPlanSummary extends Pick<
  LearningPlan,
  "task" | "mode" | "status" | "can_start"
> {
  current_cycle: Pick<
    LearningCycle,
    "state" | "covered_count" | "total_count"
  > | null;
  current_run: Pick<
    LearningRun,
    "id" | "state" | "answered_count" | "target_count"
  > | null;
}
export interface FeaturedLearningPlan {
  plan: LearningPlanSummary | null;
}
export interface LearningCyclePage {
  items: LearningCycle[];
  pagination: CoinEntryPage["pagination"];
}
export interface LearningPlanRun {
  run: LearningRun;
  cycle_id: string | null;
}
export interface LearningPlanRunPage {
  items: LearningPlanRun[];
  pagination: CoinEntryPage["pagination"];
}
export type LearningPlanPageQuery = LearningPageQuery;

export interface StudyTask {
  assignment_version?: 2;
  invalid_count?: number;
  shortfall?: number;
  id: string;
  name: string;
  source: "class" | "personal" | "practice";
  kind: string;
  status: string;
  action:
    | "resume"
    | "start"
    | "review"
    | "record"
    | "details"
    | "wait"
    | "unavailable";
  revision: number;
  legacy: boolean;
  run_id: string | null;
  value: number;
  total: number;
  unit: "question" | "meaning" | "word" | "skill";
  class_names: string[];
  end_date: string | null;
  next_review_day: string | null;
  blocked: boolean;
}
export interface StudyOverview {
  business_day: string;
  server_time: string;
  next_day_at: string;
  today: { completed: number; total: number };
  featured: StudyTask | null;
  upcoming: StudyTask[];
  upcoming_total: number;
}
export interface StudyTaskQuery {
  source?: "personal" | "class" | "all";
  view?: "current" | "pending" | "history";
  page?: number;
  page_size?: number;
}
export interface StudyTaskPage {
  items: StudyTask[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}
