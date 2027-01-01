import type { CoinEntryPage } from "./coins";
import type { FollowAlongQuestion } from "./follow-along";
type PaginationMeta = CoinEntryPage["pagination"];
export type LearningTaskType = "daily" | "longterm";
export type LearningQuestionType =
  | "spelling_zh_to_en"
  | "choice_zh_to_en"
  | "choice_en_to_zh"
  | "form_spelling_zh_to_en"
  | "multi_select_en_to_zh"
  | "handwriting_zh_to_en"
  | "follow_along"
  | "translation_zh_to_en";
export interface RecognizeHandwriting {
  strokes: { x: number; y: number; t: number }[][];
}
export interface HandwritingRecognition {
  text: string;
}
export type LearningChoicePolicy =
  | "strict_tiered_v1"
  | "mixed_tiered_v1"
  | "multi_single_v1"
  | "multi_single_spelling_v1";
export interface LearningCapabilities {
  choice_policies?: LearningChoicePolicy[];
  practice_features?: string[];
  question_types: LearningQuestionType[];
  practice_modes?: string[];
}
export type LearningTaskState = "active" | "archived";
export type LearningRunState =
  "active" | "completed" | "expired" | "invalidated" | "cancelled";
export interface LearningContext {
  cefr_level: string;
  english_variant: string;
}
export interface PreviewLearningTask {
  task_type: LearningTaskType;
  wordlist_ids: string[];
  daily_question_count: number | null;
  ends_at: string | null;
}
export interface CreateLearningTask extends PreviewLearningTask {
  idempotency_key: string;
  name: string;
}
export interface StartLearningRun {
  idempotency_key: string;
  expected_revision: number;
  after_run_id: string | null;
}
export type SubmitLearningAnswer = {
  idempotency_key: string;
  question_id: string;
} & (
  | {
      answer: string;
      follow_along_attempt_id?: string | null;
      selected_option_ids?: never;
    }
  | {
      selected_option_ids: string[];
      answer?: never;
      follow_along_attempt_id?: never;
    }
);
export interface LearningTask extends PreviewLearningTask {
  question_type?: LearningQuestionType;
  id: string;
  name: string;
  state: LearningTaskState;
  revision: number;
  created_at: string;
}
export interface LearningPhaseSummary {
  total_count: number;
  answered_count: number;
  correct_count: number;
  skipped_count: number;
  accuracy: number;
  reason?: string | null;
}
export type LearningPhaseKind =
  | "follow_along"
  | "single_choice"
  | "dictation"
  | "multi_select"
  | "translation";
export type LearningPhaseState =
  "pending" | "active" | "awaiting_summary" | "completed" | "skipped";
export interface LearningPhase {
  id: string;
  phase_index: number;
  kind: LearningPhaseKind;
  state: LearningPhaseState;
  question_count: number;
  answered_count: number;
  correct_count: number;
  skipped_count: number;
  summary: LearningPhaseSummary | null;
  started_at: string | null;
  completed_at: string | null;
}
export interface LearningRun {
  skill_progress?: import("./learning-skills").SkillProgress;
  adaptive?: {
    round: number;
    round_size: number;
    total: number;
    remaining: number;
    independent: number;
    corrected: number;
    partial: number;
    weak: number;
    insufficient: number;
    spoken: number;
  };
  translation_summary?: {
    question_count: number;
    meaning_correct_count: number;
    meaning_needs_work_count: number;
    skipped_count: number;
    uncertain_count: number;
    independent_count: number;
    assisted_count: number;
  };
  practice_mode?: "mastery_v1" | "adaptive_v1" | "skill_v1";
  phase_state?: "active" | "awaiting_summary" | "completed" | null;
  active_phase_index?: number | null;
  phases?: LearningPhase[];
  id: string;
  task_id: string;
  task_type: LearningTaskType;
  state: LearningRunState;
  question_type: string;
  task_revision: number;
  business_day: string | null;
  expires_at: string | null;
  started_at: string;
  server_time: string;
  settings: LearningContext;
  target_count: number;
  answered_count: number;
  correct_count: number;
  generation_version: string;
  grading_version: string;
  completion_id: string | null;
}
export interface StartLearningRunResponse extends LearningRun {
  initial_questions?: LearningQuestionPage;
}
export interface LearningTaskDetail {
  task: LearningTask;
  server_time: string;
  business_day: string;
  timezone: string;
  current_run: LearningRun | null;
}
export interface LearningTaskPage {
  items: LearningTaskDetail[];
  pagination: PaginationMeta;
}
export interface LearningRunPage {
  items: LearningRun[];
  pagination: PaginationMeta;
}
export interface LearningPreview {
  eligible_count: number;
  entry_count: number;
  exclusions: {
    unavailable_entries: number;
    context_dependent: number;
    no_chinese_definition: number;
    no_base_form: number;
    answer_in_prompt: number;
  };
  settings: LearningContext;
  can_start: boolean;
}
export interface LearningQuestion {
  group_index?: number;
  group_size?: number;
  skill_kind?: import("./learning-skills").SkillKind;
  feedback_pending?: boolean;
  adaptive_result?: string;
  translation?: LearningTranslationQuestion;
  practice_kind?: "review" | "retry";
  id: string;
  position: number;
  answered: boolean;
  content_available: boolean;
  prompt: { definition: string; part_of_speech: string } | null;
  options?: { option_id: string; spelling: string }[];
  follow_along?: FollowAlongQuestion;
  meaning_choice?: {
    spelling: string;
    custom?: boolean;
    usage?: {
      text: string;
      highlight_start: number;
      highlight_end: number;
      is_sentence?: boolean;
    };
    options: { option_id: string; definition: string; pos_label?: string }[];
  };
  form_spelling?: boolean;
  multi_select?: {
    text: string;
    list_scoped?: boolean;
    highlight_start: number;
    highlight_end: number;
    options: { option_id: string; definition: string; pos_label?: string }[];
  };
  feedback: {
    selected_option_ids?: string[];
    correct_option_ids?: string[];
    answer_id: string;
    submitted_answer: string;
    is_correct: boolean;
    accepted_at: string;
    accepted_answers: string[];
    follow_along_outcome?: "confirmed" | "uncertain" | "skipped";
    correct_option_id?: string;
    explanation?: string;
    full_structure?: string;
  } | null;
}
export interface LearningQuestionPage {
  items: LearningQuestion[];
  pagination: PaginationMeta;
}
export interface LearningQuestionPageResponse extends LearningQuestionPage {
  current_run?: LearningRun;
}
export interface LearningChoiceExplanation {
  question_id: string;
  options: { option_id: string; spelling: string; definition: string }[];
  example?: {
    text: string;
    translation: string;
    highlight_start: number;
    highlight_end: number;
  };
}
export interface LearningAnswerReceipt {
  answer_id: string;
  question_id: string;
  is_correct: boolean;
  accepted_at: string;
  phase_completed: boolean;
  phase_summary: LearningPhaseSummary | null;
  next_phase: LearningPhase | null;
  run: LearningRun;
  question: LearningQuestion;
}
export type TranslationJudgment = "correct" | "needs_work" | "uncertain";
export interface TranslationAssessment {
  meaning: TranslationJudgment;
  target_usage: TranslationJudgment;
  comment?: string;
}
export interface LearningTranslationQuestion {
  clues: {
    text: string;
    style: "word_for_word" | "balanced_fluency" | "adapted_creation";
  }[];
  stage: "answer" | "checking" | "rewrite" | "review" | "complete";
  can_retry: boolean;
  target_word?: string;
  part_of_speech?: string;
  first_answer?: string;
  first_assessment?: TranslationAssessment;
  rewrite_answer?: string;
  rewrite_assessment?: TranslationAssessment;
  reference?: string;
}
export type LearningTranslationAction =
  | { action: "submit" | "rewrite"; answer: string }
  | { action: "retry" | "reveal"; answer?: never };
export type SubmitLearningTranslation = LearningTranslationAction & {
  idempotency_key: string;
};
export interface LearningTranslationReceipt {
  run: LearningRun;
  question: LearningQuestion;
}
export interface LearningPageQuery {
  page?: number;
  page_size?: number;
  state?: LearningTaskState;
}

export interface LearningAudioSelection {
  publication_id: string;
  target_id: string;
  asset_id: string;
  locale: string;
  accent_group: "uk" | "us";
  source_dialect: "common" | "uk" | "us";
  effective_rank: number;
  candidate_count: number;
  url: string;
  expires_at: string;
}
export interface LearningQuestionAudio {
  readings?: {
    style: "strong" | "weak" | "normal" | "citation";
    phonetic: string;
    audio: LearningAudioSelection | null;
  }[];
  phonetic?: string;
  policy_version: string;
  occurrence: number;
  audio: LearningAudioSelection | null;
}

export interface StarterGroup {
  id: string;
  position: number;
  title: string;
  level: string;
  words: { spelling: string; meaning: string }[];
  fingerprint: string;
  active_run_id: string | null;
}

export interface StarterCourse {
  can_select_pre_a1: boolean;
  completed_count: number;
  total_count: number;
  next_group: StarterGroup | null;
  review_group: StarterGroup | null;
  active_plan_id: string | null;
  unavailable_reason: string | null;
}

export interface StarterPlan {
  task_id: string;
  revision: number;
  active_run_id: string | null;
  after_run_id: string | null;
  start_key: string;
}
