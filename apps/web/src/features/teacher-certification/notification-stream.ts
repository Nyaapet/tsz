type Connect = (
  receive: (signal: "ready" | "changed") => void,
  signal: AbortSignal
) => Promise<void>;

// Exactly one owner per signed-in tab. A retry must never reset the fallback
// clock: a proxy which repeatedly closes the stream still gets regular reads.
export function startNotificationStream(
  connect: Connect,
  refresh: (signal: "ready" | "changed" | "poll") => void
) {
  let active: AbortController | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;

  let handshake: ReturnType<typeof setTimeout> | undefined;
  let delay = 5000;
  function fallback() {
    poll ??= setInterval(() => refresh("poll"), 60_000);
  }
  function disconnect() {
    const connection = active;
    active = undefined;
    clearTimeout(handshake);
    clearTimeout(retry);

    connection?.abort();
  }
  function open() {
    if (document.hidden || active) return;
    const connection = new AbortController();
    active = connection;
    const ended = () => {
      if (active !== connection) return;
      disconnect();
      fallback();
      retry = setTimeout(open, delay + Math.random() * 1000);
      delay = Math.min(delay * 2, 60_000);
    };
    handshake = setTimeout(ended, 12_000);
    let ready = false;
    void connect((signal) => {
      if (active !== connection) return;
      if (signal === "ready" && !ready) {
        ready = true;
        clearTimeout(handshake);
        clearInterval(poll);
        poll = undefined;
        delay = 5000;
        // No event history is sent. Reconcile the gap between GET and LISTEN.
        refresh("ready");
      } else if (signal === "changed" && ready) {
        refresh("changed");
      }
    }, connection.signal).then(ended, ended);
  }
  function visibility() {
    if (document.hidden) {
      disconnect();
      fallback();
    } else {
      open();
    }
  }
  fallback();
  open();
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("online", open);
  return () => {
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("online", open);
    disconnect();
    clearInterval(poll);
  };
}
