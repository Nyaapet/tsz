import type { WordlistEntry, WordlistText, WordlistPage } from "./wordlists";
import type { RichTextV3 } from "./admin-word-v3";

export interface DictionaryAudio {
  target_id: string;
  asset_id: string;
  locale: string;
  accent_group?: "uk" | "us" | "other";
  source_dialect?: "common" | "uk" | "us";
}
export interface DictionaryExample {
  id: string;
  meaning_id: string;
  texts: WordlistText[];
  translation: RichTextV3;
}
export interface DictionaryEntry {
  content: WordlistEntry;
  audio: DictionaryAudio[];
  examples: DictionaryExample[];
}
export interface DictionaryPage {
  items: DictionaryEntry[];
  pagination: WordlistPage["pagination"];
}
export interface DictionaryAudioUrl {
  url: string;
  expires_at: string;
  url_expires_in_seconds: number;
}

export type LookupRequest = {
  q: string;
  group?: "all" | "prefix" | "contains";
  page?: number;
  page_size?: number;
};
export interface LookupMatch {
  kind: "headword" | "regional" | "inflection";
  surface: string;
  form_type?: string | null;
  form_id?: string | null;
  pos_id?: string | null;
  dialect?: "uk" | "us" | "common" | null;
  meaning_ids: string[];
}
export interface LookupCandidate {
  entry_id: string;
  publication_id: string;
  headword: string;
  kind: "word" | "phrase";
  matches: LookupMatch[];
  meanings: {
    meaning_id: string;
    pos_id: string;
    pos: string;
    gloss: string;
    level: string;
  }[];
}
export interface LookupResponse {
  outcome:
    | "exact"
    | "ambiguous"
    | "suggested"
    | "related_only"
    | "empty"
    | "unsupported";
  has_related: boolean;
  exact_groups: LookupCandidate[];
  suggestions: { kind: "correction" | "prefix"; candidate: LookupCandidate }[];
  related: LookupCandidate[];
  pagination: { page: number; page_size: number; has_more: boolean };
  index_version: string;
}
export interface DictionaryFeedback {
  category:
    "missing_word" | "missing_meaning" | "definition" | "example" | "audio";
  idempotency_key: string;
  term?: string;
  entry_id?: string;
  publication_id?: string;
  target_id?: string;
}
export interface LookupFeedbackReceipt {
  receipt_id: string;
}

export interface DictionarySuggestions {
  items: {
    entry_id: string;
    term: string;
    pos: string;
    gloss: string;
    correction: boolean;
  }[];
}
