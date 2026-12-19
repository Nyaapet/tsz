"use client";
import { useWebText } from "@/i18n/client";
import { webAudio } from "@/i18n/messages/audio";

import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref
} from "react";
import { AudioLines, LoaderCircle, Volume2 } from "@/icons";
import { Button } from "@tsz/ui/components";
import { authRuntime } from "@/lib/auth";

export interface AudioButtonHandle {
  stop: () => void;
  play: () => Promise<void>;
}

interface AudioButtonProps {
  label: string;
  sign: (signal: AbortSignal) => Promise<{ url: string; expires_at?: string }>;
  resourceKey?: string;
  showPlaybackStatus?: boolean;
  children?: ReactNode;
  ref?: Ref<AudioButtonHandle>;
  onStarted?: () => void;
  onEnded?: () => void;
  onPlayRequest?: (handle: AudioButtonHandle) => void;
}

export function AudioButton(props: AudioButtonProps) {
  return <AudioPlayback key={props.resourceKey} {...props} />;
}

function AudioPlayback({
  label,
  sign,
  resourceKey,
  showPlaybackStatus,
  children,
  ref,
  onStarted,
  onPlayRequest,
  onEnded
}: AudioButtonProps) {
  const uiText = useWebText(webAudio);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const request = useRef<AbortController | null>(null);
  const cached = useRef<{
    key: string;
    session: number;
    url: string;
    expires: number;
  } | null>(null);
  const practiceUrl = useRef<string | null>(null);
  const releasePracticeAudio = useCallback(() => {
    if (practiceUrl.current) URL.revokeObjectURL(practiceUrl.current);
    practiceUrl.current = null;
  }, []);
  const stopPlayback = useCallback(() => {
    request.current?.abort();
    request.current = null;
    const element = player.current;
    player.current = null;
    if (element) {
      element.onerror = null;
      element.onended = null;
      element.pause();
    }
    releasePracticeAudio();
  }, [releasePracticeAudio]);
  useLayoutEffect(() => {
    return () => {
      stopPlayback();
      cached.current = null;
    };
  }, [stopPlayback]);
  const stop = useCallback(() => {
    stopPlayback();
    setBusy(false);
    setPlaying(false);
  }, [stopPlayback]);
  async function play() {
    if (request.current) return;
    onPlayRequest?.({ stop, play });
    stopPlayback();
    const controller = new AbortController();
    const session = authRuntime.tokens.getSessionGeneration();
    request.current = controller;
    setBusy(true);
    setError(false);
    setPlaying(false);
    try {
      const previous = cached.current;
      const signed =
        resourceKey &&
        previous?.key === resourceKey &&
        previous.session === session &&
        previous.expires > Date.now() + 5_000
          ? previous
          : await sign(controller.signal);
      if (
        controller.signal.aborted ||
        authRuntime.tokens.getSessionGeneration() !== session
      )
        return;
      if (resourceKey && "expires_at" in signed && signed.expires_at) {
        const expires = Date.parse(signed.expires_at);
        cached.current = Number.isFinite(expires)
          ? {
              key: resourceKey,
              session,
              url: signed.url,
              expires: Math.min(expires, Date.now() + 15 * 60_000)
            }
          : null;
      }
      let url = signed.url;
      if (url.startsWith("/me/learning-runs/")) {
        cached.current = null;
        const blob = await authRuntime.api.learning.practiceAudio(
          url,
          controller.signal
        );
        if (
          controller.signal.aborted ||
          authRuntime.tokens.getSessionGeneration() !== session
        )
          return;
        url = URL.createObjectURL(blob);
        practiceUrl.current = url;
      }
      const element = new Audio(url);
      player.current = element;
      element.onerror = () => {
        if (!controller.signal.aborted && player.current === element) {
          releasePracticeAudio();
          cached.current = null;
          setPlaying(false);
          setError(true);
        }
      };
      if (showPlaybackStatus || onEnded || practiceUrl.current) {
        element.onended = () => {
          if (player.current !== element) return;
          releasePracticeAudio();
          setPlaying(false);
          onEnded?.();
        };
      }
      await element.play();
      if (player.current === element && !controller.signal.aborted)
        onStarted?.();
      if (showPlaybackStatus && !controller.signal.aborted && !element.ended)
        setPlaying(true);
    } catch {
      if (!controller.signal.aborted) {
        releasePracticeAudio();
        setError(true);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (request.current === controller) request.current = null;
    }
  }
  useImperativeHandle(ref, () => ({ stop, play }));
  return (
    <span className="inline-flex max-w-full flex-wrap items-center justify-center gap-1">
      <Button
        type="button"
        size={children ? "default" : "icon"}
        variant="ghost"
        className={
          children
            ? "min-h-11 max-w-full border border-border/80 bg-muted/60 px-4 py-1 whitespace-normal text-foreground data-[playing=true]:bg-primary-muted data-[playing=true]:text-primary"
            : undefined
        }
        disabled={busy}
        data-playing={playing}
        aria-busy={busy}
        aria-label={label}
        onClick={() => void play()}
      >
        {children && busy ? (
          <LoaderCircle
            className="size-4 motion-safe:animate-spin"
            aria-hidden
          />
        ) : children && playing ? (
          <AudioLines
            className="size-4 motion-safe:animate-pulse"
            aria-hidden
          />
        ) : (
          <Volume2 className="size-4" aria-hidden />
        )}
        {children}
      </Button>
      {showPlaybackStatus && (
        <span role="status" className="sr-only">
          {playing ? uiText("webAudio:playing") : ""}
        </span>
      )}
      {error && (
        <span role="alert" className="text-xs text-danger">
          {uiText("webAudio:playback_failed_try_again")}
        </span>
      )}
    </span>
  );
}
