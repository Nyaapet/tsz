import type { AiModelProbeReport, AiModelSelection } from "@tsz/types";
import type { HttpClient } from "./http";
import {
  validateRuntimeSchema,
  type RuntimeSchemaRoot
} from "./runtime-schema";

function decode<T>(root: RuntimeSchemaRoot, value: unknown): T {
  if (!validateRuntimeSchema(root, value).valid)
    throw new Error("模型服务响应不符合接口契约");
  return value as T;
}

export function createAiModelEndpoints(http: HttpClient) {
  return {
    probeReport: async (options?: {
      signal?: AbortSignal;
    }): Promise<AiModelProbeReport> =>
      decode(
        "AiModelProbeReport",
        await http.get<unknown>("/ai-models/probes", options)
      ),
    probeAll: async (): Promise<AiModelProbeReport> =>
      decode(
        "AiModelProbeReport",
        await http.post<unknown>("/ai-models/probes")
      ),
    currentModel: async (options?: {
      signal?: AbortSignal;
    }): Promise<AiModelSelection> =>
      decode(
        "AiModelSelection",
        await http.get<unknown>("/ai-models/model", options)
      ),
    selectModel: async (body: AiModelSelection): Promise<AiModelSelection> =>
      decode(
        "AiModelSelection",
        await http.put<unknown>("/ai-models/model", body)
      )
  };
}
