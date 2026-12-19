import type { DictationBatch } from "@tsz/types";
import { afterEach, expect, it, vi } from "vitest";
import { createAdminEndpoints } from "./admin";
import { ClientResponseError } from "./client-response-error";
import { createHttpClient, HttpError } from "./http";
import {
  approval,
  batchId,
  candidate,
  createInput,
  itemId,
  review
} from "./fixtures/dictation-batches";

const batch: DictationBatch = {
  id: batchId,
  state: "review",
  created_at: "2026-12-19T12:00:00Z",
  expires_at: "2026-12-20T12:00:00Z",
  manifest_hash: approval.manifest_hash,
  total: 1,
  entry_count: 1,
  sentence_count: 1,
  quoted_characters: 20,
  max_characters: 22,
  spent_characters: 20,
  generated: 1,
  accepted: 0,
  published: 0,
  imported: 0,
  error: null,
  items: [
    {
      id: itemId,
      candidate,
      voice: "en-GB-Test",
      characters: 20,
      asset_id: "00000000-0000-4000-8000-000000000008",
      sha256: "b".repeat(64),
      accepted: null,
      publication_id: null,
      error: null
    }
  ]
};

const baseUrl = "/api/v1/admin";
const path = baseUrl + "/dictation-batches";
const detail = path + "/" + batchId;
const api = createAdminEndpoints(
  createHttpClient({ baseUrl })
).dictationBatches;
afterEach(() => vi.unstubAllGlobals());

it("列表不加载明细，重新查询获取最新审核状态", async () => {
  const list = [{ ...batch, items: [] }];
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(list))
    .mockResolvedValueOnce(Response.json(batch));
  vi.stubGlobal("fetch", fetch);
  await expect(api.list()).resolves.toEqual(list);
  await expect(api.get(batchId)).resolves.toEqual(batch);
  expect(fetch.mock.calls).toEqual([
    [path, expect.objectContaining({ cache: "no-store" })],
    [detail, expect.objectContaining({ cache: "no-store" })]
  ]);
});

it("分别提交创建请求、批准的清单与预算、逐条审核结果，控制操作无请求体", async () => {
  const fetch = vi.fn(async (url: string, _init: RequestInit) =>
    Response.json(batch, { status: url === path ? 201 : 200 })
  );
  vi.stubGlobal("fetch", fetch);
  await expect(api.create(createInput)).resolves.toEqual(batch);
  await api.preflight(batchId);
  await api.approve(batchId, approval);
  await api.pause(batchId);
  await api.resume(batchId);
  await api.review(batchId, review);
  await api.revoke(batchId);
  expect(
    fetch.mock.calls.map(([url, { method, body }]) => [method, url, body])
  ).toEqual([
    ["POST", path, JSON.stringify(createInput)],
    ["POST", detail + "/preflight", undefined],
    ["POST", detail + "/approve", JSON.stringify(approval)],
    ["POST", detail + "/pause", undefined],
    ["POST", detail + "/resume", undefined],
    ["POST", detail + "/review", JSON.stringify(review)],
    ["POST", detail + "/revoke", undefined]
  ]);
});

it("不发送无效批次、候选、字符上限或审核引用", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(api.revoke("..")).rejects.toThrow();
  await expect(
    api.create({ ...createInput, items: [{ ...candidate, entry_id: "bad" }] })
  ).rejects.toThrow();
  for (const max_characters of [0, 2.5, 100_000_001]) {
    await expect(
      api.approve(batchId, { ...approval, max_characters })
    ).rejects.toThrow();
  }
  await expect(api.create({ ...createInput, items: [] })).rejects.toThrow();
  await expect(
    api.approve(batchId, { ...approval, manifest_hash: "A".repeat(64) })
  ).rejects.toThrow();
  await expect(
    api.review(batchId, {
      items: [{ item_id: itemId, sha256: "", accepted: true }]
    })
  ).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

it("拒绝错批、未知状态、缺少必需的可空字段及不完整的明细", async () => {
  for (const invalid of [
    { ...batch, id: itemId },
    { ...batch, state: "unknown" },
    { ...batch, expires_at: undefined },
    { ...batch, spent_characters: -1 },
    { ...batch, items: [] },
    { ...batch, items: [...batch.items, ...batch.items], total: 2 },
    { ...batch, items: [{ ...batch.items[0], accepted: undefined }] },
    {
      ...batch,
      items: [
        { ...batch.items[0], candidate: { ...candidate, accent: "unknown" } }
      ]
    }
  ]) {
    vi.stubGlobal("fetch", async () => Response.json(invalid));
    await expect(api.get(batchId)).rejects.toBeInstanceOf(ClientResponseError);
  }
  vi.stubGlobal("fetch", async () =>
    Response.json([{ ...batch, items: [], state: "unknown" }])
  );
  await expect(api.list()).rejects.toBeInstanceOf(ClientResponseError);
});

it.each([403, 404])(
  "保留列表权限或旧 API 错误 %i，不当成空列表",
  async (status) => {
    vi.stubGlobal("fetch", async () => Response.json({}, { status }));
    await expect(api.list()).rejects.toMatchObject({ status });
  }
);

it("授权冲突按原状态抛出，不重试或自动改用其他操作", async () => {
  const fetch = vi.fn(async () =>
    Response.json({ message: "批次已过期" }, { status: 409 })
  );
  vi.stubGlobal("fetch", fetch);
  await expect(api.approve(batchId, approval)).rejects.toMatchObject({
    status: 409
  } satisfies Partial<HttpError>);
  expect(fetch).toHaveBeenCalledTimes(1);
});
