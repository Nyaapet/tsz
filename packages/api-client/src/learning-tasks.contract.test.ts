import { describe, expect, it, vi } from "vitest";
import { createLearningTaskEndpoints } from "./learning-tasks";
import { validateRuntimeSchema } from "./runtime-schema";
import type { HttpClient } from "./http";
const id = "0199bd15-8100-7000-8000-000000000001";
const task = {
  id,
  name: "任务",
  task_type: "daily",
  wordlist_ids: [id],
  daily_question_count: 2,
  ends_at: null,
  state: "active",
  revision: 1,
  created_at: "2026-10-07T00:00:00Z"
};
describe("learning wire contract", () => {
  it("validates actual business dates and rejects invented reward fields", () => {
    const detail = {
      task,
      server_time: "2026-10-07T00:00:00Z",
      business_day: "2026-10-07",
      timezone: "Asia/Shanghai",
      current_run: null
    };
    expect(validateRuntimeSchema("LearningTaskDetail", detail).valid).toBe(
      true
    );
    expect(
      validateRuntimeSchema("LearningTaskDetail", {
        ...detail,
        business_day: "2026-02-30"
      }).valid
    ).toBe(false);
    expect(
      validateRuntimeSchema("LearningTaskDetail", {
        ...detail,
        business_day: "2028-02-29"
      }).valid
    ).toBe(true);
    expect(
      validateRuntimeSchema("LearningTask", { ...task, coins_earned: 10 }).valid
    ).toBe(false);
  });
  it("preserves answer intent and abort signal and rejects unexpected answer snapshot", async () => {
    const http = {
      post: vi.fn().mockResolvedValue({ answer_snapshot: ["apple"] })
    } as unknown as HttpClient;
    const api = createLearningTaskEndpoints(http);
    const controller = new AbortController();
    const data = { idempotency_key: id, question_id: id, answer: "wrong" };
    await expect(
      api.answer(id, data, { signal: controller.signal })
    ).rejects.toThrow("学习响应不符合接口契约");
    expect(http.post).toHaveBeenCalledWith(
      `/me/learning-runs/${id}/answers`,
      data,
      {
        signal: controller.signal,
        headers: {
          "X-TSZ-Learning-Capabilities":
            "choice-v1,mastery-v1,wordlist-spelling-v1,strict-choice-v1,practice-config-v1,handwriting-v1,choice-en-to-zh-v1,unified-spelling-v1,mixed-follow-along-v1,multi-select-v1,translation-v1,wordlist-meanings-v1,adaptive-wordlist-v1,practice-display-v1,skill-practice-v1,skill-text-v1,dictation-v1"
        }
      }
    );
  });
  it("never accepts answers on unanswered question DTO", () => {
    const page = {
      items: [
        {
          id,
          position: 0,
          answered: false,
          content_available: true,
          prompt: { definition: "苹果", part_of_speech: "noun" },
          feedback: null
        }
      ],
      pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 }
    };
    expect(validateRuntimeSchema("LearningQuestionPage", page).valid).toBe(
      true
    );
    expect(
      validateRuntimeSchema("LearningQuestionPage", {
        ...page,
        items: [{ ...page.items[0], answer_snapshot: { answers: ["apple"] } }]
      }).valid
    ).toBe(false);
  });
});

it("reads only answer audio with strict source, policy and effective rank metadata", async () => {
  const value = {
    policy_version: "harmonic_v1",
    occurrence: 2,
    audio: {
      publication_id: id,
      target_id: id,
      asset_id: id,
      locale: "en-AU",
      accent_group: "uk",
      source_dialect: "common",
      effective_rank: 2,
      candidate_count: 3,
      url: "https://audio.example.test/formal.mp3",
      expires_at: "2026-10-31T00:00:00Z"
    }
  };
  const http = {
    get: vi.fn().mockResolvedValue(value)
  } as unknown as HttpClient;
  const signal = new AbortController().signal;
  expect(
    await createLearningTaskEndpoints(http).audio(id, id, "uk", { signal })
  ).toEqual(value);
  expect(http.get).toHaveBeenCalledWith(
    `/me/learning-runs/${id}/questions/${id}/audio?accent=uk`,
    expect.objectContaining({ signal })
  );
  expect(
    validateRuntimeSchema("LearningQuestionAudio", { ...value, audio: null })
      .valid
  ).toBe(true);
  expect(
    validateRuntimeSchema("LearningQuestionAudio", {
      ...value,
      answer_snapshot: ["secret"]
    }).valid
  ).toBe(false);
  expect(
    validateRuntimeSchema("LearningQuestionAudio", {
      ...value,
      audio: { ...value.audio, accent_group: "other" }
    }).valid
  ).toBe(false);
});

it("uses the correction identity for translation and validates the correction receipt", async () => {
  const post = vi.fn().mockResolvedValue({ run: {}, question: null });
  const api = createLearningTaskEndpoints({ post } as unknown as HttpClient);
  const body = { action: "retry", idempotency_key: id } as const;
  const { signal } = new AbortController();
  await expect(
    api.translateRemedy(id, "correction", body, { signal })
  ).rejects.toThrow(/练习响应不符合接口契约/);
  expect(post).toHaveBeenCalledWith(
    `/me/learning-runs/${id}/remedies/correction/translation`,
    body,
    {
      signal,
      headers: {
        "X-TSZ-Learning-Capabilities": expect.stringContaining("skill-text-v1")
      }
    }
  );
});

it("decodes skill text prompts and completed structures while rejecting private material", () => {
  const question = {
    id,
    position: 0,
    answered: false,
    content_available: true,
    prompt: null,
    feedback: null
  };
  const options = ["银行", "河岸", "海滩", "湖泊"].map((definition, index) => ({
    option_id: String(index),
    definition
  }));
  const context = {
    text: "A river bank",
    highlight_start: 8,
    highlight_end: 12,
    is_sentence: true
  };
  const choice = {
    ...question,
    skill_kind: "single_choice",
    meaning_choice: { spelling: "bank", usage: context, options }
  };
  const page = {
    pagination: { page: 1, page_size: 20, total: 4, total_pages: 1 },
    items: [
      choice,
      {
        ...question,
        position: 1,
        skill_kind: "single_choice",
        meaning_choice: { spelling: "bank", custom: true, options }
      },
      {
        ...question,
        position: 2,
        skill_kind: "multi_select",
        multi_select: {
          text: "bank",
          highlight_start: 0,
          highlight_end: 4,
          list_scoped: true,
          options
        }
      },
      {
        ...question,
        position: 3,
        skill_kind: "spelling",
        answered: true,
        prompt: { definition: "河岸 · a river ____", part_of_speech: "noun" },
        feedback: {
          answer_id: id,
          is_correct: true,
          submitted_answer: "bank",
          accepted_answers: ["bank"],
          accepted_at: task.created_at,
          full_structure: "a river bank"
        }
      }
    ]
  };
  expect(validateRuntimeSchema("LearningQuestionPage", page)).toEqual({
    valid: true
  });
  const leaked = {
    ...choice,
    meaning_choice: {
      ...choice.meaning_choice,
      usage: { ...context, usage_translation: "河岸" }
    }
  };
  expect(
    validateRuntimeSchema("LearningQuestionPage", { ...page, items: [leaked] })
      .valid
  ).toBe(false);
  const translation = {
    stage: "review",
    can_retry: true,
    first_answer: "I went to the bank.",
    clues: [{ style: "word_for_word", text: "我去了银行。" }]
  };
  const remedy = {
    status: "ready",
    remedy_id: id,
    is_correct: null,
    question: { ...question, skill_kind: "translation", translation }
  };
  expect(validateRuntimeSchema("SkillRemedy", remedy)).toEqual({ valid: true });
  expect(
    validateRuntimeSchema("SkillRemedy", {
      ...remedy,
      question: { ...remedy.question, answer_snapshot: {} }
    }).valid
  ).toBe(false);
});

it("accepts a masked dictation question without returning answer data", () => {
  const page = {
    pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 },
    items: [
      {
        id,
        position: 0,
        answered: false,
        content_available: true,
        skill_kind: "dictation",
        prompt: { definition: "an ____", part_of_speech: "noun" },
        feedback: null
      }
    ]
  };
  expect(validateRuntimeSchema("LearningQuestionPage", page)).toEqual({
    valid: true
  });
  expect(
    validateRuntimeSchema("LearningQuestionPage", {
      ...page,
      items: [{ ...page.items[0], answer_snapshot: { answers: ["apple"] } }]
    }).valid
  ).toBe(false);
});

it("只有显式要求进度的取题才声明 run-page-v1，并严格校验可选的同事务进度", async () => {
  const page = {
    items: [],
    pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
  };
  const current_run = {
    id,
    task_id: id,
    task_type: "daily",
    question_type: "spelling_zh_to_en",
    state: "cancelled",
    task_revision: 1,
    business_day: "2026-12-20",
    expires_at: null,
    started_at: "2026-12-20T00:00:00Z",
    server_time: "2026-12-20T00:01:00Z",
    settings: { cefr_level: "A1", english_variant: "BrE" },
    target_count: 0,
    answered_count: 0,
    correct_count: 0,
    generation_version: "v1",
    grading_version: "v1",
    completion_id: null
  };
  const get = vi
    .fn()
    .mockResolvedValueOnce(page)
    .mockResolvedValueOnce({ ...page, current_run })
    .mockResolvedValueOnce(page)
    .mockResolvedValueOnce({
      ...page,
      current_run: { ...current_run, answer_snapshot: "secret" }
    });
  const api = createLearningTaskEndpoints({ get } as unknown as HttpClient);
  const query = { page: 1, page_size: 50 };
  await expect(api.questions(id, query)).resolves.toEqual(page);
  const opts = { includeCurrentRun: true };
  await expect(api.questions(id, query, opts)).resolves.toEqual({
    ...page,
    current_run
  });
  await expect(api.questions(id, query, opts)).resolves.toEqual(page);
  await expect(api.questions(id, query, opts)).rejects.toThrow(
    /不符合接口契约/
  );
  expect(
    get.mock.calls[0]![1].headers["X-TSZ-Learning-Capabilities"]
  ).not.toContain("run-page-v1");
  expect(
    get.mock.calls[1]![1].headers["X-TSZ-Learning-Capabilities"]
  ).toContain(",run-page-v1");
});
