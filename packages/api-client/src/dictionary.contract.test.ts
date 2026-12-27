import { describe, expect, it, vi } from "vitest";
import { createEndpoints } from "./endpoints";
import { createHttpClient, type HttpClient } from "./http";
import snapshot from "./openapi.snapshot.json";
import { validateRuntimeSchema } from "./runtime-schema";
const uuid = "00000000-0000-4000-8000-000000000001";
describe("词典请求契约", () => {
  it("查询编码及路径对应后端已实现的接口", async () => {
    const empty = {
      items: [],
      pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 }
    };
    const get = vi.fn().mockResolvedValue(empty);
    const endpoints = createEndpoints({ get } as unknown as HttpClient);
    const controller = new AbortController();
    await endpoints.dictionary.search("day in, day out", 1, {
      signal: controller.signal
    });
    const url = new URL(get.mock.calls[0]![0], "https://example.test");
    expect(url.pathname).toBe("/dictionary");
    expect(url.searchParams.get("q")).toBe("day in, day out");
    expect(get.mock.calls[0]![1]).toEqual({
      signal: controller.signal,
      headers: {
        "X-TSZ-Voice-Versions": "v6",
        "X-TSZ-Voice-Locales": "v1",
        "X-TSZ-Voice-Models": "v1"
      }
    });
    for (const path of [
      "/dictionary",
      "/dictionary/entries/{id}",
      "/dictionary/entries/{id}/audio/{asset_id}"
    ])
      expect(snapshot.paths[path as keyof typeof snapshot.paths]).toContain(
        "get"
      );
    get.mockResolvedValue({
      url: "https://audio.example.test/a.mp3",
      expires_at: "2026-10-15T00:00:00Z",
      url_expires_in_seconds: 60
    });
    await endpoints.dictionary.audio(uuid, uuid);
    expect(get.mock.calls[1]![0]).toBe(
      `/dictionary/entries/${uuid}/audio/${uuid}`
    );
    expect(get.mock.calls[1]![1]).toMatchObject({
      headers: { "X-TSZ-Voice-Models": "v1" }
    });
  });
  it("查词与反馈使用同一词义契约，保留英文词面和释义原文", async () => {
    const term = "sense";
    const candidate = {
      entry_id: uuid,
      publication_id: uuid,
      headword: term,
      kind: "word",
      matches: [{ kind: "headword", surface: term, meaning_ids: [uuid] }],
      meanings: [
        {
          meaning_id: uuid,
          pos_id: uuid,
          pos: "noun",
          gloss: "a sense of direction",
          level: "B1"
        }
      ]
    };
    const result = {
      outcome: "exact",
      exact_groups: [candidate],
      has_related: false,
      suggestions: [],
      related: [],
      pagination: { page: 1, page_size: 20, has_more: false },
      index_version: "v1"
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json(result))
      .mockResolvedValueOnce(Response.json({ receipt_id: uuid }));
    vi.stubGlobal("fetch", fetch);
    try {
      const api = createEndpoints(
        createHttpClient({ baseUrl: "/api/v1" })
      ).dictionary;
      await expect(api.lookup({ q: term })).resolves.toEqual(result);
      const feedback = {
        category: "missing_meaning" as const,
        idempotency_key: uuid,
        entry_id: uuid,
        publication_id: uuid
      };
      await api.feedback(feedback);
      for (const [, init] of fetch.mock.calls) {
        expect(new Headers(init.headers).get("X-TSZ-Meaning")).toBe("v1");
      }
      expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({ q: term });
      expect(JSON.parse(fetch.mock.calls[1]![1].body)).toEqual(feedback);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("拒绝缺字段、后台字段和破损发布响应", () => {
    const content = {
      entry_id: uuid,
      publication_id: uuid,
      label: "apple",
      kind: "word",
      pos: []
    };
    const entry = { content, audio: [], examples: [] };
    expect(validateRuntimeSchema("DictionaryEntry", entry).valid).toBe(true);
    expect(
      validateRuntimeSchema("DictionaryEntry", {
        ...entry,
        audio: [{ target_id: uuid, asset_id: uuid, locale: "en-GB" }]
      }).valid
    ).toBe(true);
    expect(
      validateRuntimeSchema("DictionaryEntry", {
        ...entry,
        audio: [
          {
            target_id: uuid,
            asset_id: uuid,
            locale: "en-IN",
            accent_group: "other"
          }
        ]
      }).valid
    ).toBe(true);
    expect(
      validateRuntimeSchema("DictionaryEntry", {
        ...entry,
        created_by: "private"
      }).valid
    ).toBe(false);
    expect(
      validateRuntimeSchema("DictionaryEntry", { content, audio: [] }).valid
    ).toBe(false);
  });
});
it("分组查询与报错提交只用 POST，接受取消信号并拒绝无效回执", async () => {
  const body = {
    outcome: "empty",
    exact_groups: [],
    has_related: false,
    suggestions: [],
    related: [],
    pagination: { page: 1, page_size: 20, has_more: false },
    index_version: "v1"
  };
  const post = vi
    .fn()
    .mockResolvedValueOnce(body)
    .mockResolvedValueOnce({ receipt_id: uuid })
    .mockResolvedValue({});
  const api = createEndpoints({ post } as unknown as HttpClient).dictionary;
  const signal = new AbortController().signal;
  await expect(
    api.lookup({ q: "take off", page: 1, page_size: 20 }, { signal })
  ).resolves.toEqual(body);
  expect(post).toHaveBeenCalledWith(
    "/dictionary/lookup",
    { q: "take off", page: 1, page_size: 20 },
    { signal }
  );
  const request = {
    category: "missing_word" as const,
    idempotency_key: uuid,
    term: "apple"
  };
  await expect(api.feedback(request)).resolves.toEqual({ receipt_id: uuid });
  expect(post).toHaveBeenCalledWith("/dictionary/feedback", request, {
    headers: { "X-TSZ-Voice-Models": "v1" }
  });
  await expect(api.feedback(request)).rejects.toThrow();
  await expect(api.lookup({ q: "went" })).rejects.toThrow();
});

it("联想按词面编码、支持取消并校验简释", async () => {
  const get = vi
    .fn()
    .mockResolvedValueOnce({ items: [] })
    .mockResolvedValueOnce({ items: [{ term: "a&b" }] });
  const { dictionary } = createEndpoints({ get } as unknown as HttpClient);
  const signal = new AbortController().signal;
  await expect(dictionary.suggest("a&b", { signal })).resolves.toEqual({
    items: []
  });
  expect(get).toHaveBeenCalledWith("/dictionary/suggest?q=a%26b", { signal });
  await expect(dictionary.suggest("a&b")).rejects.toThrow();
});
