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

export async function recordFollowAlong(
  signal: AbortSignal,
  onStarted: (stop: () => void) => void,
  onStopped?: () => void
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
      const stop = () => {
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
