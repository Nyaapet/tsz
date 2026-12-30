import type {
  CEFRLevel,
  FreePractice,
  FreePracticeList,
  FreePracticeAnswer,
  FreePracticeAdvance,
  FreePracticeOpen
} from "@tsz/types";
import { ClientResponseError } from "./client-response-error";
import type { HttpClient } from "./http";

const levels = ["Pre-A1", "A1", "A2", "B1", "B2", "C1", "C2"];
function text(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}
function counts(d: FreePracticeList) {
  return (
    !!d &&
    levels.includes(d.level) &&
    Number.isSafeInteger(d.total) &&
    Number.isSafeInteger(d.practiced) &&
    d.practiced >= 0 &&
    d.total >= d.practiced
  );
}
function invalid(): never {
  throw new ClientResponseError("自由练习响应无效");
}
export function decodeFreePractice(data: FreePractice) {
  if (
    !counts(data) ||
    !levels.includes(data.account_level) ||
    !["AmE", "BrE"].includes(data.profile) ||
    !Array.isArray(data.lists) ||
    !data.lists.every(
      (l) =>
        counts(l) &&
        l.total > 0 &&
        levels.indexOf(l.level) <= levels.indexOf(data.account_level)
    ) ||
    new Set(data.lists.map((l) => l.level)).size !== data.lists.length
  )
    invalid();
  const q = data.question,
    f = data.feedback;
  if (q === null) {
    if (data.total !== 0 || data.lists.length || f !== null) invalid();
    return data;
  }
  if (
    !data.lists.some(
      (x) =>
        x.level === data.level &&
        x.total === data.total &&
        x.practiced === data.practiced
    ) ||
    !q ||
    typeof q !== "object" ||
    "correct_id" in q ||
    (q.ipa !== null && !text(q.ipa)) ||
    ![q.id, q.entry_id, q.word, q.pos, q.sentence].every(text) ||
    !Array.isArray(q.options) ||
    q.options.length !== 4 ||
    q.options.some((o) => !o || !text(o.id) || !text(o.text))
  )
    invalid();
  const ids = new Set(q.options.map((o) => o.id));
  if (ids.size !== 4 || new Set(q.options.map((o) => o.text.trim())).size !== 4)
    invalid();
  if (
    f !== null &&
    (!f ||
      !ids.has(f.chosen_id) ||
      !ids.has(f.correct_id) ||
      f.correct !== (f.chosen_id === f.correct_id))
  )
    invalid();
  return data;
}
export function createFreePractice(http: HttpClient) {
  return {
    async open(level?: CEFRLevel, options?: { signal?: AbortSignal }) {
      const body: FreePracticeOpen = level ? { level } : {};
      return decodeFreePractice(
        await http.post<FreePractice>("/me/free-practice", body, options)
      );
    },
    async answer(question_id: string, option_id: string) {
      const body: FreePracticeAnswer = { question_id, option_id };
      const data = decodeFreePractice(
        await http.post<FreePractice>("/me/free-practice/answer", body)
      );
      if (
        data.question?.id !== question_id ||
        data.feedback?.chosen_id !== option_id
      )
        invalid();
      return data;
    },
    async next(question_id: string) {
      const body: FreePracticeAdvance = { question_id };
      const data = decodeFreePractice(
        await http.post<FreePractice>("/me/free-practice/next", body)
      );
      if (data.question?.id === question_id) invalid();
      return data;
    }
  };
}
