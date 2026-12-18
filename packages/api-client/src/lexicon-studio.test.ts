import { afterEach, describe, expect, it, vi } from "vitest";
import { createAdminEndpoints } from "./admin";
import { ClientResponseError } from "./client-response-error";
import { validateRuntimeSchema } from "./runtime-schema";
import snapshot from "./openapi.snapshot.json";
import { createHttpClient, type HttpClientOptions } from "./http";
import type {
  NextStudioChatInput,
  NextStudioContext,
  NextStudioImage
} from "@tsz/types";

const baseUrl = "https://test.invalid/api/v1/admin";
const path = `${baseUrl}/lexicon-next/studio`;
const input: NextStudioChatInput = {
  request_id: "00000000-0000-4000-8000-000000000001",
  question: "生成规则",
  history: [
    { role: "user", content: "问" },
    { role: "assistant", content: "答" }
  ],
  instructions: "使用简体中文",
  references: [{ name: "用法", text: "参考文本" }],
  mode: "template"
};
const screenshot: NextStudioImage = {
  name: "例句.png",
  data_url:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
};
const headers = { "Content-Type": "application/x-ndjson; charset=utf-8" };
const delta = '{"type":"delta","text":"词条"}\n';
const done = '{"type":"done"}\n';
const encoder = new TextEncoder();

function client(options?: Partial<HttpClientOptions>) {
  return createAdminEndpoints(
    createHttpClient({ baseUrl, getToken: () => "admin", ...options })
  ).lexiconStudio;
}

function openStream(first: string) {
  const cancel = vi.fn();
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(first));
      },
      cancel
    }),
    { headers }
  );
  vi.stubGlobal("fetch", async () => response);
  return { cancel, response };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("智能词库工作台契约", () => {
  it("语雀读取使用独立的文档契约并保留鉴权和读取失败", () => {
    const problem = { $ref: "#/components/schemas/ProblemDetails" };
    expect(
      snapshot.operationSchemas["post /admin/lexicon-next/studio/yuque"]
    ).toMatchObject({
      request: { $ref: "#/components/schemas/NextStudioYuqueInput" },
      responses: {
        200: { $ref: "#/components/schemas/NextStudioYuqueDocument" },
        401: problem,
        403: problem,
        413: problem,
        422: problem,
        429: problem,
        503: problem
      }
    });
  });

  it("存档与聊天绑定正确的请求、成功响应及冲突错误", () => {
    const doc = { $ref: "#/components/schemas/NextStudioDocument" };
    const problem = { $ref: "#/components/schemas/ProblemDetails" };
    expect(
      snapshot.operationSchemas["get /admin/lexicon-next/studio"]
    ).toMatchObject({
      request: null,
      responses: { 200: doc, 403: problem }
    });
    expect(
      snapshot.operationSchemas["put /admin/lexicon-next/studio"]
    ).toMatchObject({
      request: doc,
      responses: { 200: doc, 409: problem, 413: problem }
    });
    expect(
      snapshot.operationSchemas["post /admin/lexicon-next/studio/chat"]
    ).toMatchObject({
      request: { $ref: "#/components/schemas/NextStudioChatInput" },
      responses: {
        200: { $ref: "#/components/schemas/NextStudioEvent" },
        403: problem,
        409: problem,
        429: problem
      }
    });
  });

  it("规则列表、续写前缀与分级开关可省略且不可为 null", () => {
    const accepts = (changes: Record<string, unknown>) =>
      validateRuntimeSchema("NextStudioChatInput", {
        ...input,
        mode: "preview",
        ...changes
      }).valid;
    expect(accepts({})).toBe(true);
    expect(
      accepts({ requirements: [], graded: false, context_report: false })
    ).toBe(true);
    expect(
      accepts({
        requirements: Array(4096).fill("规则"),
        context_report: true,
        continuation: "🙂".repeat(32_000),
        graded: true
      })
    ).toBe(true);
    for (const changes of [
      { requirements: null },
      { requirements: Array(4097).fill("规则") },
      { context_report: null },
      { context_report: 1 },
      { requirements: [""] },
      { requirements: ["字".repeat(4001)] },
      { continuation: null },
      { continuation: "" },
      { continuation: "字".repeat(32_001) },
      { graded: null },
      { graded: 1 }
    ])
      expect(accepts(changes)).toBe(false);
  });

  it("允许省略截图或最多 8 张，拒绝 null 和无效的图片引用", () => {
    const accepts = (images: unknown) =>
      validateRuntimeSchema("NextStudioChatInput", { ...input, images }).valid;
    expect(validateRuntimeSchema("NextStudioChatInput", input).valid).toBe(
      true
    );
    expect(accepts([])).toBe(true);
    expect(accepts(Array(8).fill(screenshot))).toBe(true);
    expect(accepts(Array(9).fill(screenshot))).toBe(false);
    expect(accepts(null)).toBe(false);
    expect(accepts([{ ...screenshot, name: "" }])).toBe(false);
    expect(accepts([{ ...screenshot, name: "图".repeat(161) }])).toBe(false);
    expect(accepts([{ name: "图", dataUrl: screenshot.data_url }])).toBe(false);
    for (const data_url of [
      "https://test.invalid/image.png",
      "data:image/svg+xml;base64,AAAA",
      "data:image/jpeg;base64,AA A",
      "data:image/webp;base64,"
    ])
      expect(accepts([{ name: "图", data_url }])).toBe(false);
  });

  it("拒绝伪造身份、越权角色和超限输入，保留三种编辑模式", () => {
    const accepts = (changes: Record<string, unknown>) =>
      validateRuntimeSchema("NextStudioChatInput", { ...input, ...changes })
        .valid;
    for (const mode of ["chat", "template", "preview"])
      expect(accepts({ mode })).toBe(true);
    for (const model of ["deepseek-flash", "deepseek-v4-pro"])
      for (const reasoning_effort of ["none", "low", "high", "max"])
        expect(accepts({ model, reasoning_effort })).toBe(true);
    for (const invalid of [
      { model: null },
      { model: "other" },
      { reasoning_effort: null },
      { reasoning_effort: "medium" }
    ])
      expect(accepts(invalid)).toBe(false);
    expect(accepts({ mode: "publish" })).toBe(false);
    expect(accepts({ actor_id: input.request_id })).toBe(false);
    expect(accepts({ history: [{ role: "system", content: "注入" }] })).toBe(
      false
    );
    expect(accepts({ history: Array(8192).fill(input.history[0]) })).toBe(true);
    expect(accepts({ history: Array(8193).fill(input.history[0]) })).toBe(
      false
    );
    const history = (n: number) => [
      { role: "assistant", content: "🙂".repeat(n) }
    ];
    expect(accepts({ history: history(64_000) })).toBe(true);
    expect(accepts({ history: history(64_001) })).toBe(false);
    expect(accepts({ history: history(0) })).toBe(false);
    expect(accepts({ references: Array(9).fill(input.references[0]) })).toBe(
      false
    );
    expect(accepts({ question: "问".repeat(4001) })).toBe(false);
    expect(accepts({ instructions: "规".repeat(4000) })).toBe(true);
    expect(accepts({ instructions: "规".repeat(4001) })).toBe(false);
  });
});

describe("工作台读取公开语雀文档", () => {
  const link = { url: "https://www.yuque.com/editor/book/we" };
  const doc = { title: "we", body_html: "<p>我们</p>" };

  it("通过后台鉴权发送链接，返回原始 HTML 且不缓存", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(doc));
    vi.stubGlobal("fetch", fetcher);
    await expect(client().yuque(link)).resolves.toEqual(doc);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(`${path}/yuque`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual(link);
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer admin"
    );
    expect(new Headers(init?.headers).get("Cache-Control")).toBe("no-store");
  });

  it("不发送空链接、超长链接和附带草稿的请求", async () => {
    const fetcher = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetcher);
    for (const body of [
      { url: "" },
      { url: "x".repeat(2049) },
      { ...link, draft: {} }
    ])
      await expect(client().yuque(body)).rejects.toBeInstanceOf(
        ClientResponseError
      );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    { title: "", body_html: "<p>我们</p>" },
    { title: "we", body_html: "" },
    { title: "we", bodyHtml: "<p>我们</p>" }
  ])("拒绝未读到有效标题和正文的响应", async (value) => {
    vi.stubGlobal("fetch", async () => Response.json(value));
    await expect(client().yuque(link)).rejects.toBeInstanceOf(
      ClientResponseError
    );
  });

  it("取消读取后丢弃迟到的正文", async () => {
    const controller = new AbortController();
    vi.stubGlobal("fetch", async () => {
      controller.abort();
      return Response.json(doc);
    });
    await expect(client().yuque(link, controller.signal)).rejects.toMatchObject(
      {
        name: "AbortError"
      }
    );
  });

  it("遇 401 不重放链接，保留 422 的具体原因", async () => {
    const error = {
      type: "about:blank",
      title: "Unprocessable Entity",
      status: 422,
      code: "invalid_request_body",
      meta: { code: "yuque_not_public" }
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json(error, { status: 422 }));
    vi.stubGlobal("fetch", fetcher);
    const api = client({ onRefresh: async () => "new-token" });
    await expect(api.yuque(link)).rejects.toMatchObject({ status: 401 });
    await expect(api.yuque(link)).rejects.toMatchObject({
      status: 422,
      meta: error.meta
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe("智能词库工作台存档", () => {
  it("不复用浏览器缓存，保存原文并核对服务器版本", async () => {
    const empty = { revision: 0, document: "" };
    const document = ' { "templates" : [] } ';
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(empty))
      .mockResolvedValueOnce(Response.json({ revision: 1, document }));
    vi.stubGlobal("fetch", fetcher);
    const api = client();
    await expect(api.get()).resolves.toEqual(empty);
    await expect(api.save({ revision: 0, document })).resolves.toEqual({
      revision: 1,
      document
    });
    expect(fetcher.mock.calls[0]?.[0]).toBe(path);
    expect(fetcher.mock.calls[0]?.[1]?.cache).toBe("no-store");
    expect(fetcher.mock.calls[1]?.[0]).toBe(path);
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe("PUT");
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
      revision: 0,
      document
    });
  });

  it("32 MiB 文档上限按 UTF-8 字节计算，超限时不发出写入", async () => {
    const document = JSON.stringify("汉".repeat(11_184_810));
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({ revision: 1, document })
    );
    vi.stubGlobal("fetch", fetcher);
    const api = client();
    const read = await api.get();
    expect(read.revision).toBe(1);
    expect(read.document.length).toBe(11_184_812);
    await expect(
      api.save({ revision: 1, document: document + " " })
    ).rejects.toBeInstanceOf(ClientResponseError);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("保留 409 冲突，拒绝将旧服务 404 当作空文档", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 409 }));
    vi.stubGlobal("fetch", fetcher);
    const api = client();
    await expect(api.get()).rejects.toMatchObject({ status: 404 });
    await expect(
      api.save({ revision: 1, document: "{}" })
    ).rejects.toMatchObject({ status: 409 });
  });

  it.each([
    { revision: -1, document: "{}" },
    { revision: 0, document: "{}" },
    { revision: 1, document: "" },
    { revision: 1, document: null },
    { revision: 1, document: "{}", actor_id: "other" },
    { revision: Number.MAX_SAFE_INTEGER + 1, document: "{}" }
  ])("拒绝无效版本或文档 $revision", async (value) => {
    vi.stubGlobal("fetch", async () => Response.json(value));
    await expect(client().get()).rejects.toBeInstanceOf(ClientResponseError);
  });

  it.each([
    { revision: 2, document: "{}" },
    { revision: 4, document: "{}" },
    { revision: 3, document: "[]" }
  ])("不把版本或原文不匹配的回执视作已保存", async (value) => {
    vi.stubGlobal("fetch", async () => Response.json(value));
    await expect(
      client().save({ revision: 2, document: "{}" })
    ).rejects.toBeInstanceOf(ClientResponseError);
  });
});

describe("工作台上下文报告", () => {
  const report: NextStudioContext = {
    type: "context",
    input_tokens: 1_200_000,
    sent_tokens: 1_040_384,
    compressed: true
  };
  const line = (v: unknown) => JSON.stringify(v) + "\n";
  const stream = (body: string) => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(body, { headers })
    );
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  };
  const request = { ...input, context_report: true };

  it("按需报告一次压缩前后用量，报告不混入正文", async () => {
    const fetcher = stream(line(report) + delta + done);
    const events: (NextStudioContext | string)[] = [];
    const answer = await client().chat(
      request,
      (text) => events.push(text),
      undefined,
      (context) => events.push(context)
    );
    expect(answer).toBe("词条");
    expect(events).toEqual([report, "词条"]);
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
      context_report: true
    });
  });

  it("接受未压缩报告和旧服务省略报告，也允许调用方不注册回调", async () => {
    const api = client();
    stream(
      line({
        type: "context",
        input_tokens: 100,
        sent_tokens: 100,
        compressed: false
      }) +
        delta +
        done
    );
    await expect(api.chat(request, vi.fn())).resolves.toBe("词条");
    stream(delta + done);
    const onContext = vi.fn();
    await expect(
      api.chat(request, vi.fn(), undefined, onContext)
    ).resolves.toBe("词条");
    expect(onContext).not.toHaveBeenCalled();
  });

  it.each([
    ["未请求", false, line(report) + delta + done],
    ["重复", true, line(report) + line(report) + delta + done],
    ["迟到", true, delta + line(report) + done],
    [
      "超出发送预算",
      true,
      line({ ...report, sent_tokens: 1_040_385 }) + delta + done
    ],
    ["超出原始数量", true, line({ ...report, input_tokens: 1 }) + delta + done],
    [
      "未压缩却减少",
      true,
      line({ ...report, compressed: false }) + delta + done
    ],
    ["小数", true, line({ ...report, sent_tokens: 0.5 }) + delta + done],
    ["负数", true, line({ ...report, sent_tokens: -1 }) + delta + done],
    [
      "非安全整数",
      true,
      line({ ...report, input_tokens: 2 ** 53 }) + delta + done
    ],
    ["多余字段", true, line({ ...report, history: "private" }) + delta + done]
  ] as const)("拒绝%s的上下文报告", async (_, context_report, body) => {
    stream(body);
    await expect(
      client().chat({ ...input, context_report }, vi.fn(), undefined, vi.fn())
    ).rejects.toBeInstanceOf(ClientResponseError);
  });

  it("处理报告时停止，丢弃同一数据块的后续文字", async () => {
    stream(line(report) + delta + done);
    const controller = new AbortController();
    const onDelta = vi.fn();
    const pending = client().chat(request, onDelta, controller.signal, () =>
      controller.abort()
    );
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(onDelta).not.toHaveBeenCalled();
  });
});

describe("智能词库工作台聊天", () => {
  it("保留规则顺序、续写缩进和分级预览的 JSON 原文", async () => {
    const graded: NextStudioChatInput = {
      ...input,
      mode: "preview",
      requirements: ["词性在前", "根据语境排序"],
      continuation: "  已有前缀\n  ",
      graded: true
    };
    const text = ' { "levels": [] }\n';
    const body = JSON.stringify({ type: "delta", text }) + "\n" + done;
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(body, { headers })
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(client().chat(graded, vi.fn())).resolves.toBe(text);
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual(
      graded
    );
  });

  it("模型与推理强度传给流式接口，Pro 带图在发出前拒绝", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(delta + done, { headers })
    );
    vi.stubGlobal("fetch", fetcher);
    const body = {
      ...input,
      model: "deepseek-v4-pro",
      reasoning_effort: "max"
    } as const;
    await expect(
      client().chat({ ...body, images: [screenshot] }, vi.fn())
    ).rejects.toBeInstanceOf(ClientResponseError);
    expect(fetcher).not.toHaveBeenCalled();
    await client().chat(body, vi.fn());
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual(body);
  });

  it("规则的总字数按 Unicode 字符计算，拒绝超限、空白和错误分级模式", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(delta + done, { headers })
    );
    vi.stubGlobal("fetch", fetcher);
    const api = client();
    const requirements = Array<string>(4096).fill("🙂".repeat(256));
    await expect(
      api.chat({ ...input, requirements, graded: false }, vi.fn())
    ).resolves.toBe("词条");
    for (const changes of [
      { requirements: ["词".repeat(257), ...requirements.slice(1)] },
      { requirements: Array<string>(4097).fill("规则") },
      { requirements: ["字".repeat(4001)] },
      { requirements: [" "] },
      { continuation: "  " },
      { continuation: "文".repeat(32_001) },
      { graded: true }
    ])
      await expect(
        api.chat({ ...input, ...changes }, vi.fn())
      ).rejects.toBeInstanceOf(ClientResponseError);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("文本传输总量按 JSON 的 UTF-8 字节计，图片内容不占 16 MiB 预算", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(delta + done, { headers })
    );
    vi.stubGlobal("fetch", fetcher);
    const api = client();
    const history = Array<NextStudioChatInput["history"][number]>(263).fill({
      role: "assistant",
      content: "a".repeat(63_800)
    });
    const request = { ...input, history, images: [screenshot] };
    const remaining =
      16 * 1024 * 1024 -
      encoder.encode(
        JSON.stringify({
          ...request,
          images: [{ ...screenshot, data_url: "" }]
        })
      ).length;
    const withPadding = (padding: string) => ({
      ...request,
      history: [
        {
          role: "assistant" as const,
          content: "a".repeat(63_800 + remaining) + padding
        },
        ...history.slice(1)
      ]
    });
    await expect(api.chat(withPadding(""), vi.fn())).resolves.toBe("词条");
    await expect(api.chat(withPadding("汉"), vi.fn())).rejects.toBeInstanceOf(
      ClientResponseError
    );
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("截图和文字资料分别原样发送，后续无图请求不携带上次图片", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(delta + done, { headers })
    );
    vi.stubGlobal("fetch", fetcher);
    const api = client();
    const illustrated: NextStudioChatInput = { ...input, images: [screenshot] };
    await api.chat(illustrated, vi.fn());
    const next = {
      ...input,
      request_id: "00000000-0000-4000-8000-000000000002"
    };
    await api.chat(next, vi.fn());
    expect(
      fetcher.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))
    ).toEqual([{ ...input, images: [screenshot] }, next]);
  });

  it("保留请求原文，在 UTF-8 字符间断包时仍逐段送达，完整结束后交付全文", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const response = new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          stream = controller;
        }
      }),
      { headers }
    );
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetcher);
    const chunks: string[] = [];
    const result = client().chat(input, (text) => {
      chunks.push(text);
    });
    const bytes = encoder.encode(delta);
    const split = bytes.indexOf(0xe8) + 1;
    stream.enqueue(bytes.slice(0, split));
    stream.enqueue(bytes.slice(split));
    await vi.waitFor(() => expect(chunks).toEqual(["词条"]));
    stream.enqueue(encoder.encode('{"type":"delta","text":"规则"}\r\n' + done));
    stream.close();
    await expect(result).resolves.toBe("词条规则");
    expect(chunks).toEqual(["词条", "规则"]);
    expect(fetcher.mock.calls[0]?.[0]).toBe(`${path}/chat`);
    const init = fetcher.mock.calls[0]?.[1];
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer admin"
    );
    expect(JSON.parse(String(init?.body))).toEqual(input);
    expect(response.body?.locked).toBe(false);
  });

  it.each([
    ["空回复", done],
    ["缺终态", delta],
    ["缺末尾换行", delta + done.trimEnd()],
    ["尾部截断", delta + '{"type":'],
    ["重复终态", delta + done + done],
    ["终态后内容", delta + done + delta],
    ["终态携带错误", delta + '{"type":"done","code":"failed"}\n'],
    ["未知事件", delta + '{"type":"ok"}\n' + done],
    ["非字符串", delta + '{"type":"delta","text":2}\n' + done],
    ["无效 JSON", delta + "not json\n" + done]
  ])("拒绝%s", async (_, body) => {
    vi.stubGlobal("fetch", async () => new Response(body, { headers }));
    await expect(client().chat(input, vi.fn())).rejects.toBeInstanceOf(
      ClientResponseError
    );
  });

  it.each(["chat", "preview", "template"] as const)(
    "%s 对所有增量累计限制 32000 个字符",
    async (mode) => {
      const text = "🙂".repeat(31_998);
      const exact = delta + JSON.stringify({ type: "delta", text }) + "\n";
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(exact + done, { headers }))
        .mockResolvedValueOnce(
          new Response(exact + '{"type":"delta","text":"字"}\n' + done, {
            headers
          })
        );
      vi.stubGlobal("fetch", fetcher);
      const api = client();
      await expect(api.chat({ ...input, mode }, vi.fn())).resolves.toBe(
        "词条" + text
      );
      await expect(
        api.chat({ ...input, mode }, vi.fn())
      ).rejects.toBeInstanceOf(ClientResponseError);
    }
  );

  it.each(["chat", "preview", "template"] as const)(
    "%s 续写前缀与本次增量分别允许 32000 字",
    async (mode) => {
      const continuation = "前".repeat(32_000);
      const text = "🙂".repeat(32_000);
      const body = JSON.stringify({ type: "delta", text }) + "\n" + done;
      vi.stubGlobal("fetch", async () => new Response(body, { headers }));
      await expect(
        client().chat({ ...input, mode, continuation }, vi.fn())
      ).resolves.toBe(text);
    }
  );

  it("拒绝错误媒体类型和无效 UTF-8", async () => {
    const invalid = encoder.encode(delta + done);
    invalid[invalid.indexOf(0xe8)] = 0xff;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(delta + done, {
          headers: { "Content-Type": "application/x-ndjson-fake" }
        })
      )
      .mockResolvedValueOnce(new Response(invalid, { headers }));
    vi.stubGlobal("fetch", fetcher);
    for (let i = 0; i < 2; i++)
      await expect(client().chat(input, vi.fn())).rejects.toBeInstanceOf(
        ClientResponseError
      );
  });

  it("即使正文很短，也拒绝超过流字节上限的响应", async () => {
    const body = " ".repeat(1024 * 1024) + delta + done;
    vi.stubGlobal("fetch", async () => new Response(body, { headers }));
    await expect(client().chat(input, vi.fn())).rejects.toBeInstanceOf(
      ClientResponseError
    );
  });

  it.each([
    "result_unknown",
    "output_limit",
    "answer_too_long",
    "generation_timeout",
    "context_limit",
    "model_incomplete"
  ])("终态错误保留 %s，部分回复不会被返回、重发或继续渲染", async (code) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          delta + JSON.stringify({ type: "error", code }) + "\n" + delta + done,
          { headers }
        )
      );
    vi.stubGlobal("fetch", fetcher);
    const chunks: string[] = [];
    await expect(
      client().chat(input, (text) => chunks.push(text))
    ).rejects.toMatchObject({ name: "LexiconStudioStreamError", code });
    expect(chunks).toEqual(["词条"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("保留流开始前 422 响应的上下文超限原因", async () => {
    const problem = {
      type: "about:blank",
      title: "Unprocessable Entity",
      status: 422,
      code: "invalid_request_body",
      meta: { code: "context_limit" }
    };
    vi.stubGlobal("fetch", async () => Response.json(problem, { status: 422 }));
    await expect(client().chat(input, vi.fn())).rejects.toMatchObject({
      status: 422,
      code: "invalid_request_body",
      meta: { code: "context_limit" }
    });
  });

  it("遇到 401 不自动重新提交模型请求", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", fetcher);
    await expect(
      client({ onRefresh: async () => "new-token" }).chat(input, vi.fn())
    ).rejects.toMatchObject({ status: 401 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("工作台独立允许接近 180 秒的等待时间", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      () =>
        new Promise<Response>((resolve) =>
          setTimeout(
            () => resolve(new Response(delta + done, { headers })),
            179_999
          )
        )
    );
    const result = expect(client().chat(input, vi.fn())).resolves.toBe("词条");
    await Promise.all([result, vi.advanceTimersByTimeAsync(179_999)]);
  });

  it("聊天中途超时也会释放仍在等待的流", async () => {
    vi.useFakeTimers();
    const { cancel, response } = openStream(delta);
    const result = expect(client().chat(input, vi.fn())).rejects.toMatchObject({
      name: "RequestTimeoutError"
    });
    await Promise.all([result, vi.advanceTimersByTimeAsync(180_000)]);
    expect(response.body?.locked).toBe(false);
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("等待下一个数据块时停止，释放流并丢弃部分回复", async () => {
    const { cancel, response } = openStream(delta);
    const controller = new AbortController();
    const chunks: string[] = [];
    const result = client().chat(
      input,
      (text) => chunks.push(text),
      controller.signal
    );
    await vi.waitFor(() => expect(chunks).toEqual(["词条"]));
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    await vi.waitFor(() => expect(response.body?.locked).toBe(false));
    expect(cancel).toHaveBeenCalledOnce();
  });

  it.each(["停止", "切换账号"])(
    "%s 后丢弃同一个分片内的剩余数据并取消流",
    async (reason) => {
      const { cancel, response } = openStream(delta + delta + done);
      let generation = 1;
      const controller = new AbortController();
      const chunks: string[] = [];
      const pending = client({ getSessionGeneration: () => generation }).chat(
        input,
        (text) => {
          chunks.push(text);
          if (reason === "停止") controller.abort();
          else generation++;
        },
        controller.signal
      );
      await expect(pending).rejects.toMatchObject(
        reason === "停止"
          ? { name: "AbortError" }
          : { message: "session changed" }
      );
      expect(chunks).toEqual(["词条"]);
      await vi.waitFor(() => expect(response.body?.locked).toBe(false));
      expect(cancel).toHaveBeenCalledOnce();
    }
  );
});
