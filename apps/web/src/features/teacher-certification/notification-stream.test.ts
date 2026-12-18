import { afterEach, expect, it, vi } from "vitest";
import { startNotificationStream } from "./notification-stream";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("pauses polling on ready, catches up on reconnect, and ignores late frames after cleanup", async () => {
  vi.useFakeTimers();
  const refresh = vi.fn();
  const open = vi.fn(
    (_receive: (signal: "ready" | "changed") => void, _signal: AbortSignal) =>
      new Promise<void>(() => {})
  );
  let close!: () => void;
  open.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        close = resolve;
      })
  );
  const stop = startNotificationStream(open, refresh);
  const first = open.mock.calls[0]!;
  first[0]("ready");
  first[0]("changed");
  await vi.advanceTimersByTimeAsync(500);
  expect(refresh).toHaveBeenCalledTimes(2);
  close();
  await vi.advanceTimersByTimeAsync(8000);
  expect(open).toHaveBeenCalledTimes(2);
  first[0]("changed");
  const second = open.mock.calls[1]!;
  second[0]("ready");
  await vi.advanceTimersByTimeAsync(500);
  expect(refresh).toHaveBeenCalledTimes(3);
  stop();
  expect(second[1].aborted).toBe(true);
  second[0]("changed");
  await vi.advanceTimersByTimeAsync(70000);
  expect(refresh).toHaveBeenCalledTimes(3);
});

it("continues polling every minute through repeated handshake failures", async () => {
  vi.useFakeTimers();
  const refresh = vi.fn();
  const open = vi.fn().mockRejectedValue(new Error("offline"));
  const stop = startNotificationStream(open, refresh);
  await vi.advanceTimersByTimeAsync(121000);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(open.mock.calls.length).toBeLessThan(10);
  stop();
});

it("polls in a hidden tab and replaces the old connection only when visible again", async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const open = vi.fn(
    (_receive: (signal: "ready" | "changed") => void, _signal: AbortSignal) =>
      new Promise<void>(() => {})
  );
  const refresh = vi.fn();
  const stop = startNotificationStream(open, refresh);
  open.mock.calls[0]![0]("ready");
  await vi.advanceTimersByTimeAsync(61000);
  expect(refresh.mock.calls).toEqual([["ready"]]);
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(open.mock.calls[0]![1].aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(61000);
  expect(refresh).toHaveBeenLastCalledWith("poll");
  expect(open).toHaveBeenCalledTimes(1);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(open).toHaveBeenCalledTimes(2);
  stop();
});
