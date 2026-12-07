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

function stubWavEncoding() {
  class StubOfflineAudioContext {
    destination = {};
    createBufferSource() {
      return {
        buffer: null as unknown,
        connect: vi.fn(),
        start: vi.fn()
      };
    }
    async startRendering() {
      return { getChannelData: () => new Float32Array([0.1, -0.1, 0.2, 0]) };
    }
  }
  vi.stubGlobal("OfflineAudioContext", StubOfflineAudioContext);
}

function stubRecorder(onStart?: (instance: { finish: () => void }) => void) {
  class StubMediaRecorder {
    state: "inactive" | "recording" = "inactive";
    mimeType = "audio/webm";
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onerror: (() => void) | null = null;
    onstop: (() => void) | null = null;

    start() {
      this.state = "recording";
      onStart?.({ finish: () => this.stop() });
    }
    stop() {
      if (this.state === "inactive") return;
      this.state = "inactive";
      this.ondataavailable?.({
        data: new Blob(["raw"], { type: "audio/webm" })
      });
      this.onstop?.();
    }
  }
  vi.stubGlobal("MediaRecorder", StubMediaRecorder);
}

it.each(["stop", "abort", "faulty analyser", "faulty cleanup"] as const)(
  "releases microphone and metering resources after %s",
  async (scenario) => {
    const stopTrack = vi.fn();
    const stream = {
      getTracks: () => [{ stop: stopTrack }]
    } as unknown as MediaStream;
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) }
    });
    stubRecorder();
    stubWavEncoding();

    const disconnect = vi.fn(() => {
      if (scenario === "faulty cleanup") throw new Error("disconnect failed");
    });
    const closeAnalyser = vi.fn().mockResolvedValue(undefined);
    const resume = vi.fn().mockResolvedValue(undefined);
    const closeDecoder = vi.fn().mockResolvedValue(undefined);
    let audioContextCount = 0;

    class StubAudioContext {
      constructor() {
        audioContextCount += 1;
      }
      state = "suspended";
      resume = resume;
      createMediaStreamSource = vi.fn(() => ({
        connect: vi.fn(),
        disconnect
      }));
      createAnalyser = vi.fn(() => ({
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 128,
        getByteTimeDomainData: (buf: Uint8Array) => {
          if (scenario === "faulty analyser")
            throw new Error("sampling failed");
          for (let i = 0; i < buf.length; i += 1) {
            buf[i] = i % 2 === 0 ? 196 : 60;
          }
        }
      }));
      decodeAudioData = vi.fn().mockResolvedValue({
        length: 4,
        sampleRate: 16_000
      });
      close = vi.fn(() =>
        audioContextCount === 1 ? closeAnalyser() : closeDecoder()
      );
    }
    vi.stubGlobal("AudioContext", StubAudioContext);

    const rafQueue: FrameRequestCallback[] = [];
    const cancelRaf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.stubGlobal("cancelAnimationFrame", cancelRaf);

    const levels: number[] = [];
    let stopRecording!: () => void;
    const controller = new AbortController();
    const recordingPromise = recordFollowAlong(
      controller.signal,
      (stop) => {
        stopRecording = stop;
      },
      undefined,
      (level) => levels.push(level)
    );

    await vi.waitFor(() => expect(stopRecording).toBeDefined());
    expect(rafQueue.length).toBeGreaterThan(0);
    rafQueue.shift()!(16);
    if (scenario === "faulty analyser") {
      expect(rafQueue).toHaveLength(0);
    } else {
      expect(levels.some((v) => v > 0 && v <= 1)).toBe(true);
    }

    if (scenario === "abort") {
      const aborted = expect(recordingPromise).rejects.toMatchObject({
        name: "AbortError"
      });
      controller.abort();
      await aborted;
    } else {
      stopRecording();
      expect((await recordingPromise).type).toBe("audio/wav");
    }
    expect(stopTrack).toHaveBeenCalledOnce();
    expect(cancelRaf).toHaveBeenCalled();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(closeAnalyser).toHaveBeenCalledOnce();
    expect(resume).toHaveBeenCalledOnce();
    expect(levels.at(-1)).toBe(0);
  }
);

it("continues recording when AudioContext lacks analyser methods", async () => {
  const stopTrack = vi.fn();
  const stream = {
    getTracks: () => [{ stop: stopTrack }]
  } as unknown as MediaStream;
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) }
  });
  stubRecorder();
  stubWavEncoding();

  class MinimalAudioContext {
    decodeAudioData = vi.fn().mockResolvedValue({
      length: 4,
      sampleRate: 16_000
    });
    close = vi.fn().mockResolvedValue(undefined);
  }
  vi.stubGlobal("AudioContext", MinimalAudioContext);

  const levels: number[] = [];
  let stopRecording!: () => void;
  const controller = new AbortController();
  const recordingPromise = recordFollowAlong(
    controller.signal,
    (stop) => {
      stopRecording = stop;
    },
    undefined,
    (level) => levels.push(level)
  );

  await vi.waitFor(() => expect(stopRecording).toBeDefined());
  stopRecording();
  const wav = await recordingPromise;
  expect(wav.type).toBe("audio/wav");
  expect(wav.size).toBeGreaterThan(44);
  expect(levels.every((v) => v === 0)).toBe(true);
});
