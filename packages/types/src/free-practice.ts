import type { CEFRLevel, EnglishVariant } from "./user";

export interface FreePracticeList {
  level: CEFRLevel;
  total: number;
  practiced: number;
}
export interface FreePracticeOption {
  id: string;
  text: string;
}
export interface FreePracticeQuestion {
  id: string;
  word: string;
  pos: string;
  entry_id: string;
  ipa: string | null;
  sentence: string;
  options: FreePracticeOption[];
}
export interface FreePracticeFeedback {
  chosen_id: string;
  correct_id: string;
  correct: boolean;
}
export interface FreePracticeOpen {
  level?: CEFRLevel;
}
export interface FreePracticeAnswer {
  question_id: string;
  option_id: string;
}
export interface FreePracticeAdvance {
  question_id: string;
}
export interface FreePractice extends FreePracticeList {
  account_level: CEFRLevel;
  profile: EnglishVariant;
  lists: FreePracticeList[];
  question: FreePracticeQuestion | null;
  feedback: FreePracticeFeedback | null;
}
