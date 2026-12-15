import { expect, it, vi } from "vitest";
import { createAdminEndpoints } from "./admin";
import type { HttpClient } from "./http";
import snapshot from "./openapi.snapshot.json";

const deepseek = {
  source: "direct",
  provider_id: "deepseek",
  model_id: "deepseek-flash"
} as const;
const chatgpt = {
  source: "chatgpt",
  provider_id: "personal",
  model_id: "gpt-5"
} as const;

it("从通用出题模型接口读取和切换 DeepSeek、ChatGPT，保留取消信号", async () => {
  const get = vi.fn().mockResolvedValue(deepseek);
  const put = vi.fn().mockResolvedValue(chatgpt);
  const api = createAdminEndpoints({ get, put } as unknown as HttpClient);
  const signal = new AbortController().signal;
  expect(await api.aiModels.currentModel({ signal })).toEqual(deepseek);
  expect(await api.aiModels.selectModel(chatgpt)).toEqual(chatgpt);
  expect(get).toHaveBeenCalledExactlyOnceWith("/ai-models/model", { signal });
  expect(put).toHaveBeenCalledExactlyOnceWith("/ai-models/model", chatgpt);
  expect(snapshot.paths["/admin/ai-models/model"]).toEqual(["get", "put"]);
});

it("读取探针报告不重复发起探测，拒绝未知来源和多余凭据", async () => {
  const report = {
    batch_id: "00000000-0000-0000-0000-000000000001",
    state: "running",
    started_at: "2026-10-28T16:00:00Z",
    finished_at: null,
    models: [
      {
        ...deepseek,
        name: "DeepSeek",
        enabled: true,
        status: "available",
        checked_at: "2026-10-28T16:00:01Z",
        duration_ms: 1,
        http_status: 200,
        error: null,
        cost: null
      },
      {
        ...chatgpt,
        name: "ChatGPT",
        enabled: false,
        status: "unavailable",
        error: "not_configured"
      }
    ]
  };
  const get = vi.fn().mockResolvedValue(report);
  const post = vi.fn().mockResolvedValue(report);
  const { aiModels } = createAdminEndpoints({
    get,
    post
  } as unknown as HttpClient);
  const signal = new AbortController().signal;
  expect(await aiModels.probeReport({ signal })).toEqual(report);
  expect(await aiModels.probeAll()).toEqual(report);
  expect(get).toHaveBeenCalledExactlyOnceWith("/ai-models/probes", { signal });
  expect(post).toHaveBeenCalledExactlyOnceWith("/ai-models/probes");
  for (const invalid of [{ source: "opencode" }, { api_key: "private" }]) {
    get.mockResolvedValueOnce({
      ...report,
      models: [{ ...report.models[0], ...invalid }]
    });
    await expect(aiModels.probeReport()).rejects.toThrow();
    get.mockResolvedValueOnce({ ...deepseek, ...invalid });
    await expect(aiModels.currentModel()).rejects.toThrow();
  }
  expect(snapshot.paths["/admin/ai-models/probes"]).toEqual(["get", "post"]);
});
