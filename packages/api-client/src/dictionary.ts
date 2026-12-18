import { ClientResponseError } from "./client-response-error";
import type {
  DictionarySuggestions,
  DictionaryEntry,
  LookupResponse,
  LookupRequest,
  DictionaryFeedback,
  LookupFeedbackReceipt,
  DictionaryPage,
  DictionaryAudioUrl
} from "@tsz/types";
import type { HttpClient } from "./http";
import {
  validateRuntimeSchema,
  type RuntimeSchemaRoot
} from "./runtime-schema";
function decode<T>(name: RuntimeSchemaRoot, value: unknown): T {
  const result = validateRuntimeSchema(name, value);
  if (!result.valid)
    throw new ClientResponseError("词典内容暂不可用，请稍后重试");
  return value as T;
}
export function createDictionaryEndpoints(http: HttpClient) {
  return {
    suggest: (q: string, options?: { signal?: AbortSignal }) =>
      http
        .get<unknown>(
          `/dictionary/suggest?${new URLSearchParams({ q })}`,
          options
        )
        .then((v) => decode<DictionarySuggestions>("DictionarySuggestions", v)),
    lookup: (input: LookupRequest, options?: { signal?: AbortSignal }) =>
      http
        .post<unknown>("/dictionary/lookup", input, options)
        .then((v) => decode<LookupResponse>("LookupResponse", v)),
    feedback: (input: DictionaryFeedback) =>
      http
        .post<unknown>("/dictionary/feedback", input, {
          headers: { "X-TSZ-Voice-Models": "v1" }
        })
        .then((v) => decode<LookupFeedbackReceipt>("LookupFeedbackReceipt", v)),
    search: (q: string, page = 1, options?: { signal?: AbortSignal }) =>
      http
        .get<unknown>(
          `/dictionary?${new URLSearchParams({ q, page: String(page), page_size: "20" })}`,
          {
            ...options,
            headers: {
              "X-TSZ-Voice-Versions": "v6",
              "X-TSZ-Voice-Locales": "v1",
              "X-TSZ-Voice-Models": "v1"
            }
          }
        )
        .then((v) => decode<DictionaryPage>("DictionaryPage", v)),
    get: (id: string, options?: { signal?: AbortSignal }) =>
      http
        .get<unknown>(`/dictionary/entries/${encodeURIComponent(id)}`, {
          ...options,
          headers: {
            "X-TSZ-Voice-Versions": "v6",
            "X-TSZ-Voice-Locales": "v1",
            "X-TSZ-Voice-Models": "v1"
          }
        })
        .then((v) => decode<DictionaryEntry>("DictionaryEntry", v)),
    audio: (id: string, assetId: string, options?: { signal?: AbortSignal }) =>
      http
        .get<unknown>(
          `/dictionary/entries/${encodeURIComponent(id)}/audio/${encodeURIComponent(assetId)}`,
          {
            ...options,
            headers: {
              "X-TSZ-Voice-Versions": "v6",
              "X-TSZ-Voice-Locales": "v1",
              "X-TSZ-Voice-Models": "v1"
            }
          }
        )
        .then((v) => decode<DictionaryAudioUrl>("AudioAssetUrlResponse", v))
  };
}
