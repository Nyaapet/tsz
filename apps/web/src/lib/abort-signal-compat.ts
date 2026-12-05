// Safari 15.2 has native cancellation but predates abort reasons.
if (!("reason" in AbortSignal.prototype)) {
  const reasons = new WeakMap<AbortSignal, unknown>();
  const abort = AbortController.prototype.abort;
  AbortController.prototype.abort = function (reason?: unknown) {
    if (!this.signal.aborted) {
      reasons.set(
        this.signal,
        reason === undefined
          ? new DOMException("The operation was aborted", "AbortError")
          : reason
      );
    }
    abort.call(this);
  };
  Object.defineProperty(AbortSignal.prototype, "reason", {
    configurable: true,
    get(this: AbortSignal) {
      return reasons.get(this);
    }
  });
}

if (typeof AbortSignal.prototype.throwIfAborted !== "function") {
  AbortSignal.prototype.throwIfAborted = function () {
    if (this.aborted) throw this.reason;
  };
}
