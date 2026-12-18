import type {
  NextStudioChatInput,
  NextStudioDocument,
  NextStudioContext,
  NextStudioEvent,
  NextStudioYuqueDocument,
  NextStudioYuqueInput
} from "@tsz/types";
import { ClientResponseError } from "./client-response-error";
import type { HttpClient } from "./http";
import { validateRuntimeSchema } from "./runtime-schema";

const answerCharLimit = 32_000;
const documentByteLimit = 32 * 1024 * 1024;
const textByteLimit = 16 * 1024 * 1024;
const encoder = new TextEncoder();
const eventFields: Record<NextStudioEvent["type"], number> = {
  delta: 2,
  context: 4,
  done: 1,
  error: 2
};

export class LexiconStudioStreamError extends Error {
  constructor(readonly code: string) {
    super("工作台回答中断，请重新生成");
    this.name = "LexiconStudioStreamError";
  }
}

export function validateStudioChatOptions(input: NextStudioChatInput) {
  const {
    requirements = [],
    history = [],
    continuation,
    graded = false,
    context_report = false,
    mode
  } = input;
  if (
    input.model !== undefined &&
    !["deepseek-flash", "deepseek-v4-pro"].includes(input.model)
  )
    throw new ClientResponseError("工作台模型无效");
  if (
    input.reasoning_effort !== undefined &&
    !["none", "low", "high", "max"].includes(input.reasoning_effort)
  )
    throw new ClientResponseError("推理强度无效");
  if (input.model === "deepseek-v4-pro" && input.images?.length)
    throw new ClientResponseError("带图请使用 DeepSeek Flash 或移除图片");
  if (typeof context_report !== "boolean")
    throw new ClientResponseError("上下文报告开关无效");
  if (typeof graded !== "boolean" || (graded && mode !== "preview"))
    throw new ClientResponseError("只有试生成支持分级预览");
  if (
    continuation !== undefined &&
    (typeof continuation !== "string" || !continuation.trim())
  )
    throw new ClientResponseError("续写前缀不能为空");
  if (continuation && [...continuation].length > answerCharLimit)
    throw new ClientResponseError("续写前缀最多 32000 字");
  if (!Array.isArray(requirements) || requirements.length > 4096)
    throw new ClientResponseError("最多可提供 4096 条要求");
  let total = 0;
  for (const item of requirements) {
    if (typeof item !== "string" || !item.trim())
      throw new ClientResponseError("每条要求都需要填写内容");
    const count = [...item].length;
    total += count;
    if (count > 4_000 || total > 1_048_576)
      throw new ClientResponseError(
        "每条要求最多 4000 字，合计最多 1048576 字"
      );
  }
  if (!Array.isArray(history) || history.length > 8192)
    throw new ClientResponseError("最多可提供 8192 条对话记录");

  // 仅扣除图片 Data URL。逐条计算 JSON 内的历史消息，避免为超限内容构造整份请求。
  const withoutHistory = JSON.stringify({
    ...input,
    history: [],
    images: input.images?.map((image) => ({ ...image, data_url: "" }))
  });
  let bytes = encoder.encode(withoutHistory).byteLength;
  for (const [index, message] of history.entries()) {
    const text = message?.content;
    if (
      typeof text !== "string" ||
      !text.trim() ||
      (text.length > 64_000 && [...text].length > 64_000)
    )
      throw new ClientResponseError("历史消息不能为空或超过 64000 字");
    bytes +=
      encoder.encode(JSON.stringify(message)).byteLength +
      (index === 0 ? 0 : 1);
    if (bytes > textByteLimit) break;
  }
  if (bytes > textByteLimit)
    throw new ClientResponseError("对话文字超过 16 MiB，请精简后再发送");
}

function decodeDocument(
  value: unknown,
  saved?: NextStudioDocument
): NextStudioDocument {
  const doc = value as NextStudioDocument;
  if (
    !validateRuntimeSchema("NextStudioDocument", value).valid ||
    !Number.isSafeInteger(doc.revision) ||
    (doc.revision === 0) !== (doc.document === "") ||
    encoder.encode(doc.document).byteLength > documentByteLimit ||
    (saved &&
      (doc.revision !== saved.revision + 1 || doc.document !== saved.document))
  )
    throw new ClientResponseError("工作台文档或版本与预期不符，请重新加载");
  return doc;
}

function validContext({
  input_tokens,
  sent_tokens,
  compressed
}: NextStudioContext) {
  return (
    Number.isSafeInteger(input_tokens) &&
    Number.isSafeInteger(sent_tokens) &&
    sent_tokens >= 0 &&
    sent_tokens <= 1_040_384 &&
    sent_tokens <= input_tokens &&
    (compressed || sent_tokens === input_tokens)
  );
}

function decodeEvent(line: string): NextStudioEvent {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    throw new ClientResponseError("工作台回答格式异常");
  }
  const event = value as NextStudioEvent;
  if (
    !validateRuntimeSchema("NextStudioEvent", value).valid ||
    Object.keys(event).length !== eventFields[event.type] ||
    (event.type === "context" && !validContext(event)) ||
    (event.type === "delta" && !event.text) ||
    (event.type === "error" && !event.code.trim())
  )
    throw new ClientResponseError("工作台回答格式异常");
  return event;
}

async function readAnswer(
  response: Response,
  checkSession: () => void,
  signal: AbortSignal,
  onDelta: (text: string) => void,
  allowContext: boolean,
  onContext?: (context: NextStudioContext) => void
): Promise<string> {
  const mediaType = response.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (!response.body || mediaType !== "application/x-ndjson") {
    void response.body?.cancel().catch(() => undefined);
    throw new ClientResponseError("工作台响应类型异常");
  }
  const reader = response.body.getReader();
  const cancel = () => void reader.cancel().catch(() => undefined);
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let chars = 0;
  let answer = "";
  let buffer = "";
  let complete = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      checkSession();
      if (value) bytes += value.byteLength;
      if (bytes > 1024 * 1024) throw new ClientResponseError("工作台响应过长");
      try {
        buffer += decoder.decode(value, { stream: !done });
      } catch {
        throw new ClientResponseError("工作台回答编码异常");
      }
      if (done) {
        // 确认自然结束后再交付全文，重复终态和不完整尾行都不能采纳。
        if (!complete || buffer || !answer.trim())
          throw new ClientResponseError("工作台未返回完整回答，请重新生成");
        return answer;
      }
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) {
        if (complete) throw new ClientResponseError("工作台回答结束后仍有数据");
        const event = decodeEvent(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        if (event.type === "error")
          throw new LexiconStudioStreamError(event.code);
        if (event.type === "done") {
          complete = true;
          continue;
        }
        if (event.type === "context") {
          if (!allowContext || chars > 0)
            throw new ClientResponseError("工作台上下文报告顺序异常");
          allowContext = false;
          onContext?.(event);
          checkSession();
          continue;
        }
        chars += [...event.text].length;
        if (chars > answerCharLimit)
          throw new ClientResponseError("工作台回答过长");
        answer += event.text;
        onDelta(event.text);
        checkSession();
      }
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!signal.aborted) cancel();
    reader.releaseLock();
  }
}

export function createLexiconStudioEndpoints(http: HttpClient) {
  const path = "/lexicon-next/studio";
  return {
    get: (signal?: AbortSignal) =>
      http
        .get<unknown>(path, { signal, cache: "no-store" })
        .then((value) => decodeDocument(value)),
    yuque: async (input: NextStudioYuqueInput, signal?: AbortSignal) => {
      if (!validateRuntimeSchema("NextStudioYuqueInput", input).valid)
        throw new ClientResponseError("请提供有效的语雀文档链接");
      const value = await http.post<unknown>(`${path}/yuque`, input, {
        signal,
        retryOnUnauthorized: () => false,
        headers: { "Cache-Control": "no-store" }
      });
      if (!validateRuntimeSchema("NextStudioYuqueDocument", value).valid)
        throw new ClientResponseError("语雀文档格式异常，请重新读取");
      return value as NextStudioYuqueDocument;
    },
    save: async (input: NextStudioDocument, signal?: AbortSignal) => {
      if (encoder.encode(input.document).byteLength > documentByteLimit)
        throw new ClientResponseError("工作台文档超过 32 MiB，请精简后再保存");
      return decodeDocument(
        await http.put<unknown>(path, input, { signal }),
        input
      );
    },
    chat: async (
      input: NextStudioChatInput,
      onDelta: (text: string) => void,
      signal?: AbortSignal,
      onContext?: (context: NextStudioContext) => void
    ) => {
      validateStudioChatOptions(input);
      const report = input.context_report === true;
      return http.postStream<string>(
        `${path}/chat`,
        input,
        (response, checkSession, requestSignal) =>
          readAnswer(
            response,
            checkSession,
            requestSignal,
            onDelta,
            report,
            onContext
          ),
        signal,
        { retryOnUnauthorized: false }
      );
    }
  };
}
