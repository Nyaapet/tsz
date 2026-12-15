import { afterEach, expect, it, vi } from "vitest";
import * as shared from "./index";
import snapshot from "./openapi.snapshot.json";

const baseUrl = "https://test.invalid/api/v1/admin";
const prefix = baseUrl + "/lexicon-next/studio/";
const request_id = "aaaaaaaa-0000-4000-8000-000000000001";
const id = "旧/会话?#";
const document = JSON.stringify({
  id,
  title: "旧标题",
  section: "all",
  rules: "",
  name: "",
  references: [],
  turns: [
    { mode: "chat", question: "问", answer: "答", sources: [], status: "done" }
  ]
});
const entry = {
  id,
  pinned: false,
  archived: true,
  turn_count: 1,
  revision: 3,
  title: "旧标题",
  match_index: 0,
  match_text: "匹配"
};
const query = { page: 1, page_size: 30, q: "问 & 答" };
const page = { page: 1, page_size: 30, total: 1, items: [entry], revision: 5 };
const changes = {
  upserts: [{ revision: 3, document }],
  deletes: [{ id: "other", revision: 2 }]
};
const result = {
  revision: 7,
  catalog_revision: 2,
  threads: [{ id, revision: 7 }]
};
const chat = {
  request_id,
  question: "问题",
  instructions: "",
  history: [],
  references: [],
  mode: "chat" as const
};
const estimate = {
  input_tokens: 200,
  sent_tokens: 200,
  compressed: false,
  window_tokens: 1_048_576,
  output_tokens: 8192,
  history_messages: 0,
  recent_messages: 0,
  excerpt_messages: 0,
  fixed_tokens: 200,
  image_tokens: 0
};
const receipt = {
  request_id,
  call_id: null,
  input_tokens: null,
  output_tokens: 0,
  cache_hit_tokens: 0,
  cache_miss_tokens: null,
  duration_ms: null
};
const client = () =>
  shared.createStudioScaleEndpoints(
    shared.createHttpClient({
      baseUrl,
      getToken: () => "admin",
      onRefresh: async () => "new-token"
    })
  );

afterEach(() => vi.unstubAllGlobals());

it("六个接口按选定后端契约绑定请求和成功响应", () => {
  for (const [method, path, input, output] of [
    ["get", "threads", null, "NextStudioThreadPage"],
    ["get", "threads/{id}", null, "NextStudioDocument"],
    ["get", "catalog", null, "NextStudioDocument"],
    ["post", "changes", "NextStudioChanges", "NextStudioChangeResult"],
    ["post", "estimate", "NextStudioChatInput", "NextStudioEstimate"],
    ["post", "receipt", "NextStudioReceiptInput", "NextStudioReceipt"]
  ]) {
    expect(snapshot.operationSchemas).toHaveProperty(
      [method + " /admin/lexicon-next/studio/" + path],
      expect.objectContaining({
        request: input ? { $ref: "#/components/schemas/" + input } : null,
        responses: expect.objectContaining({
          200: { $ref: "#/components/schemas/" + output }
        })
      })
    );
  }
});

it("分页、详情与目录私有读的身份、查询参数与空目录", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(page))
    .mockResolvedValueOnce(Response.json({ revision: 3, document }))
    .mockResolvedValueOnce(Response.json({ revision: 0, document: "" }));
  vi.stubGlobal("fetch", fetcher);
  const api = client();
  await expect(api.threads(query)).resolves.toEqual(page);
  await expect(api.thread(id)).resolves.toEqual({ revision: 3, document });
  await expect(api.catalog()).resolves.toEqual({ revision: 0, document: "" });
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
    prefix + "threads?page=1&page_size=30&q=%E9%97%AE+%26+%E7%AD%94",
    prefix + "threads/%E6%97%A7%2F%E4%BC%9A%E8%AF%9D%3F%23",
    prefix + "catalog"
  ]);
  for (const [, init] of fetcher.mock.calls) {
    expect(init?.cache).toBe("no-store");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer admin"
    );
  }
});

it.each([
  [".", "~."],
  ["..", "~.."],
  ["~", "~~"],
  ["~.", "~~."],
  ["~..", "~~.."],
  ["~~名/称", "~~~%E5%90%8D%2F%E7%A7%B0"],
  ["~名字", "~~%E5%90%8D%E5%AD%97"],
  ["a.b", "a.b"]
])("历史编号 %s 保存原值并经唯一的详情路径读取", async (id, segment) => {
  const thread = JSON.stringify({ ...JSON.parse(document), id });
  const upserts = [{ revision: 0, document: thread }];
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        revision: 1,
        threads: [{ id, revision: 1 }],
        catalog_revision: 0
      })
    )
    .mockResolvedValueOnce(Response.json({ revision: 1, document: thread }));
  vi.stubGlobal("fetch", fetcher);
  const api = client();
  await api.changes({ upserts, deletes: [] });
  const doc = await api.thread(id);
  expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({
    upserts,
    deletes: []
  });
  expect(new URL(String(fetcher.mock.calls[1]?.[0])).href).toBe(
    prefix + "threads/" + segment
  );
  expect(JSON.parse(doc.document).id).toBe(id);
});

it("增量回执允许全局版本跳号，预估沿用聊天输入，账本保留零和未知", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(result))
    .mockResolvedValueOnce(Response.json(estimate))
    .mockResolvedValueOnce(Response.json(receipt));
  vi.stubGlobal("fetch", fetcher);
  const api = client();
  await expect(api.changes(changes)).resolves.toEqual(result);
  await expect(api.estimate(chat)).resolves.toEqual(estimate);
  await expect(api.receipt({ request_id })).resolves.toEqual(receipt);
  expect(
    fetcher.mock.calls.every(
      ([, init]) =>
        new Headers(init?.headers).get("Cache-Control") === "no-store"
    )
  ).toBe(true);
  expect(
    fetcher.mock.calls.map(([url, init]) => [
      url,
      init?.method,
      JSON.parse(String(init?.body))
    ])
  ).toEqual([
    [prefix + "changes", "POST", changes],
    [prefix + "estimate", "POST", chat],
    [prefix + "receipt", "POST", { request_id }]
  ]);
});

it("拒绝不同页、错误会话、带会话的目录、错配的保存结果和付费回执", async () => {
  const api = client();
  const cases = [
    [() => api.threads(query), { ...page, page: 2 }],
    [() => api.threads(query), { ...page, items: [] }],
    [
      () => api.threads(query),
      { ...page, items: [{ ...entry, match_index: 1 }] }
    ],
    [() => api.thread(id), { revision: 2, document: '{"id":"other"}' }],
    [
      () => api.catalog(),
      {
        revision: 2,
        document: '{"format":2,"templates":[],"library":[],"threads":[]}'
      }
    ],
    [() => api.changes(changes), { ...result, threads: [] }],
    [
      () => api.changes(changes),
      { ...result, threads: [{ id: "other", revision: 7 }] }
    ],
    [() => api.estimate(chat), { ...estimate, sent_tokens: 201 }],
    [() => api.estimate(chat), { ...estimate, recent_messages: 1 }],
    [
      () => api.receipt({ request_id }),
      { ...receipt, request_id: "00000000-0000-0000-0000-000000000000" }
    ],
    [() => api.receipt({ request_id }), { ...receipt, call_id: undefined }],
    [() => api.receipt({ request_id }), { ...receipt, duration_ms: -1 }],
    [() => api.receipt({ request_id }), { ...receipt, input_tokens: 2 ** 53 }],
    [() => api.receipt({ request_id }), { ...receipt, answer: "泄漏的正文" }]
  ] as const;
  for (const [send, response] of cases) {
    vi.stubGlobal("fetch", async () => Response.json(response));
    await expect(send()).rejects.toBeInstanceOf(shared.ClientResponseError);
  }
});

it("输入越界、同资源重复变更与无效字符在发送前拒绝", async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  const api = client();
  for (const send of [
    () => api.threads({ ...query, page: 0 }),
    () => api.threads({ ...query, page_size: 101 }),
    () => api.thread("a\0b"),
    () => api.threads({ ...query, q: "a\0b" }),
    () => api.changes({ ...changes, deletes: [{ id, revision: 3 }] }),
    () => api.changes({ upserts: [], deletes: [] }),
    () =>
      api.changes({
        upserts: [{ revision: 0, document: "错".repeat(11_184_811) }],
        deletes: []
      }),
    () => api.estimate({ ...chat, graded: true }),
    () => api.receipt({ request_id: "invalid" })
  ])
    await expect(send()).rejects.toBeInstanceOf(shared.ClientResponseError);
  expect(fetcher).not.toHaveBeenCalled();
});

it("私有 POST 遇 401 不重发，保留旧服务 404、409 冲突和 422 原因", async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  const api = client();
  for (const run of [
    () => api.changes(changes),
    () => api.estimate(chat),
    () => api.receipt({ request_id })
  ]) {
    fetcher.mockImplementation(async () => new Response(null, { status: 401 }));
    await expect(run()).rejects.toMatchObject({ status: 401 });
  }
  expect(fetcher).toHaveBeenCalledTimes(3);
  fetcher
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(
      Response.json(
        {
          type: "about:blank",
          title: "Unprocessable Entity",
          status: 422,
          code: "invalid_request_body",
          meta: { code: "context_limit" }
        },
        { status: 422 }
      )
    );
  await expect(api.catalog()).rejects.toMatchObject({ status: 404 });
  await expect(api.changes(changes)).rejects.toMatchObject({ status: 409 });
  await expect(api.estimate(chat)).rejects.toMatchObject({
    status: 422,
    meta: { code: "context_limit" }
  });
});

it("分页请求在用户切换账号后丢弃旧响应，传入的中止信号可取消预估", async () => {
  let respond!: (response: Response) => void;
  const server = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        respond = resolve;
      })
  );
  let generation = 1;
  const api = shared.createStudioScaleEndpoints(
    shared.createHttpClient({
      baseUrl,
      getToken: () => "admin",
      getSessionGeneration: () => generation
    })
  );
  vi.stubGlobal("fetch", server);
  const pending = api.threads(query);
  await vi.waitFor(() => expect(server).toHaveBeenCalledOnce());
  generation++;
  respond(Response.json(page));
  await expect(pending).rejects.toThrow("session changed");

  const cancel = new AbortController();
  const estimateServer = vi.fn((_: unknown, init: RequestInit) => {
    return new Promise<Response>((_, reject) =>
      init.signal!.addEventListener(
        "abort",
        () => reject(init.signal!.reason),
        { once: true }
      )
    );
  });
  vi.stubGlobal("fetch", estimateServer);
  const estimateRequest = api.estimate(chat, cancel.signal);
  await vi.waitFor(() => expect(estimateServer).toHaveBeenCalledOnce());
  cancel.abort();
  await expect(estimateRequest).rejects.toMatchObject({ name: "AbortError" });
});
