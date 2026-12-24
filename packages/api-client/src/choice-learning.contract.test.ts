import { expect, it, vi } from "vitest";
import type { HttpClient } from "./http";
import { createLearningTaskEndpoints } from "./learning-tasks";
import { validateRuntimeSchema } from "./runtime-schema";
const id = "0199bd15-8100-7000-8000-000000000001";
it("accepts negotiated practice configuration features without requiring them from old servers", () => {
  expect(
    validateRuntimeSchema("LearningCapabilities", {
      question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
      choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
      practice_features: [
        "mixed_types_v1",
        "resume_wordlist_v1",
        "spelling_handwriting_v1"
      ],
      practice_modes: ["mastery_v1"]
    }).valid
  ).toBe(true);
  expect(
    validateRuntimeSchema("LearningCapabilities", {
      question_types: ["spelling_zh_to_en"]
    }).valid
  ).toBe(true);
});
const source = {
  entry_id: id,
  publication_id: id,
  pos_id: id,
  meaning_id: id,
  definition_id: id,
  form_id: id
};
const candidate = {
  candidate_ref: "source-1",
  source,
  content_fingerprint: "fingerprint",
  spelling: "apple",
  part_of_speech: "n.",
  level: "A1",
  definition: "苹果",
  other_definitions: [],
  accepted_spellings: ["apple"],
  answer_profile: "BrE",
  form_type: "base",
  teaching_eligible: true
};
it("choice capability is explicit and legacy spelling tasks remain valid", async () => {
  const http = {
    get: vi.fn().mockResolvedValue({
      question_types: ["spelling_zh_to_en", "choice_zh_to_en"]
    })
  } as unknown as HttpClient;
  expect(
    (await createLearningTaskEndpoints(http).capabilities()).question_types
  ).toContain("choice_zh_to_en");
  expect(http.get).toHaveBeenCalledWith("/me/learning-capabilities", {
    headers: {
      "x-tsz-class-task-types": "v2",
      "X-TSZ-Learning-Capabilities":
        "choice-v1,mastery-v1,wordlist-spelling-v1,strict-choice-v1,practice-config-v1,handwriting-v1,choice-en-to-zh-v1,unified-spelling-v1,mixed-follow-along-v1,multi-select-v1,translation-v1,wordlist-meanings-v1,adaptive-wordlist-v1,practice-display-v1,skill-practice-v1,skill-text-v1,dictation-v1,class-task-v2"
    }
  });
  const task = {
    id,
    name: "拼写",
    task_type: "daily",
    wordlist_ids: [id],
    daily_question_count: 2,
    ends_at: null,
    state: "active",
    revision: 1,
    created_at: "2026-10-28T00:00:00Z"
  };
  expect(validateRuntimeSchema("LearningTask", task).valid).toBe(true);
  expect(
    validateRuntimeSchema("LearningTask", {
      ...task,
      question_type: "choice_zh_to_en"
    }).valid
  ).toBe(true);
});

it("negotiates strict choice separately from the legacy question type", () => {
  expect(
    validateRuntimeSchema("LearningCapabilities", {
      question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
      choice_policies: ["strict_tiered_v1"]
    }).valid
  ).toBe(true);
  expect(
    validateRuntimeSchema("LearningCapabilities", {
      question_types: ["spelling_zh_to_en"],
      choice_policies: ["strict_tiered_v1"],
      correct_option_id: "not-public"
    }).valid
  ).toBe(false);
});

it("unanswered choice options contain only opaque IDs and spelling; source and answer metadata are rejected", () => {
  const question = {
    id,
    position: 0,
    answered: false,
    content_available: true,
    prompt: { definition: "苹果", part_of_speech: "n." },
    options: [
      { option_id: "o1", spelling: "apple" },
      { option_id: "o2", spelling: "banana" },
      { option_id: "o3", spelling: "pear" },
      { option_id: "o4", spelling: "orange" }
    ],
    feedback: null
  };
  const page = {
    items: [question],
    pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 }
  };
  expect(validateRuntimeSchema("LearningQuestionPage", page).valid).toBe(true);
  for (const extra of [{ correct_option_id: "o1" }, { source }]) {
    expect(
      validateRuntimeSchema("LearningQuestionPage", {
        ...page,
        items: [{ ...question, ...extra }]
      }).valid
    ).toBe(false);
  }
  expect(
    validateRuntimeSchema("LearningQuestionPage", {
      ...page,
      items: [{ ...question, options: [{ ...question.options[0], candidate }] }]
    }).valid
  ).toBe(false);
});

it("reads only the requested choice explanation and rejects incomplete or private option data", async () => {
  const options = ["apple", "orange", "pear", "banana"].map((spelling, i) => ({
    option_id: `o${i}`,
    spelling,
    definition: ["苹果", "橙子", "梨", "香蕉"][i]
  }));
  const data = { question_id: id, options };
  const example = {
    text: "An apple.",
    translation: "一个苹果。",
    highlight_start: 3,
    highlight_end: 8
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(data)
    .mockResolvedValueOnce({ ...data, example })
    .mockResolvedValueOnce({ ...data, options: options.slice(1) })
    .mockResolvedValueOnce({
      ...data,
      options: options.map((o) => ({ ...o, source }))
    });
  const api = createLearningTaskEndpoints({ get } as unknown as HttpClient);
  const { signal } = new AbortController();
  await expect(api.choiceExplanation("run", id, { signal })).resolves.toEqual(
    data
  );
  expect(get).toHaveBeenCalledWith(
    `/me/learning-runs/run/questions/${id}/choice-explanation`,
    expect.objectContaining({
      signal,
      headers: expect.objectContaining({
        "X-TSZ-Learning-Capabilities":
          expect.stringContaining("choice-en-to-zh-v1")
      })
    })
  );
  await expect(api.choiceExplanation("run", id)).resolves.toEqual({
    ...data,
    example
  });
  await expect(api.choiceExplanation("run", id)).rejects.toThrow();
  await expect(api.choiceExplanation("run", id)).rejects.toThrow();
});

it("decodes the public structure and rejects a pre-answer multi-select key inside it", async () => {
  const multi = {
    text: "to draw something",
    highlight_start: 3,
    highlight_end: 7,
    options: [
      { option_id: "o1", definition: "画出" },
      { option_id: "o2", definition: "拉动" },
      { option_id: "o3", definition: "称量" },
      { option_id: "o4", definition: "折叠" }
    ]
  };
  const question = {
    id,
    position: 0,
    answered: false,
    content_available: true,
    prompt: null,
    multi_select: multi,
    feedback: null
  };
  const page = {
    items: [question],
    pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 }
  };
  const scoped = {
    ...page,
    items: [{ ...question, multi_select: { ...multi, list_scoped: true } }]
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(page)
    .mockResolvedValueOnce(scoped)
    .mockResolvedValueOnce({
      ...page,
      items: [
        {
          ...question,
          multi_select: { ...multi, correct_option_ids: ["o1", "o2"] }
        }
      ]
    });
  const endpoint = createLearningTaskEndpoints({
    get
  } as unknown as HttpClient);
  await expect(endpoint.questions(id)).resolves.toMatchObject(page);
  await expect(endpoint.questions(id)).resolves.toMatchObject(scoped);
  await expect(endpoint.questions(id)).rejects.toThrow();
});
