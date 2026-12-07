export const maxRecordingSeconds = 6;
const wavSampleRate = 16_000;

type RecordingFailure =
  | "microphone_unsupported"
  | "microphone_denied"
  | "microphone_unavailable"
  | "recording_failed"
  | "no_speech";

export class FollowAlongRecordingError extends Error {
  constructor(readonly reason: RecordingFailure) {
    super(reason);
  }
}

function startLevelMeter(
  stream: MediaStream,
  onLevel: (level: number) => void
): () => void {
  let context: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let rafId: number | undefined;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (rafId !== undefined) cancelAnimationFrame(rafId);
    try {
      source?.disconnect();
    } catch {
      // The recorder and analyser share only the input stream.
    }
    try {
      void Promise.resolve(context?.close()).catch(() => {});
    } catch {
      // Analyser teardown must not stop microphone cleanup.
    }
    onLevel(0);
  };

  try {
    if (
      typeof requestAnimationFrame !== "function" ||
      typeof cancelAnimationFrame !== "function" ||
      globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return dispose;
    }

    context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    if (context.state === "suspended") {
      void context.resume().catch(dispose);
    }

    const samples = new Uint8Array(analyser.fftSize);
    let smoothed = 0;

    const sample = () => {
      if (disposed) return;
      try {
        analyser.getByteTimeDomainData(samples);
      } catch {
        dispose();
        return;
      }
      let sumSquares = 0;
      for (const value of samples) {
        const centered = (value - 128) / 128;
        sumSquares += centered * centered;
      }
      // 放大麦克风输入电平，让轻声和响亮的人声在声波上有明显区别。
      const target = Math.min(1, Math.sqrt(sumSquares / samples.length) * 3.2);
      smoothed += (target - smoothed) * (target > smoothed ? 0.45 : 0.2);
      onLevel(smoothed);
      rafId = requestAnimationFrame(sample);
    };

    rafId = requestAnimationFrame(sample);
  } catch {
    dispose();
  }

  return dispose;
}

export async function recordFollowAlong(
  signal: AbortSignal,
  onStarted: (stop: () => void) => void,
  onStopped?: () => void,
  onLevel?: (level: number) => void
): Promise<Blob> {
  if (
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === "undefined" ||
    typeof AudioContext === "undefined" ||
    typeof OfflineAudioContext === "undefined"
  ) {
    throw new FollowAlongRecordingError("microphone_unsupported");
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    signal.throwIfAborted();
    throw new FollowAlongRecordingError(
      error instanceof DOMException &&
        ["NotAllowedError", "SecurityError"].includes(error.name)
        ? "microphone_denied"
        : "microphone_unavailable"
    );
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const track of stream.getTracks()) track.stop();
  };
  try {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const data = await new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = [];
      let stopMeter: () => void = () => {};
      const stop = () => {
        stopMeter();
        if (recorder.state !== "inactive") recorder.stop();
        release();
        clearTimeout(timeout);
      };
      const cleanup = () => {
        recorder.ondataavailable = null;
        recorder.onerror = null;
        recorder.onstop = null;
        signal.removeEventListener("abort", abort);
        stop();
      };
      const abort = () => {
        cleanup();
        reject(signal.reason);
      };

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        cleanup();
        reject(new FollowAlongRecordingError("recording_failed"));
      };
      recorder.onstop = () => {
        cleanup();
        onStopped?.();
        resolve(new Blob(chunks, { type: recorder.mimeType }));
      };
      signal.addEventListener("abort", abort, { once: true });
      const timeout = setTimeout(stop, maxRecordingSeconds * 1_000);
      try {
        recorder.start();
      } catch (error) {
        cleanup();
        reject(error);
        return;
      }
      if (onLevel) stopMeter = startLevelMeter(stream, onLevel);
      onStarted(stop);
    });
    signal.throwIfAborted();
    if (!data.size) throw new FollowAlongRecordingError("no_speech");
    return await encodeWav(data, signal);
  } finally {
    release();
  }
}

async function encodeWav(data: Blob, signal: AbortSignal) {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await data.arrayBuffer());
  } finally {
    await context.close();
  }

  signal.throwIfAborted();
  const sampleCount = Math.min(
    wavSampleRate * maxRecordingSeconds,
    Math.floor((decoded.length * wavSampleRate) / decoded.sampleRate)
  );
  if (!sampleCount) throw new FollowAlongRecordingError("no_speech");

  const mono = new OfflineAudioContext(1, sampleCount, wavSampleRate);
  const input = mono.createBufferSource();
  input.buffer = decoded;
  input.connect(mono.destination);
  input.start();
  const samples = (await mono.startRendering()).getChannelData(0);
  signal.throwIfAborted();

  const headerSize = 44;
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const wav = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(wav);
  const encoder = new TextEncoder();
  const tags = new Uint8Array(wav);
  tags.set(encoder.encode("RIFF"), 0);
  view.setUint32(4, wav.byteLength - 8, true);
  tags.set(encoder.encode("WAVEfmt "), 8);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, wavSampleRate, true);
  view.setUint32(28, wavSampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, bytesPerSample * 8, true);
  tags.set(encoder.encode("data"), 36);
  view.setUint32(40, dataSize, true);
  for (let index = 0; index < samples.length; index++) {
    const sample = Math.max(-1, Math.min(1, samples[index]!));
    view.setInt16(
      headerSize + index * bytesPerSample,
      sample < 0 ? sample * 0x8000 : sample * 0x7fff,
      true
    );
  }
  return new Blob([wav], { type: "audio/wav" });
}
