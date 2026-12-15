import type {
  NextStudioChangeResult,
  NextStudioChanges,
  NextStudioChatInput,
  NextStudioDocument,
  NextStudioEstimate,
  NextStudioReceipt,
  NextStudioReceiptInput,
  NextStudioThreadPage,
  NextStudioThreadQuery
} from "@tsz/types";
import { ClientResponseError } from "./client-response-error";
import type { HttpClient } from "./http";
import { validateStudioChatOptions } from "./lexicon-studio";
import { validateRuntimeSchema } from "./runtime-schema";

const path = "/lexicon-next/studio";
const encoder = new TextEncoder();
const documentByteLimit = 32 * 1024 * 1024;

interface StudioSchemas {
  NextStudioDocument: NextStudioDocument;
  NextStudioThreadPage: NextStudioThreadPage;
  NextStudioChanges: NextStudioChanges;
  NextStudioChangeResult: NextStudioChangeResult;
  NextStudioChatInput: NextStudioChatInput;
  NextStudioEstimate: NextStudioEstimate;
  NextStudioReceiptInput: NextStudioReceiptInput;
  NextStudioReceipt: NextStudioReceipt;
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ClientResponseError(message);
}

function validateStudioScaleSchema<Name extends keyof StudioSchemas>(
  name: Name,
  value: unknown
): StudioSchemas[Name] {
  check(
    validateRuntimeSchema(name, value).valid,
    "工作台数据格式异常，请重新加载"
  );
  return value as StudioSchemas[Name];
}

function count(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

function parseDocument(doc: NextStudioDocument) {
  check(count(doc.revision), "工作台版本无效");
  check(
    encoder.encode(doc.document).byteLength <= documentByteLimit,
    "工作台文档超过 32 MiB"
  );
  let value: unknown;
  try {
    value = JSON.parse(doc.document);
  } catch {
    throw new ClientResponseError("工作台文档格式异常");
  }
  check(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "工作台文档格式异常"
  );
  return value as Record<string, unknown>;
}

function threadId(doc: NextStudioDocument) {
  const { id } = parseDocument(doc);
  check(
    typeof id === "string" && id.length > 0 && !id.includes("\0"),
    "工作台会话编号无效"
  );
  return id;
}

function checkCatalog(doc: NextStudioDocument) {
  const value = parseDocument(doc);
  check(
    (value.format === 1 || value.format === 2) &&
      Array.isArray(value.templates) &&
      Array.isArray(value.library) &&
      Object.keys(value).length === 3,
    "工作台目录格式异常"
  );
}

function checkPage(
  response: NextStudioThreadPage,
  query: NextStudioThreadQuery
) {
  const { items, total, revision } = response;
  const offset = (query.page - 1) * query.page_size;
  check(
    response.page === query.page &&
      response.page_size === query.page_size &&
      count(total) &&
      count(revision) &&
      items.length === Math.min(query.page_size, Math.max(0, total - offset)) &&
      new Set(items.map((item) => item.id)).size === items.length,
    "工作台分页结果与请求不符"
  );
  for (const item of items) {
    check(
      item.id.length > 0 &&
        count(item.turn_count) &&
        count(item.revision) &&
        item.revision > 0 &&
        item.revision <= revision &&
        (item.match_index == null ||
          (count(item.match_index) && item.match_index < item.turn_count)),
      "工作台会话摘要异常"
    );
  }
  return response;
}

function checkEstimate(value: NextStudioEstimate, input: NextStudioChatInput) {
  const { compressed, ...counts } = value;
  check(
    Object.values(counts).every(count) &&
      value.sent_tokens <= value.input_tokens &&
      (compressed || value.sent_tokens === value.input_tokens) &&
      value.output_tokens > 0 &&
      value.sent_tokens <= value.window_tokens - value.output_tokens &&
      value.history_messages === input.history.length &&
      value.recent_messages + value.excerpt_messages <=
        value.history_messages &&
      value.image_tokens <= value.fixed_tokens &&
      value.fixed_tokens <= value.sent_tokens,
    "工作台上下文预估异常"
  );
  return value;
}

export function createStudioScaleEndpoints(http: HttpClient) {
  const get = (resource: string, signal?: AbortSignal) =>
    http.get<unknown>(path + resource, { cache: "no-store", signal });
  const post = (resource: string, input: unknown, signal?: AbortSignal) =>
    http.post<unknown>(path + resource, input, {
      signal,
      retryOnUnauthorized: () => false,
      headers: { "Cache-Control": "no-store" }
    });
  return {
    threads: async (query: NextStudioThreadQuery, signal?: AbortSignal) => {
      check(
        count(query.page) &&
          query.page >= 1 &&
          query.page <= 2_147_483_647 &&
          count(query.page_size) &&
          query.page_size >= 1 &&
          query.page_size <= 100 &&
          (query.q === undefined ||
            (typeof query.q === "string" && !query.q.includes("\0"))),
        "工作台分页条件无效"
      );
      const params = new URLSearchParams({
        page: String(query.page),
        page_size: String(query.page_size)
      });
      if (query.q !== undefined) params.set("q", query.q);
      return checkPage(
        validateStudioScaleSchema(
          "NextStudioThreadPage",
          await get("/threads?" + params, signal)
        ),
        query
      );
    },
    thread: async (id: string, signal?: AbortSignal) => {
      check(
        typeof id === "string" && id.length > 0 && !id.includes("\0"),
        "工作台会话编号无效"
      );
      // 点段会被 URL 归一化；保留 ~ 前缀作为转义，原有 ~ 开头的编号也需转义。
      const segment =
        id === "." || id === ".." || id.startsWith("~") ? "~" + id : id;
      const doc = validateStudioScaleSchema(
        "NextStudioDocument",
        await get("/threads/" + encodeURIComponent(segment), signal)
      );
      check(
        threadId(doc) === id && doc.revision > 0,
        "工作台会话或版本与请求不符"
      );
      return doc;
    },
    catalog: async (signal?: AbortSignal) => {
      const doc = validateStudioScaleSchema(
        "NextStudioDocument",
        await get("/catalog", signal)
      );
      if (doc.revision === 0 && doc.document === "") return doc;
      check(doc.revision > 0, "工作台目录版本无效");
      checkCatalog(doc);
      return doc;
    },
    changes: async (input: NextStudioChanges, signal?: AbortSignal) => {
      validateStudioScaleSchema("NextStudioChanges", input);
      const written = new Set<string>();
      let latest = 0;
      check(
        input.upserts.length || input.deletes.length || input.catalog,
        "请选择要保存的改动"
      );
      const touched = new Set<string>();
      for (const doc of input.upserts) {
        const id = threadId(doc);
        check(!touched.has(id), "同一会话不能重复修改");
        written.add(id);
        latest = Math.max(latest, doc.revision);
        touched.add(id);
      }
      for (const { id, revision } of input.deletes) {
        check(
          id.length > 0 &&
            !id.includes("\0") &&
            count(revision) &&
            revision > 0 &&
            !touched.has(id),
          "工作台删除项重复或版本无效"
        );
        touched.add(id);
        latest = Math.max(latest, revision);
      }
      if (input.catalog) {
        checkCatalog(input.catalog);
        latest = Math.max(latest, input.catalog.revision);
      }
      const result = validateStudioScaleSchema(
        "NextStudioChangeResult",
        await post("/changes", input, signal)
      );
      check(
        count(result.revision) &&
          result.revision > latest &&
          count(result.catalog_revision) &&
          result.catalog_revision <= result.revision &&
          (!input.catalog || result.catalog_revision === result.revision) &&
          result.threads.length === written.size,
        "工作台保存版本或会话与请求不符"
      );
      for (const { id, revision } of result.threads) {
        check(
          written.delete(id) && revision === result.revision,
          "工作台保存回执与请求不符"
        );
      }
      return result;
    },
    estimate: async (input: NextStudioChatInput, signal?: AbortSignal) => {
      validateStudioScaleSchema("NextStudioChatInput", input);
      validateStudioChatOptions(input);
      return checkEstimate(
        validateStudioScaleSchema(
          "NextStudioEstimate",
          await post("/estimate", input, signal)
        ),
        input
      );
    },
    receipt: async (input: NextStudioReceiptInput, signal?: AbortSignal) => {
      validateStudioScaleSchema("NextStudioReceiptInput", input);
      const receipt = validateStudioScaleSchema(
        "NextStudioReceipt",
        await post("/receipt", input, signal)
      );
      const { request_id, call_id: _callId, ...metrics } = receipt;
      check(
        request_id.toLowerCase() === input.request_id.toLowerCase() &&
          Object.values(metrics).every(
            (value) => value === null || count(value)
          ),
        "工作台用量回执与请求不符"
      );
      return receipt;
    }
  };
}
