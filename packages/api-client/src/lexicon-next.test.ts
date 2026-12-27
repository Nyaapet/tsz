import { describe, expect, it, vi } from "vitest";
import type {
  NextAgentInput,
  NextAgentResult,
  NextDraft,
  NextEntry,
  NextEntryMatchInput
} from "@tsz/types";
import { createAdminEndpoints } from "./admin";
import { createHttpClient, HttpError } from "./http";
import { decodeNextEntry, decodeNextEntryView } from "./lexicon-next";
import { validateRuntimeSchema } from "./runtime-schema";
import snapshot from "./openapi.snapshot.json";

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const draft: NextDraft = {
  schema_version: 1,
  headword: "centre",
  forms: [
    { id: uuid(2), locale: "en-GB", text: "centre" },
    { id: uuid(3), locale: "en-US", text: "center" }
  ],
  meanings: [
    {
      id: uuid(4),
      part_of_speech: null,
      definitions: [
        {
          id: uuid(5),
          locale: "en-GB",
          text: "the middle",
          style: "definition"
        },
        {
          id: uuid(6),
          locale: "zh-Hans",
          text: "中心位置",
          style: "definition"
        },
        {
          id: uuid(7),
          locale: "zh-Hant",
          text: "中心位置（繁體）",
          style: "definition"
        }
      ],
      equivalents: []
    }
  ]
};
const entry: NextEntry = {
  id: uuid(1),
  target_language: "en",
  kind: "word",
  owner_id: uuid(8),
  revision: 2,
  updated_at: "2026-11-11T00:00:00Z",
  draft
};

function client(reply: unknown, status = 200) {
  const fetch = vi.fn().mockImplementation(
    async () =>
      new Response(JSON.stringify(reply), {
        status,
        headers: { "content-type": "application/json" }
      })
  );
  vi.stubGlobal("fetch", fetch);
  const api = createAdminEndpoints(
    createHttpClient({ baseUrl: "https://test.invalid/api/v1/admin" })
  ).lexiconNext;
  return { api, fetch };
}

it("读取新词义字段时保留英文原文，拒绝旧字段及新旧字段并存", async () => {
  const current = {
    ...entry,
    draft: {
      schema_version: 1,
      headword: "sense",
      forms: [],
      meanings: []
    }
  };
  const { api, fetch } = client(current);
  await expect(api.get(entry.id)).resolves.toEqual(current);
  expect(
    new Headers(fetch.mock.calls[0]![1].headers).get("X-TSZ-Meaning")
  ).toBe("v1");
  const legacy = {
    schema_version: 1,
    headword: "sense",
    forms: [],
    senses: []
  };
  for (const draft of [legacy, { ...current.draft, ...legacy }]) {
    expect(() => decodeNextEntry({ ...entry, draft })).toThrow();
  }
});

describe("entry assistant Admin contract", () => {
  const root = `https://test.invalid/api/v1/admin/lexicon-next/entries/${entry.id}`;
  const queued = {
    task_id: uuid(20),
    entry_id: entry.id,
    base_revision: 7,
    target_locale: "en-GB",
    medium_locale: "zh-Hans",
    status: "queued",
    stage: "generate",
    audio_ready: 0,
    audio_total: 0,
    issues: []
  };
  const contentVersion = "a".repeat(64);
  const reviewIssue = {
    node_id: uuid(21),
    field: "sentence_translation_review",
    message: "请确认例句译文",
    meaning_id: uuid(22),
    sentence_id: uuid(23),
    variant_id: uuid(24),
    target_locale: "en-GB",
    translation_id: uuid(21),
    review_item_id: uuid(25),
    content_version: contentVersion
  };
  const review = {
    ...queued,
    base_revision: 8,
    status: "needs_review",
    stage: "publication_check",
    audio_ready: 1,
    audio_total: 1,
    issues: [reviewIssue]
  };
  it("任务请求保留修订和请求 ID，幂等重放可返回推进后的任务", async () => {
    const { api, fetch } = client(queued);
    const queuedRetry = { ...queued, base_revision: 8, stage: "audio" };
    fetch
      .mockResolvedValueOnce(Response.json({ task: null }))
      .mockResolvedValueOnce(Response.json(queued))
      .mockResolvedValueOnce(Response.json(review))
      .mockResolvedValueOnce(Response.json(queuedRetry))
      .mockResolvedValueOnce(Response.json(review));
    const start = {
      request_id: uuid(26),
      base_revision: 7,
      target_locale: "en-GB" as const,
      medium_locale: "zh-Hans"
    };
    const retry = { request_id: uuid(27), base_revision: 8 };
    await expect(api.getEntryTask(entry.id)).resolves.toEqual({ task: null });
    await expect(api.startEntryTask(entry.id, start)).resolves.toEqual(queued);
    await expect(api.startEntryTask(entry.id, start)).resolves.toEqual(review);
    await expect(
      api.retryEntryTask(entry.id, queued.task_id, retry)
    ).resolves.toEqual(queuedRetry);
    await expect(
      api.retryEntryTask(entry.id, queued.task_id, retry)
    ).resolves.toEqual(review);
    expect(
      fetch.mock.calls.map(([url, init]) => [
        String(url),
        new Request(url, init).method,
        init.body == null ? undefined : JSON.parse(init.body)
      ])
    ).toEqual([
      [`${root}/assistant-tasks/latest`, "GET", undefined],
      [`${root}/assistant-tasks`, "POST", start],
      [`${root}/assistant-tasks`, "POST", start],
      [`${root}/assistant-tasks/${queued.task_id}/retry`, "POST", retry],
      [`${root}/assistant-tasks/${queued.task_id}/retry`, "POST", retry]
    ]);
  });
  it("启动和重试保留 409 幂等冲突", async () => {
    const { api, fetch } = client(
      {
        title: "Idempotency conflict",
        status: 409,
        code: "idempotency_conflict"
      },
      409
    );
    const request = { request_id: uuid(26), base_revision: 8 };
    const conflict = { status: 409, code: "idempotency_conflict" };
    await expect(
      api.startEntryTask(entry.id, {
        ...request,
        target_locale: "en-US",
        medium_locale: "zh-Hans"
      })
    ).rejects.toMatchObject(conflict);
    await expect(
      api.retryEntryTask(entry.id, queued.task_id, request)
    ).rejects.toMatchObject(conflict);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("接受服务端返回的小写 UUID 对应大写的路径参数", async () => {
    const entryId = "67e55044-10b1-426f-9247-bb680e5fe0c8";
    const taskId = "ba122d2f-ae1b-495c-9ddd-2405c9b3e80d";
    const reviewItemId = "dd8e3e93-adfb-4012-85c9-7fb6bad0b4fa";
    const task = { ...queued, entry_id: entryId, task_id: taskId };
    const confirmed = {
      review_item_id: reviewItemId,
      content_version: contentVersion,
      confirmed: true
    };
    const { api, fetch } = client(task);
    fetch
      .mockResolvedValueOnce(Response.json(task))
      .mockResolvedValueOnce(Response.json({ task }))
      .mockResolvedValueOnce(Response.json(task))
      .mockResolvedValueOnce(Response.json(confirmed));
    const request = { request_id: uuid(26), base_revision: 7 };
    const requestedEntry = entryId.toUpperCase();
    await expect(
      api.startEntryTask(requestedEntry, {
        ...request,
        target_locale: "en-GB",
        medium_locale: "zh-Hans"
      })
    ).resolves.toEqual(task);
    await expect(api.getEntryTask(requestedEntry)).resolves.toEqual({ task });
    await expect(
      api.retryEntryTask(entryId, taskId.toUpperCase(), request)
    ).resolves.toEqual(task);
    await expect(
      api.confirmReviewItem(entryId, reviewItemId.toUpperCase(), {
        ...request,
        content_version: contentVersion
      })
    ).resolves.toEqual(confirmed);
  });
  it("仅向能力目录和预检协商扩展字段，旧版响应仍可读", async () => {
    const legacy = {
      schema_version: 1,
      language_rules_version: "lexicon-next-en-zh-1",
      languages: [],
      manual_drafts: true,
      generation: false,
      publishing: true
    };
    const upgraded = {
      ...legacy,
      entry_assistant_tasks: true,
      sentence_review_items: true
    };
    const base = { base_revision: 7, base_lifecycle_revision: 1 };
    const preview = {
      entry_id: entry.id,
      revision: 7,
      lifecycle_revision: 1,
      preview_token: contentVersion,
      can_publish: false,
      warnings: [],
      issues: [reviewIssue]
    };
    const old = {
      ...preview,
      issues: [
        {
          node_id: reviewIssue.node_id,
          field: reviewIssue.field,
          message: reviewIssue.message
        }
      ]
    };
    const { api, fetch } = client(legacy);
    for (const result of [legacy, upgraded, old, preview])
      fetch.mockResolvedValueOnce(Response.json(result));
    await expect(api.capabilities()).resolves.toEqual(legacy);
    await expect(api.capabilities()).resolves.toEqual(upgraded);
    await expect(api.publicationPreview(entry.id, base)).resolves.toEqual(old);
    await expect(api.publicationPreview(entry.id, base)).resolves.toEqual(
      preview
    );
    expect(
      fetch.mock.calls.map(([, init]) =>
        new Headers(init.headers).get("x-tsz-next-sentence-review-items")
      )
    ).toEqual(["v1", "v1", "v1", "v1"]);
  });
  it("确认只发送单项及其版本，过期 409 不会重试到其他路径", async () => {
    const result = {
      review_item_id: reviewIssue.review_item_id,
      content_version: contentVersion,
      confirmed: true
    };
    const { api, fetch } = client(result);
    fetch.mockResolvedValueOnce(Response.json(result)).mockResolvedValueOnce(
      Response.json(
        {
          type: "urn:tsz:problem:revision_conflict",
          title: "Revision conflict",
          status: 409,
          detail: "内容已更新",
          code: "revision_conflict"
        },
        { status: 409 }
      )
    );
    const input = {
      request_id: uuid(28),
      base_revision: 7,
      content_version: contentVersion
    };
    await expect(
      api.confirmReviewItem(entry.id, result.review_item_id, input)
    ).resolves.toEqual(result);
    await expect(
      api.confirmReviewItem(entry.id, result.review_item_id, input)
    ).rejects.toMatchObject({ status: 409, code: "revision_conflict" });
    expect(fetch.mock.calls).toHaveLength(2);
    for (const [url, init] of fetch.mock.calls) {
      expect(String(url)).toBe(
        `${root}/review-items/${result.review_item_id}/confirm`
      );
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body)).toEqual(input);
    }
  });
  it("拒绝未知状态、其他词条的任务、非空阻断却标为可发布的任务", async () => {
    const { api, fetch } = client({ task: review });
    fetch.mockResolvedValueOnce(Response.json({ task: review }));
    await expect(api.getEntryTask(entry.id)).resolves.toEqual({ task: review });
    for (const result of [
      { task: { ...queued, status: "future" } },
      { task: { ...queued, entry_id: uuid(40) } },
      { task: { ...review, status: "ready" } },
      {
        task: {
          ...review,
          issues: [{ ...reviewIssue, content_version: undefined }]
        }
      },
      {}
    ]) {
      fetch.mockResolvedValueOnce(Response.json(result));
      await expect(api.getEntryTask(entry.id)).rejects.toThrow(
        /不符合接口契约/
      );
    }
  });
});

describe("lexicon-next authoritative wire contract", () => {
  it("反查新版词条引用时校验分页响应及词条身份", async () => {
    const result = {
      entry_id: uuid(1),
      sentence_references_visible: false,
      total: 1,
      items: [
        {
          kind: "relation",
          source_id: uuid(2),
          source_node_id: uuid(3),
          link_id: uuid(4),
          source_archived: false,
          source_segments: [],
          target_meaning_label: "中心",
          in_draft: true,
          in_publication: true
        }
      ]
    };
    const { api, fetch } = client(result);
    await expect(
      api.inboundReferences(uuid(1), { page: 2, page_size: 20 })
    ).resolves.toEqual(result);
    expect(String(fetch.mock.calls[0]![0])).toBe(
      `https://test.invalid/api/v1/admin/lexicon-next/entries/${uuid(1)}/inbound-references?page=2&page_size=20`
    );
    await expect(api.inboundReferences(uuid(2))).rejects.toThrow(/其他词条/);
    const invalid = client({
      ...result,
      items: [{ ...result.items[0], kind: "unknown" }]
    });
    await expect(invalid.api.inboundReferences(uuid(1))).rejects.toThrow(
      /不符合接口契约/
    );
  });

  it("刷新单个词典时发送草稿版本，并拒绝其他来源的资料", async () => {
    const input = {
      base_revision: 2,
      headword: "real estate",
      source: "Cambridge Dictionary" as const
    };
    const reference = {
      source: input.source,
      locator:
        "https://dictionary.cambridge.org/dictionary/english/real-estate",
      excerpt: "real estate · 词性 noun",
      status: "found"
    };
    const { api, fetch } = client(reference);
    await expect(
      api.refreshDictionaryReference(entry.id, input)
    ).resolves.toEqual(reference);
    const [url, request] = fetch.mock.calls[0]!;
    expect(url).toBe(
      `https://test.invalid/api/v1/admin/lexicon-next/entries/${entry.id}/generation/dictionary-reference`
    );
    expect(request.method).toBe("POST");
    expect(JSON.parse(request.body)).toEqual(input);

    const other = client({ ...reference, source: "Merriam-Webster" });
    await expect(
      other.api.refreshDictionaryReference(entry.id, input)
    ).rejects.toThrow("词典参考响应不符合接口契约");
  });

  function equivalentGeneration() {
    const input: NextAgentInput = {
      run_id: uuid(11),
      base_revision: 2,
      snapshot_id: "a".repeat(64),
      headword: "centre",
      target: "en-GB",
      sections: ["equivalents"],
      existing_pos: ["noun"],
      examples: [],
      meanings: [{ pos: "noun", gloss: "中心", equivalent_words: ["中心"] }]
    };
    const result: NextAgentResult = {
      run_id: input.run_id,
      snapshot_id: input.snapshot_id,
      base_revision: input.base_revision,
      done: true,
      requires_human_review: true,
      steps: [{ section: "equivalents", state: "completed", error: "" }],
      sources: [],
      proposals: {
        forms: [],
        meanings: [],
        groups: [],
        grammar: [],
        definitions: [],
        relations: [],
        dialect: [],
        examples: [],
        translations: [],
        equivalents: [{ meaning: 0, word: "中心" }]
      }
    };
    return { input, result };
  }

  it("AI 生成与候选回读均保留满分，拒绝常见度越界和超过一位小数", async () => {
    const { input, result } = equivalentGeneration();
    result.proposals.equivalents = [
      { word: "中心", commonness: 100 },
      { word: "中央", commonness: 99.9 },
      { word: "正中", commonness: 0.1 }
    ].map(({ word, commonness }) => ({
      meaning: 0,
      word,
      suggestion: { commonness, registers: [], domains: [] }
    }));
    const cached = {
      candidate: {
        source_run_id: uuid(12),
        generated_at: "2026-11-26T00:00:00Z",
        result
      }
    };
    await expect(client(result).api.generate(entry.id, input)).resolves.toEqual(
      result
    );
    await expect(
      client(cached).api.generationCandidates(entry.id, input)
    ).resolves.toEqual(cached);
    for (const score of [0, 99.95, 100.1]) {
      result.proposals.equivalents[0]!.suggestion!.commonness = score;
      expect(validateRuntimeSchema("NextAgentResult", result).valid).toBe(
        false
      );
      expect(
        validateRuntimeSchema("NextGenerationCandidates", cached).valid
      ).toBe(false);
    }
  });

  it.each(["generate", "generationCandidates"] as const)(
    "%s 在 API 回退后重新协商并移除旧版无法识别的译词输入",
    async (operation) => {
      const { input, result } = equivalentGeneration();
      const response = operation === "generate" ? result : { candidate: null };
      const capabilities = {
        schema_version: 1,
        language_rules_version: "lexicon-next-en-zh-1",
        languages: [],
        manual_drafts: true,
        generation: true,
        publishing: true
      };
      const rejected = () =>
        Response.json(
          {
            type: "about:blank",
            title: "Invalid request body",
            status: 422,
            code: "invalid_request_body"
          },
          { status: 422 }
        );
      const { api, fetch } = client(response);
      fetch
        .mockResolvedValueOnce(rejected())
        .mockResolvedValueOnce(Response.json(capabilities));
      await expect(api[operation](entry.id, input)).resolves.toEqual(response);
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(String(fetch.mock.calls[1]![0])).toMatch(/\/capabilities$/);
      expect(JSON.parse(fetch.mock.calls[2]![1].body)).toEqual({
        ...input,
        meanings: [{ pos: "noun", gloss: "中心" }]
      });
      expect(fetch.mock.calls[2]![0]).toBe(fetch.mock.calls[0]![0]);

      fetch
        .mockClear()
        .mockResolvedValueOnce(rejected())
        .mockResolvedValueOnce(
          Response.json({
            ...capabilities,
            equivalent_suggestions: true
          })
        );
      await expect(api[operation](entry.id, input)).rejects.toMatchObject({
        code: "invalid_request_body"
      });
      expect(fetch).toHaveBeenCalledTimes(2);

      // 无法区分旧服务拒绝规则还是译词时，禁止降级重发私有请求。
      const privateInput: NextAgentInput = {
        ...input,
        studio_instructions: "仅生成课程范围内的译词"
      };
      fetch.mockClear().mockResolvedValueOnce(rejected());
      await expect(
        api[operation](entry.id, privateInput)
      ).rejects.toMatchObject({
        code: "invalid_request_body"
      });
      expect(fetch).toHaveBeenCalledOnce();
      expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual(privateInput);
    }
  );

  it.each([undefined, "V-I"])(
    "生成和回读均接受可选的细分词性推荐 %s",
    async (subPos) => {
      const input: NextAgentInput = {
        run_id: uuid(11),
        base_revision: 2,
        snapshot_id: "a".repeat(64),
        headword: "rely",
        target: "en-GB",
        sections: ["grammar"],
        existing_pos: ["verb"],
        examples: [],
        meanings: []
      };
      const result: NextAgentResult = {
        run_id: input.run_id,
        base_revision: input.base_revision,
        snapshot_id: input.snapshot_id,
        done: true,
        requires_human_review: true,
        steps: [{ section: "grammar", state: "completed", error: "" }],
        sources: [],
        proposals: {
          forms: [],
          meanings: [],
          groups: [],
          grammar: [
            {
              pos: "verb",
              pattern: "rely on somebody",
              ...(subPos && { sub_pos: subPos })
            }
          ],
          definitions: [],
          equivalents: [],
          relations: [],
          examples: [],
          dialect: [],
          translations: []
        }
      };
      const generated = client(result);
      await expect(generated.api.generate(entry.id, input)).resolves.toEqual(
        result
      );
      const cached = {
        candidate: {
          source_run_id: uuid(12),
          generated_at: "2026-11-25T00:00:00Z",
          result
        }
      };
      const lookup = client(cached);
      await expect(
        lookup.api.generationCandidates(entry.id, input)
      ).resolves.toEqual(cached);
      for (const request of [generated, lookup]) {
        expect(
          new Headers(request.fetch.mock.calls[0]![1].headers).get(
            "x-tsz-next-grammar-sub-pos"
          )
        ).toBe("v1");
      }
    }
  );

  it("拓展词支持可选的内部词义关联，拒绝截断的关联", async () => {
    const input: NextAgentInput = {
      run_id: uuid(11),
      base_revision: 2,
      snapshot_id: "a".repeat(64),
      headword: "chat",
      target: "en-GB",
      sections: ["relations"],
      existing_pos: ["noun"],
      examples: [],
      meanings: [{ pos: "noun", gloss: "闲谈" }]
    };
    const target = { entry_id: uuid(13), meaning_id: uuid(14) };
    const candidate = {
      meaning: 0,
      kind: "derivative",
      word: "chatty",
      gloss: "健谈的",
      score: 80,
      target
    };
    const result: NextAgentResult = {
      run_id: input.run_id,
      base_revision: input.base_revision,
      snapshot_id: input.snapshot_id,
      done: true,
      requires_human_review: true,
      steps: [{ section: "relations", state: "completed", error: "" }],
      sources: [],
      proposals: {
        forms: [],
        meanings: [],
        groups: [],
        grammar: [],
        definitions: [],
        equivalents: [],
        relations: [candidate],
        examples: [],
        dialect: [],
        translations: []
      }
    };
    const generated = client(result);
    await expect(generated.api.generate(entry.id, input)).resolves.toEqual(
      result
    );
    const cached = {
      candidate: {
        source_run_id: uuid(12),
        generated_at: "2026-11-26T00:00:00Z",
        result
      }
    };
    const lookup = client(cached);
    await expect(
      lookup.api.generationCandidates(entry.id, input)
    ).resolves.toEqual(cached);
    for (const request of [generated, lookup]) {
      expect(
        new Headers(request.fetch.mock.calls[0]![1].headers).get(
          "x-tsz-next-relation-targets"
        )
      ).toBe("v1");
    }
    const malformed = client({
      ...result,
      proposals: {
        ...result.proposals,
        relations: [{ ...candidate, target: { entry_id: target.entry_id } }]
      }
    });
    await expect(malformed.api.generate(entry.id, input)).rejects.toThrow(
      "不符合接口契约"
    );
  });

  it("协商英语释义等级和方式，生成和候选回读都兼容旧正文", async () => {
    const input: NextAgentInput = {
      run_id: uuid(10),
      base_revision: 1,
      snapshot_id: "a".repeat(64),
      headword: "hello",
      target: "en-US",
      sections: ["definitions"],
      existing_pos: ["interjection"],
      examples: [],
      meanings: [{ pos: "interjection", gloss: "你好" }]
    };
    const text = { meaning: 0, english: "a greeting", explanation: "问候语" };
    const recommended = {
      ...text,
      english_level: "A2",
      english_style: "definition"
    };
    const old: NextAgentResult = {
      run_id: input.run_id,
      base_revision: input.base_revision,
      snapshot_id: input.snapshot_id,
      done: true,
      requires_human_review: true,
      steps: [{ section: "definitions", state: "completed", error: "" }],
      sources: [],
      proposals: {
        definitions: [text],
        forms: [],
        meanings: [],
        groups: [],
        grammar: [],
        equivalents: [],
        relations: [],
        examples: [],
        dialect: [],
        translations: []
      }
    };
    const result = {
      ...old,
      proposals: { ...old.proposals, definitions: [recommended] }
    };
    expect(await client(old).api.generate(entry.id, input)).toEqual(old);
    const generated = client(result);
    expect(await generated.api.generate(entry.id, input)).toEqual(result);
    const cached = {
      candidate: {
        source_run_id: uuid(12),
        generated_at: "2026-11-26T00:00:00Z",
        result
      }
    };
    const lookup = client(cached);
    expect(await lookup.api.generationCandidates(entry.id, input)).toEqual(
      cached
    );
    for (const { fetch } of [generated, lookup]) {
      expect(
        new Headers(fetch.mock.calls[0]![1].headers).get(
          "x-tsz-next-definition-suggestions"
        )
      ).toBe("v1");
    }
    const malformed = {
      ...result,
      proposals: {
        ...result.proposals,
        definitions: [{ ...recommended, english_level: "B3" }]
      }
    };
    await expect(
      client(malformed).api.generate(entry.id, input)
    ).rejects.toThrow("不符合接口契约");
  });

  it("读取草稿 schema 兼容范围，旧服务缺少端点时保持失败而不保存", async () => {
    const compatibility = {
      draft_schema_version: 1,
      supported_draft_schema_versions: [1]
    };
    const { api, fetch } = client(compatibility);
    await expect(api.draftSchema()).resolves.toEqual(compatibility);
    expect(fetch.mock.calls[0]![0]).toBe(
      "https://test.invalid/api/v1/admin/lexicon-next/draft-schema"
    );
  });

  it("协商创建幂等后 header 和严格请求体携带同一 UUID，回退旧服务时不降级重发", async () => {
    const { api, fetch } = client(entry);
    const capability = {
      schema_version: 1,
      language_rules_version: "lexicon-next-en-zh-1",
      languages: [],
      manual_drafts: true,
      generation: false,
      publishing: true
    };
    fetch.mockResolvedValueOnce(
      Response.json({ ...capability, create_idempotency: true })
    );
    await expect(api.capabilities()).resolves.toMatchObject({
      create_idempotency: true
    });
    expect(
      new Headers(fetch.mock.calls[0]![1].headers).get(
        "x-tsz-next-create-idempotency"
      )
    ).toBe("v1");

    const payload = {
      target_language: "en",
      medium_locale: "zh-Hans",
      kind: "word" as const,
      headword: "centre"
    };
    const keyed = { ...payload, idempotency_key: uuid(1) };
    fetch.mockResolvedValueOnce(Response.json({}, { status: 422 }));
    await expect(api.create(keyed)).rejects.toBeInstanceOf(HttpError);
    expect(fetch).toHaveBeenCalledTimes(2);
    await api.create(keyed);
    for (const [, init] of fetch.mock.calls.slice(1)) {
      expect(new Headers(init.headers).get("Idempotency-Key")).toBe(
        keyed.idempotency_key
      );
      expect(JSON.parse(init.body)).toEqual(keyed);
    }
    await api.create(payload);
    const legacy = fetch.mock.calls.at(-1)![1];
    expect(new Headers(legacy.headers).has("Idempotency-Key")).toBe(false);
    expect(JSON.parse(legacy.body)).toEqual(payload);
  });
  it("旧服务不发送配对命令，协商后同一保存请求携带原目标版本", async () => {
    const { api, fetch } = client(entry);
    const change = {
      meaning_id: uuid(7),
      usage: "en-GB" as const,
      no_equivalent: true,
      note: "",
      previous_target_revision: 8,
      target: null
    };
    const input = { draft, expected_revision: 2, dialect_changes: [change] };
    await expect(api.save(entry.id, input)).rejects.toThrow("未开放方言配对");
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          schema_version: 1,
          language_rules_version: "lexicon-next-en-zh-1",
          languages: [],
          manual_drafts: true,
          generation: false,
          publishing: true,
          dialect_pairs: true
        })
      )
    );
    await api.capabilities();
    await api.save(entry.id, input);
    const req = fetch.mock.calls[1]![1];
    expect(new Headers(req.headers).get("x-tsz-next-dialect-pairs")).toBe("v1");
    expect(JSON.parse(req.body)).toEqual(input);
  });
  it("拓展词协商后按 V1 wire 保存回读，旧服务不发送未知字段", async () => {
    const next: NextEntry = structuredClone(entry);
    next.draft.meanings[0]!.relations = [
      {
        id: uuid(90),
        relation: "derivative",
        pending_target_headword: "worker",
        pending_target_gloss: "工人",
        score: "86.5"
      }
    ];
    const { api, fetch } = client(next);
    await expect(
      api.save(entry.id, { expected_revision: 1, draft: next.draft })
    ).rejects.toThrow("拓展词能力尚未确认");
    expect(fetch).not.toHaveBeenCalled();
    fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          schema_version: 1,
          language_rules_version: "lexicon-next-en-zh-1",
          languages: [],
          manual_drafts: true,
          generation: false,
          publishing: false,
          relations: true
        }),
        { headers: { "content-type": "application/json" } }
      )
    );
    await api.capabilities();
    expect(
      new Headers(fetch.mock.calls[0]![1].headers).get("x-tsz-next-relations")
    ).toBe("v1");
    expect(
      await api.save(entry.id, { expected_revision: 1, draft: next.draft })
    ).toEqual(next);
    expect(
      JSON.parse(fetch.mock.calls[1]![1].body).draft.meanings[0].relations
    ).toEqual(next.draft.meanings[0]!.relations);
    expect(await api.get(entry.id)).toEqual(next);
    for (const relations of [
      null,
      [
        {
          ...next.draft.meanings[0]!.relations![0],
          target_headword: "readonly"
        }
      ]
    ]) {
      const invalid = structuredClone(next);
      Object.assign(invalid.draft.meanings[0]!, { relations });
      expect(() => decodeNextEntry(invalid)).toThrow("接口契约");
    }
  });
  it("按能力协商 V1 编辑器，完整保存新版草稿并拒绝畸形嵌套内容", async () => {
    const next = {
      ...entry,
      draft: {
        ...draft,
        form_editor: {
          forms_format: "shared_v1" as const,
          contents: [],
          pos: []
        }
      }
    };
    const { api, fetch } = client(next);
    expect(
      await api.save(entry.id, { expected_revision: 1, draft: next.draft })
    ).toEqual(next);
    expect(JSON.parse(fetch.mock.calls[0]![1].body).draft.form_editor).toEqual(
      next.draft.form_editor
    );
    expect(decodeNextEntry(next).draft.form_editor).toEqual(
      next.draft.form_editor
    );
    for (const form_editor of [
      null,
      { ...next.draft.form_editor, forms_format: "unknown" },
      { ...next.draft.form_editor, contents: [{ id: uuid(9) }] }
    ]) {
      expect(() =>
        decodeNextEntry({ ...next, draft: { ...next.draft, form_editor } })
      ).toThrow();
    }
    client({
      schema_version: 1,
      language_rules_version: "lexicon-next-en-zh-1",
      languages: [],
      manual_drafts: true,
      generation: false,
      publishing: false,
      form_editor: true
    });
    await api.capabilities();
    const request = vi.mocked(globalThis.fetch).mock.calls[0]![1];
    expect(new Headers(request?.headers).get("x-tsz-next-forms")).toBe("v1");
    expect(
      new Headers(request?.headers).get("x-tsz-next-medium-ownership")
    ).toBe("v1");
    expect(
      decodeNextEntry({ ...entry, medium_locale: "zh-Hant" }).medium_locale
    ).toBe("zh-Hant");
    expect(() => decodeNextEntry({ ...entry, medium_locale: null })).toThrow();
  });
  it("已有词条匹配使用新版分页端点和严格响应，不回退 V1", async () => {
    const page = {
      surface: "café",
      items: [],
      pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 },
      annotation_required: false
    };
    const { api, fetch } = client(page);
    const input: NextEntryMatchInput = {
      target_language: "en",
      surface: "café",
      page: 2,
      page_size: 20
    };
    expect(await api.matchEntries(input, "word")).toEqual(page);
    expect(fetch.mock.calls[0]![0]).toBe(
      "https://test.invalid/api/v1/admin/lexicon-next/entry-matches"
    );
    expect(fetch.mock.calls[0]![1].method).toBe("POST");
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual(input);
    expect(
      new Headers(fetch.mock.calls[0]![1].headers).get(
        "x-tsz-next-annotation-rule"
      )
    ).toBe("v1");
    expect(
      new Headers(fetch.mock.calls[0]![1].headers).get(
        "x-tsz-next-annotation-kind"
      )
    ).toBe("word");
    expect(
      validateRuntimeSchema("NextEntryMatchInput", {
        target_language: "en",
        surface: "café",
        page: null
      }).valid
    ).toBe(true);
    for (const invalid of [
      { ...input, page: 0 },
      { ...input, page_size: 101 }
    ]) {
      expect(validateRuntimeSchema("NextEntryMatchInput", invalid).valid).toBe(
        false
      );
    }
    const malformed = client({ ...page, items: [entry] });
    await expect(malformed.api.matchEntries(input, "word")).rejects.toThrow(
      "接口契约"
    );
    const missing = client({}, 404);
    await expect(
      missing.api.matchEntries(input, "word")
    ).rejects.toBeInstanceOf(HttpError);
    expect(missing.fetch).toHaveBeenCalledTimes(1);
  });
  it("detects through the independent read-only endpoint and rejects incomplete reference records", async () => {
    const reply = {
      surface: "Colour",
      kind: "word",
      matches: [
        {
          id: "1:noun",
          term: "colour",
          part_of_speech: "noun",
          glosses: ["a hue"],
          forms: [],
          phonetics: [],
          source_name: "Test",
          source_version: "v1"
        }
      ]
    };
    const { api, fetch } = client(reply);
    expect(
      await api.detect({ target_language: "en", surface: "Colour" })
    ).toEqual(reply);
    expect(fetch.mock.calls[0]![0]).toBe(
      "https://test.invalid/api/v1/admin/lexicon-next/detections"
    );
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({
      target_language: "en",
      surface: "Colour"
    });
    expect(
      new Headers(fetch.mock.calls[0]![1].headers).get(
        "x-tsz-next-dictionary-pos"
      )
    ).toBe("v1");
    const mappedReply = {
      ...reply,
      part_of_speech_mappings: [
        { source_code: "noun", part_of_speech: "noun", base_form_only: false }
      ]
    };
    await expect(
      client(mappedReply).api.detect({
        target_language: "en",
        surface: "Colour"
      })
    ).resolves.toEqual(mappedReply);
    expect(validateRuntimeSchema("NextDetection", mappedReply).valid).toBe(
      false
    );
    const invalid = client({
      ...reply,
      matches: [{ ...reply.matches[0], glosses: "a hue" }]
    });
    await expect(
      invalid.api.detect({ target_language: "en", surface: "Colour" })
    ).rejects.toThrow("接口契约");
  });
  it("preserves all locales and uses independent documented paths and save revision", async () => {
    const { api, fetch } = client(entry);
    expect(await api.save(entry.id, { expected_revision: 1, draft })).toEqual(
      entry
    );
    const [url, options] = fetch.mock.calls[0]!;
    expect(url).toBe(
      `https://test.invalid/api/v1/admin/lexicon-next/entries/${entry.id}`
    );
    expect(options.method).toBe("PUT");
    expect(JSON.parse(options.body)).toEqual({ expected_revision: 1, draft });
    expect(
      validateRuntimeSchema("SaveNextDraft", JSON.parse(options.body)).valid
    ).toBe(true);
    expect(await api.get(entry.id)).toEqual(entry);
    const paths = snapshot.paths as Record<string, string[]>;
    expect(paths["/admin/lexicon-next/entries/{id}"]).toContain("put");
    expect(paths["/admin/lexicon-next/entries/{id}"]).toContain("get");
    const created = client(entry);
    await created.api.create({
      target_language: "en",
      medium_locale: "zh-Hans",
      kind: "word",
      headword: "centre"
    });
    expect(created.fetch.mock.calls[0]![0]).toBe(
      "https://test.invalid/api/v1/admin/lexicon-next/entries"
    );
    expect(paths["/admin/lexicon-next/entries"]).toContain("post");
  });

  it.each([
    { field: "expected_revision" },
    { meta: { code: "speech_recommendation_changed" } },
    {}
  ])("preserves draft save conflict metadata %j", async (details) => {
    const problem = {
      type: "urn:tsz:problem:revision_conflict",
      title: "Revision conflict",
      status: 409,
      detail: "fixture detail",
      code: "revision_conflict",
      ...details
    };
    const { api } = client(problem, 409);
    await expect(
      api.save(entry.id, { expected_revision: 1, draft })
    ).rejects.toMatchObject({
      status: 409,
      code: "revision_conflict",
      problem,
      meta: "meta" in details ? details.meta : undefined
    });
  });

  it("keeps actual fallback locale and missing content explicit", async () => {
    const view = {
      entry_id: entry.id,
      revision: 2,
      target_locale: "en-US",
      medium_locale: "zh-Hant",
      forms: [{ id: uuid(2), locale: "en", text: "job" }],
      missing_forms: false,
      meanings: [
        {
          id: uuid(4),
          target_definitions: [],
          medium_definitions: [],
          equivalents: [],
          missing_target_definitions: true,
          missing_medium_definitions: true,
          missing_equivalents: true
        }
      ]
    };
    const { api, fetch } = client(view);
    expect(
      await api.view(entry.id, {
        target_locale: "en-US",
        medium_locale: "zh-Hant"
      })
    ).toEqual(view);
    expect(fetch.mock.calls[0]![0]).toBe(
      `https://test.invalid/api/v1/admin/lexicon-next/entries/${entry.id}/view?target_locale=en-US&medium_locale=zh-Hant`
    );
    const headers = new Headers(fetch.mock.calls[0]![1].headers);
    for (const { name } of snapshot.operationHeaders[
      "get /admin/lexicon-next/entries/{id}/view"
    ]) {
      expect(headers.get(name), name).toBe("v1");
    }
    expect(snapshot.paths["/admin/lexicon-next/entries/{id}/view"]).toContain(
      "get"
    );
    expect(() =>
      decodeNextEntryView({ ...view, meanings: [{ id: uuid(4) }] })
    ).toThrow();
  });

  it("rejects old/unknown wire data rather than dropping fields", () => {
    expect(() =>
      decodeNextEntry({ ...entry, draft: { ...draft, schema_version: 3 } })
    ).toThrow();
    expect(() =>
      decodeNextEntry({ ...entry, review_status: "confirmed" })
    ).toThrow();
    expect(() =>
      decodeNextEntry({
        ...entry,
        draft: { ...draft, forms: [{ ...draft.forms[0], extensions: {} }] }
      })
    ).toThrow();
    expect(() =>
      decodeNextEntry({
        ...entry,
        draft: {
          ...draft,
          meanings: [
            {
              ...draft.meanings[0],
              definitions: [
                { ...draft.meanings[0]!.definitions[0], style: "old-v3" }
              ]
            }
          ]
        }
      })
    ).toThrow();
  });

  it("returns old-backend and revision errors without retrying V3 or resaving", async () => {
    const old = client({ code: "not_found" }, 404);
    await expect(old.api.capabilities()).rejects.toBeInstanceOf(HttpError);
    expect(old.fetch).toHaveBeenCalledTimes(1);
    expect(old.fetch.mock.calls[0]![0]).toBe(
      "https://test.invalid/api/v1/admin/lexicon-next/capabilities"
    );
    const conflict = client(
      { code: "revision_conflict", detail: "reload" },
      409
    );
    await expect(
      conflict.api.save(entry.id, { expected_revision: 1, draft })
    ).rejects.toMatchObject({ status: 409, code: "revision_conflict" });
    expect(conflict.fetch).toHaveBeenCalledTimes(1);
  });
});

it("列表参数安全编码且摘要响应通过严格运行时契约，拒绝旧库列表形状", async () => {
  const summary = {
    id: entry.id,
    target_language: "en",
    kind: "word",
    headword: "centre",
    owner_id: entry.owner_id,
    revision: 2,
    updated_at: entry.updated_at,
    part_of_speech: ["noun"],
    gloss: "中心位置"
  };
  const response = {
    items: [summary],
    pagination: { page: 2, page_size: 20, total: 21, total_pages: 2 }
  };
  const { api, fetch } = client(response);
  expect(
    await api.list({
      headword: "centre & %",
      kind: "word",
      page: 2,
      page_size: 20
    })
  ).toEqual(response);
  const url = new URL(fetch.mock.calls[0]![0] as string);
  expect(url.pathname).toBe("/api/v1/admin/lexicon-next/entries");
  expect(url.searchParams.get("headword")).toBe("centre & %");
  expect(url.searchParams.get("page")).toBe("2");
  expect(validateRuntimeSchema("NextEntryList", response).valid).toBe(true);
  await expect(
    client({
      items: [{ ...summary, kind: "legacy" }],
      pagination: response.pagination
    }).api.list()
  ).rejects.toThrow();
  await expect(
    client({ items: [entry], pagination: response.pagination }).api.list()
  ).rejects.toThrow();
});

it("管理列表使用独立 wire 契约，保留查询参数且拒绝旧列表冒充", async () => {
  const row = {
    id: uuid(1),
    target_language: "en",
    kind: "word",
    headword: "centre",
    owner_id: uuid(8),
    revision: 2,
    lifecycle_revision: 3,
    status: "archived",
    created_at: entry.updated_at,
    updated_at: entry.updated_at,
    created_by_name: "Editor",
    updated_by_name: "Editor",
    annotation: null,
    annotation_revision: 1,
    annotation_visible: false,
    part_of_speech: ["noun"],
    gloss: "中心",
    forms: draft.forms
  };
  const response = {
    items: [row],
    pagination: { page: 2, page_size: 10, total: 11, total_pages: 2 }
  };
  const { api, fetch } = client(response);
  expect(
    await api.workspaceList({
      headword: "100% centre",
      gloss: "中心",
      status: "archived",
      page: 2,
      page_size: 10
    })
  ).toEqual(response);
  const url = new URL(fetch.mock.calls[0]![0] as string);
  expect(
    new Headers(fetch.mock.calls[0]![1]?.headers).get(
      "x-tsz-next-name-variants"
    )
  ).toBe("v1");
  expect(url.pathname).toBe("/api/v1/admin/lexicon-next/workspace/entries");
  expect(url.searchParams.get("headword")).toBe("100% centre");
  expect(url.searchParams.get("status")).toBe("archived");
  const withNames = {
    ...response,
    items: [
      {
        ...row,
        name_variants: [
          { text: "centre", dialects: ["uk"] },
          { text: "center", dialects: ["us"] }
        ]
      }
    ]
  };
  await expect(client(withNames).api.workspaceList()).resolves.toEqual(
    withNames
  );
  const malformed = client({
    ...response,
    items: [{ ...row, status: "invented" }]
  }).api;
  await expect(malformed.workspaceList()).rejects.toThrow("接口契约");
  const missing = client({
    ...response,
    items: [{ id: uuid(1), headword: "centre" }]
  }).api;
  await expect(missing.workspaceList()).rejects.toThrow("接口契约");
});
it("语言筛选作为真实 query 发送，列表、统计和创建人参数与 OpenAPI 一致", async () => {
  const query = {
    target_language: "en",
    medium_locale: "zh-Hant",
    gloss: "a & b",
    updated_by: uuid(9)
  };
  for (const endpoint of [
    "workspaceList",
    "stats",
    "creators",
    "updaters"
  ] as const) {
    const reply =
      endpoint === "workspaceList"
        ? {
            items: [],
            pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 }
          }
        : endpoint === "stats"
          ? { total: 0, today: 0, month: 0 }
          : [];
    const { api, fetch } = client(reply);
    await api[endpoint](query);
    const url = new URL(fetch.mock.calls[0]![0] as string);
    const names = snapshot.operationQueryParameters[
      `get ${url.pathname.replace("/api/v1", "")}` as keyof typeof snapshot.operationQueryParameters
    ].map((p) => p.name);
    for (const [key, value] of Object.entries(query)) {
      expect(url.searchParams.get(key)).toBe(value);
      expect(names).toContain(key);
    }
  }
});

it("生命周期请求保留重试标识与精确版本，不回退 V1；标注走独立 PATCH", async () => {
  const { api, fetch } = client({ entry_ids: [uuid(1)] });
  const input = {
    request_id: uuid(10),
    action: "archive" as const,
    items: [{ entry_id: uuid(1), base_revision: 2, base_lifecycle_revision: 1 }]
  };
  await api.command(input);
  await api.command(input);
  expect(fetch.mock.calls.map((call) => JSON.parse(call[1].body))).toEqual([
    input,
    input
  ]);
  expect(
    fetch.mock.calls.every((call) =>
      String(call[0]).endsWith("/lexicon-next/workspace/commands")
    )
  ).toBe(true);
  const annotation = client({
    entry_id: uuid(1),
    annotation: "2",
    annotation_revision: 2
  });
  await annotation.api.annotation(uuid(1), {
    annotation: "2",
    base_annotation_revision: 1
  });
  expect(annotation.fetch.mock.calls[0]![1].method).toBe("PATCH");
  const missing = client({ message: "not found" }, 404);
  await expect(missing.api.workspaceList()).rejects.toBeInstanceOf(HttpError);
  expect(missing.fetch).toHaveBeenCalledTimes(1);
});

it("协商语义区间并严格回读名称、身份与归属，兼容不含区间的旧草稿", async () => {
  const groups = [{ id: uuid(50), name_zh: "位置", name_en: "position" }];
  const next: NextEntry = {
    ...entry,
    draft: {
      ...draft,
      meaning_groups: groups,
      meanings: draft.meanings.map((meaning) => ({
        ...meaning,
        meaning_group_id: groups[0]!.id
      }))
    }
  };
  const { api, fetch } = client(next);
  expect(
    await api.save(entry.id, { expected_revision: 1, draft: next.draft })
  ).toEqual(next);
  expect(
    new Headers(fetch.mock.calls[0]![1].headers).get(
      "x-tsz-next-meaning-groups"
    )
  ).toBe("v1");
  expect(JSON.parse(fetch.mock.calls[0]![1].body).draft.meaning_groups).toEqual(
    groups
  );
  expect(await api.get(entry.id)).toEqual(next);
  expect(
    new Headers(fetch.mock.calls[1]![1].headers).get(
      "x-tsz-next-meaning-groups"
    )
  ).toBe("v1");
  expect(decodeNextEntry(entry)).toEqual(entry);
  for (const invalid of [
    { ...next, draft: { ...next.draft, meaning_groups: null } },
    {
      ...next,
      draft: { ...next.draft, meaning_groups: [{ ...groups[0], id: "bad-id" }] }
    },
    {
      ...next,
      draft: {
        ...next.draft,
        meaning_groups: [{ ...groups[0], voice_profile: {} }]
      }
    },
    {
      ...next,
      draft: {
        ...next.draft,
        meanings: [{ ...next.draft.meanings[0], meaning_group_id: null }]
      }
    }
  ])
    expect(() => decodeNextEntry(invalid)).toThrow();
  const view = {
    entry_id: entry.id,
    revision: 2,
    target_locale: "en-US",
    medium_locale: "zh-Hant",
    forms: [],
    missing_forms: true,
    meaning_groups: groups,
    meanings: [
      {
        id: draft.meanings[0]!.id,
        meaning_group_id: groups[0]!.id,
        target_definitions: [],
        medium_definitions: [],
        equivalents: [],
        missing_target_definitions: true,
        missing_medium_definitions: true,
        missing_equivalents: true
      }
    ]
  };
  const previewClient = client(view);
  expect(
    await previewClient.api.view(entry.id, {
      target_locale: "en-US",
      medium_locale: "zh-Hant"
    })
  ).toEqual(view);
  expect(
    new Headers(previewClient.fetch.mock.calls[0]![1].headers).get(
      "x-tsz-next-meaning-groups"
    )
  ).toBe("v1");
});

it("协商语义区间副标题后回读，旧服务缺少能力时保留草稿且不发送新字段", async () => {
  const draftWithSubtitle = {
    ...draft,
    meaning_groups: [
      {
        id: uuid(50),
        name_zh: "位置",
        name_en: "position",
        subtitle_en: "Spatial use"
      }
    ]
  };
  const next = { ...entry, draft: draftWithSubtitle };
  expect(decodeNextEntry(next)).toEqual(next);
  const invalid = structuredClone(next);
  Object.assign(invalid.draft.meaning_groups[0]!, { subtitle_zh: null });
  expect(() => decodeNextEntry(invalid)).toThrow();
  const { api, fetch } = client(next);
  expect(await api.get(entry.id)).toEqual(next);
  expect(
    new Headers(fetch.mock.calls[0]![1].headers).get(
      "x-tsz-next-meaning-group-subtitles"
    )
  ).toBe("v1");
  await expect(
    api.save(entry.id, { expected_revision: 1, draft: draftWithSubtitle })
  ).rejects.toThrow(/副标题/);
  expect(fetch).toHaveBeenCalledTimes(1);

  fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        schema_version: 1,
        language_rules_version: "lexicon-next-en-zh-1",
        languages: [],
        manual_drafts: true,
        generation: false,
        publishing: true,
        meaning_groups: true,
        meaning_group_subtitles: true
      }),
      { headers: { "content-type": "application/json" } }
    )
  );
  expect((await api.capabilities()).meaning_group_subtitles).toBe(true);
  expect(
    await api.save(entry.id, { expected_revision: 1, draft: draftWithSubtitle })
  ).toEqual(next);
  expect(JSON.parse(fetch.mock.calls[2]![1].body).draft.meaning_groups).toEqual(
    draftWithSubtitle.meaning_groups
  );
});

it("语法结构多选仅在能力确认后提交，旧服务仍可保存单标签", async () => {
  const capabilities = {
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: true,
    grammar_structures: true
  };
  const grammar = { id: uuid(501), part_of_speech: "noun", variants: [] };
  const request = {
    expected_revision: 2,
    draft: {
      ...draft,
      grammar_structures: [
        { ...grammar, sub_pos_codes: ["N-COUNT", "N-UNCOUNT"] }
      ]
    }
  };
  const legacy = {
    ...draft,
    grammar_structures: [{ ...grammar, sub_pos: "N-COUNT" }]
  };
  const { api, fetch } = client({ ...entry, draft: legacy });
  fetch.mockResolvedValueOnce(Response.json(capabilities));
  await api.capabilities();
  await expect(api.save(entry.id, request)).rejects.toThrow(/细分词性/);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(
    (await api.save(entry.id, { expected_revision: 2, draft: legacy })).draft
  ).toEqual(legacy);

  const saved = { ...entry, draft: request.draft };
  const selection = { target_locale: "en-GB", medium_locale: "zh-Hans" };
  const view = {
    entry_id: entry.id,
    revision: 2,
    ...selection,
    forms: [],
    missing_forms: true,
    grammar_structures: request.draft.grammar_structures,
    meanings: []
  };
  fetch
    .mockResolvedValueOnce(
      Response.json({ ...capabilities, grammar_multi_sub_pos: true })
    )
    .mockResolvedValueOnce(Response.json(saved))
    .mockResolvedValueOnce(Response.json(saved))
    .mockResolvedValueOnce(Response.json(view));
  await api.capabilities();
  await expect(api.save(entry.id, request)).resolves.toEqual(saved);
  expect(JSON.parse(fetch.mock.calls.at(-1)![1].body)).toEqual(request);
  await expect(api.get(entry.id)).resolves.toEqual(saved);
  await expect(api.view(entry.id, selection)).resolves.toEqual(view);
  for (const [, options] of fetch.mock.calls.slice(-4)) {
    expect(
      new Headers(options.headers).get("x-tsz-next-grammar-multi-sub-pos")
    ).toBe("v1");
  }
});

it("语法扩展读取保持闭合契约、存量可省略且拒绝 null", () => {
  const extended = structuredClone(entry);
  extended.draft.grammar_structures = [
    {
      id: uuid(501),
      part_of_speech: "noun",
      sub_pos: "N-COUNT",
      variants: [
        {
          id: uuid(502),
          locale: "en-GB",
          content: {
            version: 2,
            text: "a job",
            annotations: [{ type: "emphasis", start: 2, end: 5, level: "core" }]
          }
        }
      ]
    }
  ];
  extended.draft.meanings[0]!.sub_pos = "N-COUNT";
  extended.draft.meanings[0]!.definitions[0]!.grammar_structure_id = uuid(501);
  expect(decodeNextEntry(extended)).toEqual(extended);
  expect(decodeNextEntry(entry)).toEqual(entry);
  const { sub_pos: legacyCode, ...grammar } =
    extended.draft.grammar_structures[0]!;
  for (const sub_pos_codes of [null, legacyCode, [legacyCode, null]]) {
    expect(() =>
      decodeNextEntry({
        ...extended,
        draft: {
          ...extended.draft,
          grammar_structures: [{ ...grammar, sub_pos_codes }]
        }
      })
    ).toThrow(/接口契约/);
  }
  for (const field of ["grammar_structures", "unknown_grammar"]) {
    expect(() =>
      decodeNextEntry({
        ...extended,
        draft: { ...extended.draft, [field]: null }
      })
    ).toThrow();
  }
  expect(() =>
    decodeNextEntry({
      ...extended,
      draft: {
        ...extended.draft,
        meanings: [{ ...extended.draft.meanings[0], sub_pos: null }]
      }
    })
  ).toThrow();
});

it("语法配音协商和持久化字段遵循运行时契约", async () => {
  const extended = structuredClone(entry);
  const variant = {
    id: uuid(602),
    locale: "en-GB",
    content: { version: 2 as const, text: "a job", annotations: [] },
    voice_profile: {
      voices: [{ voice_id: "saved-voice", enabled: true, rate_percent: 25 }]
    },
    audio_assets: [
      {
        id: uuid(603),
        locale: "en-GB" as const,
        gender: "female" as const,
        content_type: "audio/mpeg",
        size_bytes: 3,
        original_name: "fixture.mp3",
        created_at: "2026-11-14T00:00:00Z"
      }
    ]
  };
  extended.draft.grammar_structures = [
    { id: uuid(601), part_of_speech: "noun", variants: [variant] }
  ];
  const request = client(extended);
  expect(
    await request.api.save(entry.id, {
      expected_revision: 1,
      draft: extended.draft
    })
  ).toEqual(extended);
  expect(
    new Headers(request.fetch.mock.calls[0]![1].headers).get(
      "x-tsz-next-grammar-audio"
    )
  ).toBe("v1");
  for (const patch of [
    { voice_profile: null },
    { audio_assets: null },
    { voice_profile: { voices: [], unknown: true } },
    { audio_assets: [{ ...variant.audio_assets[0], unknown: true }] }
  ]) {
    const invalid = structuredClone(extended);
    Object.assign(invalid.draft.grammar_structures![0]!.variants[0]!, patch);
    expect(() => decodeNextEntry(invalid)).toThrow();
  }
});

it("词义总体数据协商新契约，兼容旧响应且拒绝 null 与错误 wire 类型", async () => {
  const updated = structuredClone(entry);
  Object.assign(updated.draft.meanings[0]!, {
    level: "B2",
    frequency: "95.50",
    depends_on_context: false
  });
  const { api, fetch } = client(updated);
  expect(await api.get(updated.id)).toEqual(updated);
  const options = fetch.mock.calls[0]![1] as RequestInit;
  expect(new Headers(options.headers).get("x-tsz-next-meaning-metadata")).toBe(
    "v1"
  );
  expect(decodeNextEntry(entry)).toEqual(entry);
  for (const [field, value] of [
    ["level", null],
    ["frequency", 95.5],
    ["depends_on_context", "false"]
  ]) {
    const invalid = structuredClone(updated);
    Object.assign(invalid.draft.meanings[0]!, { [field as string]: value });
    expect(() => decodeNextEntry(invalid)).toThrow();
  }
});

it("通用和领域译词常见度均接受满分，拒绝零分、越界和多余小数", async () => {
  const next = structuredClone(entry);
  const domain_id = uuid(22);
  const scores = [{ score: "100.0" }, { domain_id, score: "100" }];
  next.draft.meanings[0]!.equivalents = [
    {
      id: uuid(20),
      locale: "zh-Hans",
      text: "中心",
      metadata: {
        register_ids: [],
        domain_ids: [domain_id],
        commonness: scores
      }
    }
  ];
  const save = { expected_revision: 1, draft: next.draft };
  expect(validateRuntimeSchema("SaveNextDraft", save).valid).toBe(true);
  scores[1]!.score = "100.0";
  const { api, fetch } = client(next);
  await expect(api.save(next.id, save)).resolves.toEqual(next);
  expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual(save);
  for (const invalid of ["0", "0.0", "100.1", "99.99", "100.00"]) {
    scores[1]!.score = invalid;
    expect(validateRuntimeSchema("SaveNextDraft", save).valid).toBe(false);
    expect(() => decodeNextEntry(next)).toThrow();
  }
});

it("译词元数据与只读目录使用新版契约，保存不物化继承分", async () => {
  const next = structuredClone(entry);
  next.draft.meanings[0]!.equivalents = [
    {
      id: uuid(20),
      locale: "zh-Hans",
      text: "中心",
      metadata: {
        register_ids: [uuid(21)],
        domain_ids: [],
        commonness: [{ score: "95.0", assessed_at: "2026-11-15T00:00:00Z" }]
      }
    }
  ];
  next.draft.meanings[0]!.no_equivalents = ["zh-Hant"];
  const { api, fetch } = client(next);
  expect(
    await api.save(next.id, { expected_revision: 1, draft: next.draft })
  ).toEqual(next);
  expect(
    new Headers(fetch.mock.calls[0]![1].headers).get("x-tsz-next-equivalents")
  ).toBe("v1");
  const payload = JSON.parse(fetch.mock.calls[0]![1].body);
  expect(
    payload.draft.meanings[0].equivalents[0].metadata.commonness
  ).toHaveLength(1);
  const { api: catalogApi, fetch: catalogFetch } = client({
    registers: [],
    domains: []
  });
  expect(await catalogApi.equivalentCatalog()).toEqual({
    tags: [],
    registers: [],
    domains: []
  });
  expect(catalogFetch.mock.calls[0]![0]).toBe(
    "https://test.invalid/api/v1/admin/lexicon-next/equivalent-catalog"
  );
  const invalid = structuredClone(next);
  (
    invalid.draft.meanings[0]!.equivalents[0] as unknown as Record<
      string,
      unknown
    >
  ).metadata = null;
  expect(() => decodeNextEntry(invalid)).toThrow();
});

it("逐条释义扩展保持独立等级、明确不绑定与英文正文，拒绝畸形 wire", () => {
  const extended = structuredClone(entry);
  extended.draft.meanings[0]!.level = "C2";
  Object.assign(extended.draft.meanings[0]!.definitions[0]!, {
    level: "A1",
    grammar_unbound: true,
    content: { version: 2, text: "the middle", annotations: [] },
    voice_profile: { voices: [] }
  });
  expect(decodeNextEntry(extended)).toEqual(extended);
  const invalidCases: [string, unknown][] = [
    ["level", "A0"],
    ["grammar_unbound", false],
    [
      "content",
      { version: 2, text: "the middle", annotations: [{ type: "unknown" }] }
    ],
    ...[
      "level",
      "grammar_unbound",
      "content",
      "voice_profile",
      "audio_assets"
    ].map((field): [string, unknown] => [field, null])
  ];
  for (const [field, value] of invalidCases) {
    const invalid = structuredClone(extended);
    Object.assign(invalid.draft.meanings[0]!.definitions[0]!, {
      [field]: value
    });
    expect(() => decodeNextEntry(invalid), String(field)).toThrow();
  }
});

it("协商释义能力后发送扩展；旧 API 或能力未确认时阻止扩展保存且不发送请求", async () => {
  const capabilities = {
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: false
  };
  const extended = structuredClone(entry);
  Object.assign(extended.draft.meanings[0]!.definitions[0]!, {
    level: "B2",
    grammar_unbound: true,
    content: { version: 2, text: "the middle", annotations: [] }
  });
  const old = client(capabilities);
  await old.api.capabilities();
  const request = { expected_revision: 2, draft: extended.draft };
  await expect(old.api.save(entry.id, request)).rejects.toThrow(
    "释义扩展能力尚未确认"
  );
  expect(old.fetch).toHaveBeenCalledTimes(1);
  old.fetch.mockImplementation(
    async () => new Response(JSON.stringify(entry), { status: 200 })
  );
  await old.api.save(entry.id, { expected_revision: 2, draft });
  expect(JSON.parse(old.fetch.mock.calls[1]![1]!.body as string).draft).toEqual(
    draft
  );

  const next = client({ ...capabilities, definition_details: true });
  await expect(next.api.save(entry.id, request)).rejects.toThrow(
    "释义扩展能力尚未确认"
  );
  expect(next.fetch).not.toHaveBeenCalled();
  await next.api.capabilities();
  expect(
    new Headers(next.fetch.mock.calls[0]![1]?.headers).get(
      "x-tsz-next-definitions"
    )
  ).toBe("v1");
  next.fetch.mockImplementation(
    async () => new Response(JSON.stringify(extended), { status: 200 })
  );
  await expect(next.api.save(entry.id, request)).resolves.toEqual(extended);
  expect(JSON.parse(next.fetch.mock.calls[1]![1]!.body as string)).toEqual(
    request
  );
});

it("统一例句草稿须先确认能力，并随词条一次提交、严格解析资源", async () => {
  const variant = {
    id: uuid(13),
    locale: "en-GB",
    level: "A1",
    content: { version: 2 as const, text: "A bank.", annotations: [] },
    translations: []
  };
  const sentence = {
    id: uuid(12),
    target_language: "en",
    owner_id: uuid(8),
    revision: 1,
    updated_at: "2026-11-15T00:00:00Z",
    reference_count: 1,
    draft: { schema_version: 1, variants: [variant] }
  };
  const input = {
    expected_revision: 2,
    draft,
    sentence_changes: [
      {
        id: sentence.id,
        expected_revision: 1,
        target_locale: "en-GB",
        medium_locale: "zh-Hans",
        variant
      }
    ]
  };
  const connected = client({
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: false
  });
  await expect(connected.api.save(entry.id, input)).rejects.toThrow(
    "能力尚未确认"
  );
  expect(connected.fetch).not.toHaveBeenCalled();
  await connected.api.capabilities();
  await expect(connected.api.save(entry.id, input)).rejects.toThrow(
    "能力尚未确认"
  );
  expect(connected.fetch).toHaveBeenCalledTimes(1);
  connected.fetch.mockImplementationOnce(
    async () =>
      new Response(
        JSON.stringify({
          schema_version: 1,
          language_rules_version: "lexicon-next-en-zh-1",
          languages: [],
          manual_drafts: true,
          generation: false,
          publishing: false,
          sentence_drafts: true
        }),
        { status: 200 }
      )
  );
  await connected.api.capabilities();
  expect(
    new Headers(connected.fetch.mock.calls[1]![1].headers).get(
      "x-tsz-next-sentence-drafts"
    )
  ).toBe("v1");
  const saved = { ...entry, sentence_resources: [sentence] };
  connected.fetch.mockImplementationOnce(
    async () => new Response(JSON.stringify(saved), { status: 200 })
  );
  await expect(connected.api.save(entry.id, input)).resolves.toEqual(saved);
  expect(JSON.parse(connected.fetch.mock.calls[2]![1].body)).toEqual(input);
  expect(() =>
    decodeNextEntry({
      ...saved,
      sentence_resources: [{ ...sentence, revision: "bad" }]
    })
  ).toThrow();
});

it("新版例句使用独立身份和当前语言写入范围，严格拒绝畸形响应", async () => {
  const variant = {
    id: uuid(13),
    locale: "en-GB",
    level: "A2",
    content: {
      version: 2 as const,
      text: "The centre is here.",
      annotations: []
    },
    translations: []
  };
  const sentence = {
    id: uuid(12),
    target_language: "en",
    owner_id: uuid(8),
    revision: 1,
    updated_at: "2026-11-15T00:00:00Z",
    reference_count: 0,
    draft: { schema_version: 1, variants: [variant] }
  };
  const scope = { target_locale: "en-GB", medium_locale: "zh-Hans", variant };
  const { api, fetch } = client(sentence);
  expect(
    await api.createSentence({
      id: sentence.id,
      target_language: "en",
      ...scope
    })
  ).toEqual(sentence);
  expect(fetch.mock.calls[0]![0]).toBe(
    "https://test.invalid/api/v1/admin/lexicon-next/sentences"
  );
  await api.saveSentence(sentence.id, { expected_revision: 1, ...scope });
  expect(fetch.mock.calls[1]![1].method).toBe("PUT");
  expect(JSON.parse(fetch.mock.calls[1]![1].body)).toEqual({
    expected_revision: 1,
    ...scope
  });
  const broken = client({
    ...sentence,
    draft: { schema_version: 1, variants: [{ ...variant, level: "Z9" }] }
  });
  await expect(broken.api.sentence(sentence.id)).rejects.toThrow();
  const refs = {
    ...entry,
    draft: {
      ...draft,
      meanings: draft.meanings.map((s) => ({
        ...s,
        sentence_ids: [sentence.id]
      }))
    }
  };
  const connected = client(refs);
  expect(
    await connected.api.save(entry.id, {
      expected_revision: 1,
      draft: refs.draft
    })
  ).toEqual(refs);
  expect(
    new Headers(connected.fetch.mock.calls[0]![1].headers).get(
      "x-tsz-next-sentences"
    )
  ).toBe("v1");
});

it("新版例句协商扩展字段，并拒绝超范围或非一位小数的自由度响应", async () => {
  const sentence = {
    id: uuid(12),
    target_language: "en",
    owner_id: uuid(8),
    revision: 1,
    updated_at: "2026-11-15T00:00:00Z",
    reference_count: 0,
    draft: {
      schema_version: 1,
      variants: [
        {
          id: uuid(13),
          locale: "en-GB",
          level: "A2",
          content: { version: 2, text: "A job.", annotations: [] },
          metadata: {
            register_ids: [],
            domain_ids: [],
            sources: [
              {
                id: uuid(15),
                source_type: "human_composed",
                title: "人工",
                url: "",
                locator: ""
              }
            ]
          },
          translations: [
            {
              id: uuid(14),
              locale: "zh-Hans",
              style: "balanced_fluency",
              content: { version: 2, text: "工作。", annotations: [] },
              metadata: { freedom: 33.4, sources: [] }
            }
          ]
        }
      ]
    }
  };
  const { api, fetch } = client(sentence);
  expect(await api.sentence(sentence.id)).toEqual(sentence);
  expect(
    new Headers(fetch.mock.calls[0]![1].headers).get(
      "x-tsz-next-sentence-details"
    )
  ).toBe("v1");
  for (const freedom of [null, 0, 33.3, 66.7, 100]) {
    const value = structuredClone(sentence);
    value.draft.variants[0]!.translations[0]!.metadata.freedom =
      freedom as number;
    expect(await client(value).api.sentence(sentence.id)).toEqual(value);
  }
  for (const freedom of [33.33, -0.1, 100.1]) {
    const value = structuredClone(sentence);
    value.draft.variants[0]!.translations[0]!.metadata.freedom = freedom;
    await expect(client(value).api.sentence(sentence.id)).rejects.toThrow();
  }
});

it("新版发布走独立契约，保留幂等身份和冻结内容；拒绝损坏的发布回包", async () => {
  const base = { base_revision: 2, base_lifecycle_revision: 1 };
  const preview = {
    entry_id: entry.id,
    revision: 2,
    lifecycle_revision: 1,
    preview_token: "a".repeat(64),
    can_publish: true,
    issues: [],
    warnings: []
  };
  const checked = client(preview);
  await expect(checked.api.publicationPreview(entry.id, base)).resolves.toEqual(
    preview
  );
  expect(new URL(checked.fetch.mock.calls[0]![0]).pathname).toBe(
    `/api/v1/admin/lexicon-next/entries/${entry.id}/publication-preview`
  );
  expect(JSON.parse(checked.fetch.mock.calls[0]![1].body as string)).toEqual(
    base
  );
  const publication = {
    id: uuid(100),
    entry_id: entry.id,
    revision: 2,
    lifecycle_revision: 2,
    published_by_admin_id: uuid(8),
    published_at: entry.updated_at,
    snapshot: { draft, sentence_resources: [], relation_targets: [] }
  };
  const published = client(publication);
  const input = {
    ...base,
    request_id: uuid(101),
    preview_token: preview.preview_token
  };
  await published.api.publish(entry.id, input);
  await published.api.publish(entry.id, input);
  expect(
    published.fetch.mock.calls.map((call) => JSON.parse(call[1].body as string))
  ).toEqual([input, input]);
  const current = {
    entry_id: entry.id,
    status: "published",
    lifecycle_revision: 2,
    has_unpublished_changes: false,
    current: publication
  };
  await expect(client(current).api.publication(entry.id)).resolves.toEqual(
    current
  );
  const textOnly = {
    ...publication,
    sentence_texts: {
      by_meaning: [{ meaning_id: uuid(7), example_indices: [0] }],
      examples: [
        [
          {
            locale: "en-GB",
            text: "Frozen sentence",
            translations: [{ locale: "zh-Hans", text: "冻结译文" }]
          }
        ]
      ]
    }
  };
  const restricted = client({ ...current, current: textOnly });
  await expect(restricted.api.publication(entry.id)).resolves.toEqual({
    ...current,
    current: textOnly
  });
  for (const wire of [restricted.fetch, published.fetch, checked.fetch]) {
    const headers = new Headers(wire.mock.calls[0]![1].headers);
    expect(headers.get("x-tsz-next-grammar")).toBe("v1");
    expect(headers.get("x-tsz-next-grammar-multi-sub-pos")).toBe("v1");
  }
  for (const wire of [restricted.fetch, published.fetch]) {
    expect(
      new Headers(wire.mock.calls[0]![1].headers).get(
        "x-tsz-next-published-sentence-texts"
      )
    ).toBe("v1");
  }
  for (const corrupt of [
    { ...publication, snapshot: {} },
    { ...publication, revision: "2" },
    { ...publication, extra: true }
  ]) {
    await expect(client(corrupt).api.publish(entry.id, input)).rejects.toThrow(
      /接口契约/
    );
  }
  expect(
    snapshot.paths[`/admin/lexicon-next/entries/{id}/publications`]
  ).toEqual(["post"]);
});

it("按能力协商短语成分用词，并接受后端保存回执", async () => {
  const capabilities = {
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: true,
    meaning_component_usages: true
  };
  const phrase: NextEntry = {
    ...entry,
    kind: "phrase",
    draft: structuredClone(draft)
  };
  phrase.draft.meanings[0]!.component_usages = [
    {
      target_source: "lexicon_next",
      usage: {
        id: uuid(11),
        literal: "centre",
        state: "resolved",
        target_word_id: uuid(12),
        target_pos_id: uuid(13),
        target_base_form_id: uuid(14),
        target_form_id: uuid(14),
        target_variant_id: uuid(15),
        target_meaning_id: uuid(16),
        target_dialect: "uk",
        target_form_type: "base",
        target_headword: "centre",
        target_gloss: "中心"
      }
    }
  ];
  const { api, fetch } = client(capabilities);
  const input = { expected_revision: 2, draft: phrase.draft };
  await expect(api.save(phrase.id, input)).rejects.toThrow(
    "成分用词能力尚未确认"
  );
  expect(fetch).not.toHaveBeenCalled();
  await api.capabilities();
  expect(
    new Headers(fetch.mock.calls[0]![1]?.headers).get(
      "x-tsz-next-component-usages"
    )
  ).toBe("v1");

  fetch.mockResolvedValueOnce(new Response(JSON.stringify(phrase)));
  await expect(api.save(phrase.id, input)).resolves.toEqual(phrase);
  expect(JSON.parse(fetch.mock.calls[1]![1]!.body as string)).toEqual(input);

  fetch.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        surface: "centre",
        items: [],
        pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 }
      })
    )
  );
  await api.matchEntries(
    { target_language: "en", medium_locale: "zh-Hans", surface: "centre" },
    undefined,
    true
  );
  const headers = new Headers(fetch.mock.calls[2]![1]?.headers);
  expect(headers.get("x-tsz-next-component-match")).toBe("v1");
  expect(headers.get("x-tsz-next-annotation-rule")).toBeNull();
});

it("协商专用词形后保存并解码词义绑定", async () => {
  const extended = structuredClone(entry);
  Object.assign(extended.draft.meanings[0]!, { form_group_ids: [uuid(30)] });
  const request = { expected_revision: 2, draft: extended.draft };
  const next = client({
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: true,
    dedicated_forms: true
  });
  await expect(next.api.save(entry.id, request)).rejects.toThrow(/专用词形/);
  expect(next.fetch).not.toHaveBeenCalled();
  await next.api.capabilities();
  expect(
    new Headers(next.fetch.mock.calls[0]![1]?.headers).get(
      "x-tsz-next-dedicated-forms"
    )
  ).toBe("v1");
  next.fetch.mockImplementation(
    async () => new Response(JSON.stringify(extended), { status: 200 })
  );
  await expect(next.api.save(entry.id, request)).resolves.toEqual(extended);
  expect(JSON.parse(next.fetch.mock.calls[1]![1]!.body as string)).toEqual(
    request
  );
});

it("释义关联单独协商，旧端拒绝覆盖，关联和显式清空按原样往返", async () => {
  const base = {
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: false,
    definition_details: true,
    sentence_associations: true
  };
  const { api, fetch } = client(base);
  const extended = structuredClone(entry);
  const row = extended.draft.meanings[0]!.definitions[0]!;
  const request = { expected_revision: entry.revision, draft: extended.draft };
  row.associations = [
    {
      id: uuid(52),
      source_dialect: "uk",
      source_segments: [{ start: 4, end: 10, surface: "middle" }],
      target: { state: "pending", kind: "word", headword: "middle" }
    }
  ];
  await api.capabilities();
  await expect(api.save(entry.id, request)).rejects.toThrow("释义关联");
  expect(fetch).toHaveBeenCalledTimes(1);
  fetch.mockResolvedValueOnce(
    Response.json({ ...base, definition_associations: true })
  );
  await api.capabilities();
  for (const associations of [row.associations, []]) {
    row.associations = associations;
    fetch.mockResolvedValueOnce(Response.json(extended));
    await expect(api.save(entry.id, request)).resolves.toEqual(extended);
    expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual(request);
  }
  fetch.mockResolvedValueOnce(Response.json(extended));
  await api.get(entry.id);
  for (const [, init] of fetch.mock.calls) {
    const headers = new Headers(init.headers);
    expect(headers.get("x-tsz-next-definitions")).toBe("v1");
    expect(headers.get("x-tsz-next-definition-associations")).toBe("v1");
  }
  for (const invalid of [null, [{}]]) {
    Object.assign(row, { associations: invalid });
    expect(() => decodeNextEntry(extended)).toThrow();
  }
});

it.each(["word", "phrase"] as const)(
  "释义按 %s 查找目标，不走新建词条检查或成分用词检索",
  async (associationKind) => {
    const { api, fetch } = client({
      surface: "dress up",
      items: [],
      pagination: { page: 1, page_size: 20, total: 0, total_pages: 0 }
    });
    await api.matchEntries(
      { target_language: "en", surface: "dress up" },
      undefined,
      { associationKind }
    );
    const headers = new Headers(fetch.mock.lastCall![1].headers);
    expect(headers.get("x-tsz-next-association-match")).toBe(associationKind);
    expect(headers.has("x-tsz-next-component-match")).toBe(false);
    expect(headers.has("x-tsz-next-annotation-rule")).toBe(false);
  }
);

it("未协商启蒙写入时仍能读取六级稿，拒绝提交新枚举", async () => {
  const { api, fetch } = client(entry);
  const current = structuredClone(draft);
  current.meanings[0]!.level = "Pre-A1";
  const base = {
    schema_version: 1,
    language_rules_version: "lexicon-next-en-zh-1",
    languages: [],
    manual_drafts: true,
    generation: false,
    publishing: true
  };
  fetch.mockResolvedValueOnce(Response.json(base));
  await api.capabilities();
  await expect(
    api.save(uuid(1), { expected_revision: 1, draft: current })
  ).rejects.toThrow(/Pre-A1/);
  expect(fetch).toHaveBeenCalledTimes(1);
  fetch.mockResolvedValueOnce(
    Response.json({ ...base, pre_a1_editing: true, pre_a1_publishing: false })
  );
  await api.capabilities();
  expect(
    new Headers(fetch.mock.calls[1]![1].headers).get("x-tsz-next-pre-a1")
  ).toBe("v1");
  fetch.mockResolvedValueOnce(Response.json({ ...entry, draft: current }));
  const saved = await api.save(uuid(1), {
    expected_revision: 1,
    draft: current
  });
  expect(
    new Headers(fetch.mock.calls.at(-1)![1].headers).get("x-tsz-next-pre-a1")
  ).toBe("v1");
  expect(saved.draft.meanings[0]!.level).toBe("Pre-A1");
});
