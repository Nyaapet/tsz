export type DictationAccent = "uk" | "us";

export type DictationBatchState =
  | "draft"
  | "checking"
  | "ready"
  | "generating"
  | "review"
  | "publishing"
  | "importing"
  | "completed"
  | "paused"
  | "revoked"
  | "expired"
  | "blocked";

export interface DictationCandidate {
  source_id: string;
  entry_id: string;
  publication_id: string;
  meaning_id: string;
  sentence_id: string;
  accent: DictationAccent;
  min_level: string;
  sentence: string;
  answer: string;
}

export interface CreateDictationBatch {
  request_id: string;
  items: DictationCandidate[];
}

export interface ApproveDictationBatch {
  manifest_hash: string;
  max_characters: number;
}

export interface DictationReviewItem {
  item_id: string;
  sha256: string;
  accepted: boolean;
}

export interface ReviewDictationBatch {
  items: DictationReviewItem[];
}

export interface DictationBatchItem {
  id: string;
  candidate: DictationCandidate;
  voice: string | null;
  characters: number;
  asset_id: string | null;
  sha256: string | null;
  accepted: boolean | null;
  publication_id: string | null;
  error: string | null;
}

export interface DictationBatch {
  id: string;
  state: DictationBatchState;
  created_at: string;
  expires_at: string | null;
  manifest_hash: string | null;
  total: number;
  entry_count: number;
  sentence_count: number;
  quoted_characters: number;
  max_characters: number;
  spent_characters: number;
  generated: number;
  accepted: number;
  published: number;
  imported: number;
  error: string | null;
  /** 列表只返回摘要，items 为空。 */
  items: DictationBatchItem[];
}
