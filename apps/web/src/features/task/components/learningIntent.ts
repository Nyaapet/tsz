import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { HttpError } from "@tsz/api-client";

// Authentication and throttling can reject a retry before its receipt is read.
export function rejectedLearningIntent(error: unknown): error is HttpError {
  return (
    error instanceof HttpError &&
    error.status >= 400 &&
    error.status < 500 &&
    ![401, 403, 408, 429].includes(error.status)
  );
}

// Hash drafts before using them as keys. Starts contain only IDs and revision.
// A lost response can be retried in this tab after reloading the same form.
export async function sendLearningIntent<
  T extends { idempotency_key: string },
  R
>(
  userId: string,
  operation: string,
  intent: T,
  current: () => boolean,
  send: (body: T) => Promise<R>
): Promise<R> {
  let key: string | undefined;
  try {
    const identity = JSON.stringify([
      userId,
      operation,
      { ...intent, idempotency_key: undefined }
    ]);
    key =
      "tsz:learning:" + bytesToHex(sha256(new TextEncoder().encode(identity)));
    intent.idempotency_key =
      sessionStorage.getItem(key) ?? intent.idempotency_key;
    sessionStorage.setItem(key, intent.idempotency_key);
  } catch {
    // The caller keeps the same intent in memory if storage is unavailable.
  }
  if (!current()) throw new DOMException("操作已取消", "AbortError");
  let settled = false;
  try {
    const result = await send(intent);
    settled = true;
    return result;
  } catch (error) {
    settled = rejectedLearningIntent(error);
    throw error;
  } finally {
    if (settled && key) {
      try {
        if (sessionStorage.getItem(key) === intent.idempotency_key)
          sessionStorage.removeItem(key);
      } catch {
        /* Storage can become unavailable mid-request. */
      }
    }
  }
}
