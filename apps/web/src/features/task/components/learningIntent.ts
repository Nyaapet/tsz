import { HttpError } from "@tsz/api-client";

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
    if (operation === "create") {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(identity)
      );
      key =
        "tsz:learning:" +
        Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0")
        ).join("");
    } else {
      key = "tsz:learning:" + identity;
    }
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
    settled =
      error instanceof HttpError && error.status < 500 && error.status !== 408;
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
