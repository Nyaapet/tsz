import type { NextStudioDocument } from "./lexicon-studio";

export interface NextStudioThreadQuery {
  page: number;
  page_size: number;
  q?: string;
}

export interface NextStudioThreadSummary {
  id: string;
  title: string;
  pinned: boolean;
  archived: boolean;
  turn_count: number;
  revision: number;
  match_index?: number | null;
  match_text?: string | null;
}

export interface NextStudioThreadPage {
  page: number;
  page_size: number;
  total: number;
  revision: number;
  items: NextStudioThreadSummary[];
}

export interface NextStudioDeletion {
  id: string;
  revision: number;
}

export interface NextStudioChanges {
  upserts: NextStudioDocument[];
  deletes: NextStudioDeletion[];
  catalog?: NextStudioDocument;
}

export interface NextStudioThreadRevision {
  id: string;
  revision: number;
}

export interface NextStudioChangeResult {
  revision: number;
  threads: NextStudioThreadRevision[];
  catalog_revision: number;
}

export interface NextStudioEstimate {
  input_tokens: number;
  sent_tokens: number;
  compressed: boolean;
  window_tokens: number;
  output_tokens: number;
  history_messages: number;
  recent_messages: number;
  excerpt_messages: number;
  fixed_tokens: number;
  image_tokens: number;
}

export interface NextStudioReceiptInput {
  request_id: string;
}

export interface NextStudioReceipt {
  request_id: string;
  call_id: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_hit_tokens: number | null;
  cache_miss_tokens: number | null;
  duration_ms: number | null;
}
