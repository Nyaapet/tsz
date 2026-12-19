import type {
  ApproveDictationBatch,
  CreateDictationBatch,
  DictationBatch,
  ReviewDictationBatch
} from "@tsz/types";
import { ClientResponseError } from "./client-response-error";
import type { HttpClient } from "./http";
import { isUuid, validateRuntimeSchema } from "./runtime-schema";

const path = "/dictation-batches";
const digest = /^[0-9a-f]{64}$/u;

function batchPath(id: string) {
  if (!isUuid(id)) throw new Error("听写批次编号无效");
  return path + "/" + id;
}

function count(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

function decodeBatch(value: unknown, summary = false): DictationBatch {
  if (!validateRuntimeSchema("DictationBatch", value).valid) {
    throw new ClientResponseError("听写批次数据格式异常");
  }
  const batch = value as DictationBatch;
  if (
    ![
      batch.total,
      batch.entry_count,
      batch.sentence_count,
      batch.quoted_characters,
      batch.max_characters,
      batch.spent_characters,
      batch.generated,
      batch.accepted,
      batch.published,
      batch.imported
    ].every(count) ||
    batch.items.length !== (summary ? 0 : batch.total) ||
    !batch.items.every((item) => count(item.characters)) ||
    new Set(batch.items.map((item) => item.id)).size !== batch.items.length
  ) {
    throw new ClientResponseError("听写批次数量或明细异常");
  }
  return batch;
}

function decodeDetail(value: unknown, id: string) {
  const batch = decodeBatch(value);
  if (batch.id.toLowerCase() !== id.toLowerCase()) {
    throw new ClientResponseError("听写批次与请求不符");
  }
  return batch;
}

export function createDictationBatchEndpoints(http: HttpClient) {
  const action = async (
    id: string,
    command: "preflight" | "approve" | "pause" | "resume" | "revoke" | "review",
    body?: ApproveDictationBatch | ReviewDictationBatch
  ) =>
    decodeDetail(
      await http.post<unknown>(batchPath(id) + "/" + command, body),
      id
    );

  return {
    list: async (options?: { signal?: AbortSignal }) => {
      const value = await http.get<unknown>(path, {
        cache: "no-store",
        signal: options?.signal
      });
      if (!Array.isArray(value))
        throw new ClientResponseError("听写批次列表格式异常");
      return value.map((item) => decodeBatch(item, true));
    },
    get: async (id: string, options?: { signal?: AbortSignal }) =>
      decodeDetail(
        await http.get<unknown>(batchPath(id), {
          cache: "no-store",
          signal: options?.signal
        }),
        id
      ),
    create: async (input: CreateDictationBatch) => {
      if (!validateRuntimeSchema("CreateDictationBatch", input).valid) {
        throw new Error("听写候选清单无效");
      }
      return decodeBatch(await http.post<unknown>(path, input));
    },
    preflight: (id: string) => action(id, "preflight"),
    approve: async (id: string, input: ApproveDictationBatch) => {
      if (
        !validateRuntimeSchema("ApproveDictationBatch", input).valid ||
        !digest.test(input.manifest_hash)
      ) {
        throw new Error("听写批次的批准清单或字符上限无效");
      }
      return action(id, "approve", input);
    },
    pause: (id: string) => action(id, "pause"),
    resume: (id: string) => action(id, "resume"),
    revoke: (id: string) => action(id, "revoke"),
    review: async (id: string, input: ReviewDictationBatch) => {
      if (
        !validateRuntimeSchema("ReviewDictationBatch", input).valid ||
        !input.items.every((item) => digest.test(item.sha256))
      ) {
        throw new Error("听写批次审核记录无效");
      }
      return action(id, "review", input);
    }
  };
}
