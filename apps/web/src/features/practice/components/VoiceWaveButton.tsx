"use client";

import { Mic, RotateCcw, X } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";

export type VoiceWaveMode = "idle" | "recording" | "busy" | "retry";

const IDLE_INNER_HEIGHTS = [10, 20, 28, 18, 11] as const;
const INNER_WEIGHTS = [0.38, 0.76, 1.0, 0.64, 0.34] as const;
const INNER_PHASES = [0.2, 0.72, 1.0, 0.52, 0.25] as const;

const IDLE_LEFT_WING = [8, 14, 22, 13] as const;
const IDLE_RIGHT_WING = [13, 22, 14, 8] as const;
const LEFT_WING_WEIGHTS = [0.32, 0.68, 1.0, 0.54] as const;
const RIGHT_WING_WEIGHTS = [0.54, 1.0, 0.68, 0.32] as const;

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function clampUnit(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function innerBarHeight(index: number, recording: boolean, level: number) {
  if (!recording) return IDLE_INNER_HEIGHTS[index]!;
  const energy = clampUnit(level);
  const ripple = 0.9 + 0.1 * Math.sin(energy * Math.PI * 5 + index * 1.45);
  const base =
    6 +
    (INNER_PHASES[index]! * 4 + energy * 24 * ripple) * INNER_WEIGHTS[index]!;
  return Math.round(Math.min(31, Math.max(6, base)));
}

function wingBarHeight(
  idleHeight: number,
  weight: number,
  index: number,
  recording: boolean,
  level: number
) {
  if (!recording) return idleHeight;
  const energy = clampUnit(level);
  const ripple = 0.88 + 0.12 * Math.cos(energy * Math.PI * 4 + index * 1.2);
  const height = 6 + (2 + energy * 28 * ripple) * weight;
  return Math.round(Math.min(34, Math.max(6, height)));
}

/**
 * 形态 1 声波分贝录音按钮：
 * 待机时用 5 根高低错落的声波柱 + 两侧静态分贝翼传达音频感；
 * 录音中随实时麦克风电平（0..1）同步驱动球内 5 柱与两侧 8 柱起伏，外圈展示时长进度弧。
 */
export function VoiceWaveButton({
  mode,
  level,
  progress,
  disabled = false,
  labelId,
  describedById,
  onClick
}: {
  mode: VoiceWaveMode;
  level: number;
  progress: number;
  disabled?: boolean;
  labelId: string;
  describedById?: string;
  onClick: () => void;
}) {
  const recording = mode === "recording";
  const busy = mode === "busy";
  const retry = mode === "retry";
  const clampedProgress = clampUnit(progress);
  const ringOffset = RING_CIRCUMFERENCE * (1 - clampedProgress);
  const showWing = recording;

  const wingBarClass = cn(
    "w-[3.5px] rounded-full transition-[height,background-color] duration-100 ease-out sm:w-1",
    recording ? "bg-danger/70" : "bg-primary/30"
  );

  return (
    <div className="inline-flex items-center justify-center gap-3 sm:gap-4">
      <div
        aria-hidden="true"
        className={cn(
          "flex h-9 items-center gap-[3.5px] transition-opacity duration-200 sm:h-11 sm:gap-1",
          showWing ? "opacity-100" : "hidden"
        )}
      >
        {IDLE_LEFT_WING.map((idleHeight, index) => (
          <span
            key={`l-${index}`}
            data-wave-bar="wing"
            className={wingBarClass}
            style={{
              height: `${wingBarHeight(
                idleHeight,
                LEFT_WING_WEIGHTS[index]!,
                index,
                recording,
                level
              )}px`
            }}
          />
        ))}
      </div>

      <div className="relative grid size-[clamp(6.75rem,14dvh,7.75rem)] place-items-center md:size-[clamp(9rem,16dvh,10rem)]">
        {recording && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full bg-danger/15 motion-safe:animate-ping"
          />
        )}
        {busy && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full bg-primary/15 motion-safe:animate-pulse"
          />
        )}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full -rotate-90"
          viewBox="0 0 84 84"
        >
          <circle
            cx="42"
            cy="42"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className={recording ? "text-border/80" : "text-border/45"}
          />
          <circle
            data-progress-ring=""
            cx="42"
            cy="42"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={recording ? ringOffset : RING_CIRCUMFERENCE}
            className={
              recording
                ? "text-danger transition-[stroke-dashoffset] duration-150"
                : "text-transparent"
            }
          />
        </svg>

        <Button
          type="button"
          size="icon"
          disabled={disabled}
          id={`${labelId}-button`}
          aria-labelledby={labelId}
          aria-describedby={describedById || undefined}
          onClick={onClick}
          className={cn(
            "relative z-10 size-[90%] rounded-full transition-[scale,background-color] duration-150 motion-safe:enabled:hover:scale-[1.03] motion-safe:enabled:active:scale-[0.97]",
            recording
              ? "bg-danger text-danger-foreground shadow-[0_10px_24px_-8px_rgb(var(--ch-danger)/0.6)] hover:bg-danger/90"
              : "border border-[#bbb] bg-white text-[#2052ff] shadow-none hover:bg-blue-50"
          )}
        >
          {busy ? (
            <X className="size-6" aria-hidden="true" />
          ) : retry ? (
            <RotateCcw className="size-6" aria-hidden="true" />
          ) : !recording ? (
            <Mic aria-hidden className="size-[65%] [&_rect]:fill-current" />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-8 items-center justify-center gap-[3.5px]"
            >
              {IDLE_INNER_HEIGHTS.map((_, index) => (
                <span
                  key={index}
                  data-wave-bar="inner"
                  className="w-[3.5px] rounded-full bg-current transition-[height] duration-100 ease-out"
                  style={{
                    height: `${innerBarHeight(index, recording, level)}px`
                  }}
                />
              ))}
            </span>
          )}
        </Button>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          "flex h-9 items-center gap-[3.5px] transition-opacity duration-200 sm:h-11 sm:gap-1",
          showWing ? "opacity-100" : "hidden"
        )}
      >
        {IDLE_RIGHT_WING.map((idleHeight, index) => (
          <span
            key={`r-${index}`}
            data-wave-bar="wing"
            className={wingBarClass}
            style={{
              height: `${wingBarHeight(
                idleHeight,
                RIGHT_WING_WEIGHTS[index]!,
                index + 4,
                recording,
                level
              )}px`
            }}
          />
        ))}
      </div>
    </div>
  );
}
