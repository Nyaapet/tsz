import type { LearningQuestion } from "./learning-tasks";
export type SkillKind =
  | "follow_along"
  | "single_choice"
  | "multi_select"
  | "spelling"
  | "translation";
export interface SkillConfig {
  entry: "plan" | "wordlist";
  question_types: SkillKind[];
}
export interface SkillPreview {
  legacy_resume_run_id?: string;
  goal_count: number;
  main_count: number;
  due_count: number;
  new_count: number;
  groups: { kind: string; size: number }[];
  exclusions: { reason: string; count: number }[];
}
export interface SkillProgress {
  main_total: number;
  main_answered: number;
  graded_count: number;
  first_correct: number;
  independent_correct: number;
  meaning_correct?: number;
  independent_use?: number;
  assisted_use?: number;
  ungraded_count: number;
  remedy_count: number;
  remedy_remaining: number;
  corrected_count: number;
  goal_count: number;
  covered_goals: number;
  mastered_skills: number;
}
export interface SkillRemedy {
  status: string;
  remedy_id: string | null;
  question: LearningQuestion | null;
  is_correct: boolean | null;
}
