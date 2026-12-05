import { afterEach, expect, it, vi } from "vitest";
import { recordFollowAlong } from "./follow-along-recording";

afterEach(() => vi.unstubAllGlobals());

it("releases a microphone granted after the learner leaves without starting the recorder", async () => {
  let grantMicrophone!: (stream: MediaStream) => void;
  const microphone = new Promise<MediaStream>((resolve) => {
    grantMicrophone = resolve;
  });
  const stop = vi.fn();
  const getUserMedia = vi.fn(() => microphone);
  const recorder = vi.fn();
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("MediaRecorder", recorder);
  vi.stubGlobal("AudioContext", vi.fn());
  vi.stubGlobal("OfflineAudioContext", vi.fn());

  const controller = new AbortController();
  const onStarted = vi.fn();
  const result = recordFollowAlong(controller.signal, onStarted);
  const cancelled = expect(result).rejects.toMatchObject({
    name: "AbortError"
  });
  controller.abort();
  grantMicrophone({ getTracks: () => [{ stop }] } as unknown as MediaStream);

  await cancelled;
  expect(stop).toHaveBeenCalledOnce();
  expect(recorder).not.toHaveBeenCalled();
  expect(onStarted).not.toHaveBeenCalled();
});
