import type { CEFRLevel } from "@tsz/types";

/** Wire codes must never be sorted lexicographically. */
export const CEFR_LEVELS = [
  "Pre-A1",
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2"
] as const satisfies readonly CEFRLevel[];

export function cefrRank(value: string): number | undefined {
  const rank = (CEFR_LEVELS as readonly string[]).indexOf(value);
  return rank < 0 ? undefined : rank;
}
