"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioButton,
  type AudioButtonHandle
} from "@/features/audio/AudioButton";
import { localText, LocalWebError } from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { api } from "@/lib/request";

export function DictationPrompt({ text }: { text: string }) {
  const [left, right] = text.split("____");
  return (
    <span lang="en" className="font-[family-name:var(--tsz-font-words)]">
      {left}
      <span className="inline-block w-[4em] rounded-t border-b-2 border-primary bg-primary-muted text-transparent">
        ____
      </span>
      {right}
    </span>
  );
}

export function DictationAudio({
  runId,
  questionId,
  accent,
  classMode,
  onHeard,
  autoplay
}: {
  runId: string;
  questionId: string;
  onHeard?: (id: string) => void;
  autoplay: boolean;
} & (
  | { accent: "uk" | "us"; classMode?: never }
  | { classMode: "main" | "remedy"; accent?: never }
)) {
  const text = useWebText(webTask);
  const [played, setPlayed] = useState(false);
  const label = text(
    played ? "webTask:dictation_replay" : "webTask:dictation_play"
  );
  const player = useRef<AudioButtonHandle>(null);
  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setTimeout(() => void player.current?.play(), 0);
    function replay(event: KeyboardEvent) {
      if (
        event.key === "Enter" &&
        (event.ctrlKey || event.metaKey) &&
        !event.repeat &&
        !event.isComposing &&
        event.keyCode !== 229
      ) {
        event.preventDefault();
        void player.current?.play();
      }
    }
    window.addEventListener("keydown", replay);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", replay);
    };
  }, [autoplay, questionId, runId, accent]);
  return (
    <AudioButton
      ref={player}
      label={label}
      resourceKey={
        classMode ? undefined : `dictation:${runId}:${questionId}:${accent}`
      }
      showPlaybackStatus
      onStarted={() => {
        setPlayed(true);
        onHeard?.(questionId);
      }}
      sign={async (signal) => {
        const { audio, policy_version } = classMode
          ? await api.teacherClasses.dictationAudio(runId, questionId, {
              signal,
              remedy: classMode === "remedy"
            })
          : await api.learning.audio(runId, questionId, accent, {
              signal
            });
        if (
          !audio ||
          policy_version !== "dictation_v1" ||
          (!classMode && audio.accent_group !== accent)
        )
          throw new LocalWebError(
            localText(webTask, "webTask:published_audio_is_unavailable")
          );
        return audio;
      }}
    >
      {label}
    </AudioButton>
  );
}
