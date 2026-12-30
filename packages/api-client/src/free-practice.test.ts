import { expect, it, vi } from "vitest";
import { createFreePractice } from "./free-practice";
import { createHttpClient } from "./http";
const question = {
  id: "q",
  entry_id: "e",
  word: "bank",
  ipa: null,
  sentence: "At the bank.",
  pos: "noun",
  options: ["a", "b", "c", "d"].map((id) => ({ id, text: id }))
};
const state = {
  question,
  level: "A1",
  account_level: "A1",
  profile: "AmE",
  lists: [{ level: "A1", practiced: 0, total: 1 }],
  practiced: 0,
  total: 1,
  feedback: null
};
it("uses the current session and refuses answers for the wrong question", async () => {
  const h = createHttpClient({ baseUrl: "/api/v1" });
  const post = vi.spyOn(h, "post").mockResolvedValue(state);
  const api = createFreePractice(h);
  expect(await api.open()).toEqual(state);
  expect(post).toHaveBeenCalledWith("/me/free-practice", {}, undefined);
  await expect(api.answer("old", "a")).rejects.toThrow();
  post.mockResolvedValue({
    ...state,
    feedback: { chosen_id: "a", correct_id: "d", correct: false }
  });
  expect((await api.answer("q", "a")).feedback?.correct).toBe(false);
  expect(post).toHaveBeenLastCalledWith("/me/free-practice/answer", {
    question_id: "q",
    option_id: "a"
  });
});
it("does not display malformed, duplicate or answer-leaking questions", async () => {
  const http = createHttpClient({ baseUrl: "/api/v1" });
  const post = vi.spyOn(http, "post");
  for (const change of [
    { correct_id: "a" },
    { ipa: 23 },
    { options: question.options.slice(1) },
    { options: Array(4).fill(question.options[0]) }
  ]) {
    post.mockResolvedValue({ ...state, question: { ...question, ...change } });
    await expect(createFreePractice(http).open()).rejects.toThrow();
  }
});
