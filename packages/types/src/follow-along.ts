export type FollowAlongOutcome = "confirmed" | "uncertain" | "no_speech";

export interface FollowAlongEntry {
  available: boolean;
}

export interface FollowAlongAvailability extends FollowAlongEntry {
  eligible_count: number;
  readiness?:
    | { state: "start" | "resume" | "empty"; locale: "en-US" | "en-GB" }
    | { state: "unavailable" };
}

export interface FollowAlongMeaning {
  text: string;
  cefr: string | null;
}

export interface FollowAlongQuestion {
  id: string;
  position: number;
  word: string;
  part_of_speech: string | null;
  ipa: string | null;
  locale: "en-US" | "en-GB";
  meanings: FollowAlongMeaning[];
  content_available: boolean;
}

export interface FollowAlongRun {
  id: string;
  wordlist_id: string;
  state: "active" | "completed";
  total_count: number;
  handled_count: number;
  confirmed_count: number;
  uncertain_count: number;
  skipped_count: number;
  unpracticed_count: number;
  current_question: FollowAlongQuestion | null;
}

export interface FollowAlongAudio {
  url: string;
  expires_at: string;
}

export interface FollowAlongAssessment {
  attempt_id: string;
  outcome: FollowAlongOutcome;
}

export interface FollowAlongOperation {
  operation_id: string;
}

export interface FollowAlongAdvance extends FollowAlongOperation {
  question_id: string;
  attempt_id: string | null;
}
