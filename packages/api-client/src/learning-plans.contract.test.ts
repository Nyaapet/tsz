import { it, expect, vi } from "vitest";
import { createLearningPlanEndpoints } from "./learning-plans";
import type { HttpClient } from "./http";
import { validateRuntimeSchema } from "./runtime-schema";
import spec from "./openapi.snapshot.json";
const id = "0199bd15-8100-7000-8000-000000000001";
it("validates the nullable featured plan and sends learning capabilities", async () => {
  const get = vi
    .fn()
    .mockResolvedValueOnce({ plan: null })
    .mockResolvedValueOnce({ plan: { can_start: true } });
  const api = createLearningPlanEndpoints({ get } as unknown as HttpClient);
  const { signal } = new AbortController();
  await expect(api.featured({ signal })).resolves.toEqual({ plan: null });
  expect(get).toHaveBeenCalledWith(
    "/me/learning-plans/featured",
    expect.objectContaining({
      signal,
      headers: expect.objectContaining({
        "X-TSZ-Learning-Capabilities": expect.stringContaining("mastery-v1")
      })
    })
  );
  await expect(api.featured()).rejects.toThrow(/学习计划响应/);
});
it("decodes persisted question-type combinations and preserves atomic reuse requests", async () => {
  const value = {
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
    task: {
      id,
      name: "词表续练",
      task_type: "longterm",
      question_type: "choice_zh_to_en",
      wordlist_ids: [id],
      daily_question_count: null,
      ends_at: null,
      state: "active",
      revision: 1,
      created_at: "2026-11-02T00:00:00Z"
    },
    mode: "mastery_v1",
    schedule: null,
    sources: [],
    current_cycle: null,
    current_run: null,
    today_available_count: 2,
    estimated_learning_days: null,
    estimate_from_day: null,
    schedule_at_risk: false,
    status: "ready",
    can_start: true,
    can_start_next_cycle: false,
    can_restart_blocked_cycle: false,
    reasons: [],
    server_time: "2026-11-02T00:00:00Z",
    business_day: "2026-11-02",
    next_day_at: "2026-11-02T20:00:00Z",
    timezone: "Asia/Shanghai"
  };
  const http = {
    post: vi.fn().mockResolvedValue(value)
  } as unknown as HttpClient;
  const data = {
    idempotency_key: id,
    name: "词表续练",
    task_type: "longterm" as const,
    wordlist_ids: [id],
    daily_question_count: null,
    schedule: null,
    preview_fingerprint: "fingerprint",
    practice_mode: "mastery_v1" as const,
    question_type: "choice_zh_to_en" as const,
    choice_policy: "mixed_tiered_v1" as const,
    reuse_active: true
  };
  const plan = await createLearningPlanEndpoints(http).create(data);
  expect(plan.question_types).toEqual(["spelling_zh_to_en", "choice_zh_to_en"]);
  expect(http.post).toHaveBeenCalledWith(
    "/me/learning-plans",
    data,
    expect.objectContaining({
      headers: expect.objectContaining({
        "X-TSZ-Learning-Capabilities":
          expect.stringContaining("practice-config-v1")
      })
    })
  );
  const { question_types: _types, ...legacy } = value;
  expect(validateRuntimeSchema("LearningPlan", legacy).valid).toBe(true);
  expect(
    validateRuntimeSchema("LearningPlan", {
      ...value,
      question_types: "choice_zh_to_en"
    }).valid
  ).toBe(false);
});
it("new plan operations are declared separately while shared run and answer shapes remain frozen", () => {
  expect(spec.paths["/me/learning-plans"]).toEqual(["get", "post"]);
  expect(spec.paths["/me/learning-plans/{id}/cycles"]).toEqual(["get", "post"]);
  expect(spec.paths["/me/wordlist-library/{space}/selection"]).toEqual([
    "post"
  ]);
  expect(
    validateRuntimeSchema("LearningTask", {
      id,
      name: "任务",
      task_type: "daily",
      wordlist_ids: [id],
      daily_question_count: 10,
      ends_at: null,
      state: "active",
      revision: 1,
      created_at: "2026-10-18T00:00:00Z",
      current_cycle: null
    }).valid
  ).toBe(false);
});
it("plan creation preserves fingerprint, optional schedule and cancellation without falling back to legacy", async () => {
  const http = { post: vi.fn().mockResolvedValue({}) } as unknown as HttpClient;
  const api = createLearningPlanEndpoints(http);
  const controller = new AbortController();
  const data = {
    idempotency_key: id,
    name: "拼写",
    task_type: "daily" as const,
    wordlist_ids: [id],
    daily_question_count: 100,
    schedule: null,
    preview_fingerprint: "abc"
  };
  await expect(api.create(data, { signal: controller.signal })).rejects.toThrow(
    "不符合接口契约"
  );
  expect(http.post).toHaveBeenCalledExactlyOnceWith(
    "/me/learning-plans",
    data,
    {
      signal: controller.signal,
      headers: {
        "X-TSZ-Learning-Capabilities":
          "choice-v1,mastery-v1,wordlist-spelling-v1,strict-choice-v1,practice-config-v1,handwriting-v1,choice-en-to-zh-v1,unified-spelling-v1,mixed-follow-along-v1,multi-select-v1,translation-v1,wordlist-meanings-v1,adaptive-wordlist-v1,practice-display-v1,skill-practice-v1,skill-text-v1"
      }
    }
  );
});

it("opts in to initial practice diagnostics and also accepts legacy previews", async () => {
  const legacy = {
    entry_count: 3,
    eligible_count: 3,
    custom_word_count: 0,
    exclusions: {
      unavailable_entries: 0,
      context_dependent: 0,
      no_chinese_definition: 0,
      no_base_form: 0,
      answer_in_prompt: 0
    },
    settings: { cefr_level: "B1", english_variant: "AmE" },
    estimated_learning_days: null,
    available_learning_days: null,
    can_create: true,
    reasons: [],
    preview_fingerprint: "fingerprint",
    server_time: "2026-12-07T00:00:00Z",
    business_day: "2026-12-07",
    timezone: "Asia/Shanghai"
  };
  const readiness = [
    {
      question_type: "multi_select",
      source_count: 0,
      first_batch_count: 0,
      reasons: ["missing_structure"]
    },
    {
      question_type: "spelling",
      source_count: 3,
      first_batch_count: 0,
      reasons: ["not_in_first_batch"]
    }
  ];
  const post = vi
    .fn()
    .mockResolvedValueOnce({ ...legacy, practice_readiness: readiness })
    .mockResolvedValueOnce(legacy)
    .mockResolvedValueOnce({
      ...legacy,
      practice_readiness: [{ ...readiness[0], reasons: ["unknown_reason"] }]
    });
  const api = createLearningPlanEndpoints({ post } as unknown as HttpClient);
  const input = {
    task_type: "daily" as const,
    wordlist_ids: [id],
    daily_question_count: 1,
    schedule: null
  };
  expect((await api.preview(input)).practice_readiness).toEqual(readiness);
  expect(post).toHaveBeenCalledWith("/me/learning-plans/preview", input, {
    headers: {
      "X-TSZ-Learning-Capabilities": expect.stringContaining(
        ",practice-readiness-v1,multiselect-diagnostics-v1"
      )
    }
  });
  expect((await api.preview(input)).practice_readiness).toBeUndefined();
  await expect(api.preview(input)).rejects.toThrow("不符合接口契约");
  post.mockResolvedValueOnce(legacy);
  const signal = new AbortController().signal;
  await api.preview(input, { signal, includeReadiness: false });
  const defaultCapabilities =
    post.mock.calls[0]![2].headers["X-TSZ-Learning-Capabilities"];
  expect(post).toHaveBeenLastCalledWith("/me/learning-plans/preview", input, {
    signal,
    headers: {
      "X-TSZ-Learning-Capabilities": defaultCapabilities
        .split(",")
        .filter((value: string) => value !== "practice-readiness-v1")
        .join(",")
    }
  });
});

it("source refresh uses the cycle protocol with typed recovery counts", async () => {
  const value = {
    source_refresh: {
      refreshed_count: 3,
      changed_content_count: 1,
      unavailable_count: 1
    },
    preview: {
      entry_count: 3,
      eligible_count: 3,
      custom_word_count: 0,
      exclusions: {
        unavailable_entries: 0,
        context_dependent: 0,
        no_chinese_definition: 0,
        no_base_form: 0,
        answer_in_prompt: 0
      },
      settings: { cefr_level: "A1", english_variant: "BrE" },
      estimated_learning_days: null,
      available_learning_days: null,
      can_create: true,
      reasons: [],
      preview_fingerprint: "refresh-fingerprint",
      server_time: "2026-10-30T00:00:00Z",
      business_day: "2026-10-30",
      timezone: "Asia/Shanghai"
    },
    earliest_day: "2026-10-30",
    previous_covered_count: 1,
    previous_total_count: 4,
    previous_blocked_count: 3
  };
  const http = {
    post: vi.fn().mockResolvedValue(value)
  } as unknown as HttpClient;
  const api = createLearningPlanEndpoints(http);
  const request = {
    operation: "refresh_sources" as const,
    after_cycle_id: id,
    expected_revision: 3
  };
  const response = await api.cyclePreview(id, request);
  expect(response.source_refresh).toEqual(value.source_refresh);
  expect(http.post).toHaveBeenCalledWith(
    `/me/learning-plans/${id}/cycles/preview`,
    request,
    {
      headers: {
        "X-TSZ-Learning-Capabilities":
          "choice-v1,mastery-v1,wordlist-spelling-v1,strict-choice-v1,practice-config-v1,handwriting-v1,choice-en-to-zh-v1,unified-spelling-v1,mixed-follow-along-v1,multi-select-v1,translation-v1,wordlist-meanings-v1,adaptive-wordlist-v1,practice-display-v1,skill-practice-v1,skill-text-v1,multiselect-diagnostics-v1"
      }
    }
  );
  expect(
    validateRuntimeSchema("LearningCyclePreview", {
      ...value,
      source_refresh: { ...value.source_refresh, changed_content_count: "1" }
    }).valid
  ).toBe(false);
});

it("validates the study board and keeps filters on the wire", async () => {
  const get = vi
    .fn()
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({
      items: [],
      pagination: { page: 2, page_size: 12, total: 0, total_pages: 0 }
    });
  const api = createLearningPlanEndpoints({ get } as unknown as HttpClient);
  await expect(api.overview()).rejects.toThrow(/学习计划响应/);
  await expect(
    api.studyTasks({ source: "class", view: "pending", page: 2 })
  ).resolves.toMatchObject({ items: [] });
  expect(get).toHaveBeenLastCalledWith(
    "/me/study-tasks?source=class&view=pending&page=2",
    expect.objectContaining({
      headers: expect.objectContaining({
        "X-TSZ-Learning-Capabilities": expect.any(String)
      })
    })
  );
});

it("advertises skill practice and validates its separate correction result", async () => {
  const get = vi.fn().mockResolvedValue({ plan: null });
  await createLearningPlanEndpoints({
    get
  } as unknown as HttpClient).featured();
  expect(
    get.mock.calls[0]?.[1].headers["X-TSZ-Learning-Capabilities"]
  ).toContain("skill-practice-v1");
  const payload = {
    status: "cooldown",
    question: null,
    remedy_id: null,
    is_correct: null
  };
  expect(validateRuntimeSchema("SkillRemedy", payload).valid).toBe(true);
  expect(
    validateRuntimeSchema("SkillRemedy", {
      ...payload,
      correct_answer: "secret"
    }).valid
  ).toBe(false);
});

it("opts in only on plan start, checking the first page while accepting an older server", async () => {
  const run = {
    phase_state: "active",
    active_phase_index: null,
    phases: [],
    id,
    task_id: id,
    task_type: "daily",
    state: "active",
    question_type: "spelling_zh_to_en",
    task_revision: 1,
    business_day: "2026-10-07",
    expires_at: null,
    started_at: "2026-10-07T00:00:00Z",
    server_time: "2026-10-07T00:00:00Z",
    settings: { cefr_level: "A1", english_variant: "BrE" },
    target_count: 1,
    answered_count: 0,
    correct_count: 0,
    generation_version: "v1",
    grading_version: "v1",
    completion_id: null
  };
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
    pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 }
  };
  const post = vi
    .fn()
    .mockResolvedValueOnce(run)
    .mockResolvedValueOnce({ ...run, initial_questions: page })
    .mockResolvedValueOnce({
      ...run,
      initial_questions: {
        ...page,
        items: [{ ...page.items[0], answer_snapshot: ["apple"] }]
      }
    });
  const api = createLearningPlanEndpoints({ post } as unknown as HttpClient);
  const body = {
    idempotency_key: id,
    expected_revision: 1,
    after_run_id: null
  };
  await expect(api.start(id, body)).resolves.toEqual(run);
  expect(
    post.mock.calls[0]![2].headers["X-TSZ-Learning-Capabilities"]
  ).not.toContain("start-page-v1");
  const options = { includeInitialQuestions: true };
  await expect(api.start(id, body, options)).resolves.toEqual({
    ...run,
    initial_questions: page
  });
  expect(
    post.mock.calls[1]![2].headers["X-TSZ-Learning-Capabilities"]
  ).toContain(",start-page-v1");
  expect(
    post.mock.calls[1]![2].headers["X-TSZ-Learning-Capabilities"]
  ).not.toContain("first-window-v1");
  await expect(
    api.start(id, body, { ...options, preferFirstWindow: true })
  ).rejects.toThrow(/不符合接口契约/);
  expect(
    post.mock.calls[2]![2].headers["X-TSZ-Learning-Capabilities"]
  ).toContain("start-page-v1,first-window-v1");
});
