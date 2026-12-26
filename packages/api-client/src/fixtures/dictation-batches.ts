import type { DictationCandidate } from "@tsz/types";

export const batchId = "00000000-0000-4000-8000-000000000001";
export const itemId = "00000000-0000-4000-8000-000000000002";
export const candidate: DictationCandidate = {
  source_id: "example-uk",
  entry_id: "00000000-0000-4000-8000-000000000003",
  publication_id: "00000000-0000-4000-8000-000000000004",
  meaning_id: "00000000-0000-4000-8000-000000000005",
  sentence_id: "00000000-0000-4000-8000-000000000006",
  accent: "uk",
  min_level: "A1",
  sentence: "Read this example.",
  answer: "example"
};
export const createInput = {
  request_id: "00000000-0000-4000-8000-000000000007",
  items: [candidate]
};
export const approval = { manifest_hash: "a".repeat(64), max_characters: 22 };
export const review = {
  items: [{ item_id: itemId, sha256: "b".repeat(64), accepted: false }]
};
