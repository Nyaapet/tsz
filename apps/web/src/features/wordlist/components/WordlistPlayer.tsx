"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { Button } from "@tsz/ui/components";
import { useWebText } from "@/i18n/client";
import { webPlayback } from "@/i18n/messages/wordlist/playback";
import type { useWordlistPlayback } from "../hooks/useWordlistPlayback";
type Player = ReturnType<typeof useWordlistPlayback>;

function usePlaybackLabel(p: Player) {
  const t = useWebText(webPlayback);
  return t(
    !p.session
      ? "webPlayback:play"
      : p.failed
        ? "webPlayback:retry"
        : p.done
          ? "webPlayback:replay"
          : p.paused
            ? "webPlayback:resume"
            : "webPlayback:pause"
  );
}

export function PlaybackAction({ player: p }: { player: Player }) {
  const Icon = p.session && !p.done && !p.paused && !p.failed ? Pause : Play;
  return (
    <>
      <Icon className="size-[18px]" aria-hidden />
      {usePlaybackLabel(p)}
    </>
  );
}

export function WordlistPlayer({
  player: p,
  total,
  filtered,
  onLocate,
  visible
}: {
  player: Player;
  total: number;
  filtered: boolean;
  onLocate: () => void;
  visible: boolean;
}) {
  const t = useWebText(webPlayback);
  const label = usePlaybackLabel(p);
  const { rowRef, follow, current, session, meaning } = p;
  const id = current?.id;
  useEffect(() => {
    if (!follow || filtered || !visible || !id) return;
    const row = rowRef.current;
    if (!row) return;
    const target =
      row.querySelector("[data-speaking]") ??
      row.querySelector("[data-definition]") ??
      row;
    // 横滑仅作用于表格。给固定的第一列预留空间，避免释义滚到词面下面。
    const viewport = row.closest<HTMLElement>("[data-reading-viewport]");
    const wordCell = row.rows[0]?.cells[0];
    if (viewport && wordCell && target !== row) {
      const area = viewport.getBoundingClientRect();
      const left = area.left + wordCell.getBoundingClientRect().width;
      const cell = target.getBoundingClientRect();
      if (cell.left < left - 1 || cell.right > area.right + 1)
        viewport.scrollLeft += cell.left - left;
    }
    const bounds = target.getBoundingClientRect();
    const top = 72,
      bottom = window.innerHeight - 108;
    if (!bounds.height || (bounds.top >= top && bounds.bottom <= bottom))
      return;
    window.scrollBy({
      top: bounds.top - top - Math.max(0, (bottom - top - bounds.height) / 2),
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth"
    });
  }, [follow, filtered, visible, id, meaning, rowRef]);
  if (p.missingVoice || (p.changed && session) || p.empty)
    return (
      <p role="status" className="my-3 text-sm text-foreground-muted">
        {t(
          p.missingVoice
            ? "webPlayback:no_voice"
            : p.empty
              ? "webPlayback:unavailable"
              : "webPlayback:changed"
        )}{" "}
        <Button variant="link" onClick={p.close}>
          {t("webPlayback:close")}
        </Button>
      </p>
    );
  if (!session) return null;
  const word = current?.word;
  const hint = p.failed
    ? t("webPlayback:failed")
    : p.done
      ? t("webPlayback:finished")
      : p.waiting
        ? t("webPlayback:loading")
        : filtered
          ? t("webPlayback:full_list")
          : !session.voices.chinese
            ? t("webPlayback:no_chinese")
            : meaning?.text;
  return createPortal(
    <section
      aria-label={t("webPlayback:play")}
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-2xl px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-float">
        <div className="h-1 bg-muted">
          <div
            className="h-full bg-primary transition-[width]"
            style={{
              width:
                (p.done
                  ? 100
                  : Math.min(
                      100,
                      (100 * (session.index + 1)) / Math.max(total, 1)
                    )) + "%"
            }}
          />
        </div>
        <div className="flex items-center gap-1 p-2 pl-3 sm:gap-3 sm:px-5">
          <button
            type="button"
            className="min-w-0 flex-1 rounded-lg px-1 text-left focus-visible:outline-primary"
            onClick={onLocate}
            disabled={!word}
            aria-label={word ? t("webPlayback:locate", { word }) : undefined}
          >
            <span className="block truncate text-base font-bold">
              {word ? <span className="tsz-words">{word}</span> : hint}
            </span>
            <span className="block truncate text-xs tabular-nums text-foreground-muted">
              {Math.min(session.index + 1, total)} / {total}
              {word && hint ? " · " + hint : ""}
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            disabled={!session.index || p.waiting}
            onClick={() => p.step(-1)}
            aria-label={t("webPlayback:previous")}
          >
            <SkipBack aria-hidden />
          </Button>
          <Button
            size="icon"
            className="size-11 shrink-0"
            aria-label={label}
            onClick={p.toggle}
          >
            {p.paused || p.done || p.failed ? (
              <Play aria-hidden />
            ) : (
              <Pause aria-hidden />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0"
            onClick={() => p.step(1)}
            disabled={p.last || p.waiting}
            aria-label={t("webPlayback:next")}
          >
            <SkipForward aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 sm:ml-3"
            aria-label={t("webPlayback:close")}
            onClick={p.close}
          >
            <X aria-hidden />
          </Button>
        </div>
        {word && hint && (p.failed || filtered || !session.voices.chinese) && (
          <p
            role="status"
            className="px-4 pb-2 text-xs text-foreground-muted sm:hidden"
          >
            {hint}
          </p>
        )}
      </div>
    </section>,
    document.body
  );
}
