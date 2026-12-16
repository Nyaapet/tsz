"use client";

import { useReloadProtection } from "@tsz/shared/recovery";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@tsz/ui/components/button";
import { Input } from "@tsz/ui/components/input";
import type { RecognizeHandwriting } from "@tsz/types";
import { useWebText } from "@/i18n/client";
import { webTask } from "@/i18n/messages/task";
import { api } from "@/lib/request";

type StrokePoint = RecognizeHandwriting["strokes"][number][number] & {
  p?: number;
};
type Stroke = StrokePoint[];

const PALM_TOUCH_SIZE_PX = 64;
const PEN_PALM_COOLDOWN_MS = 1000;
const RENDER_MIN_STEP = 0.0015;
const RECOGNIZE_MIN_STEP = 0.004;

function getCanvasContext(canvas: HTMLCanvasElement) {
  return (
    canvas.getContext("2d", { desynchronized: true }) ?? canvas.getContext("2d")
  );
}

function strokeWidth(height: number, pressure?: number) {
  const base = height * 0.024;
  if (
    pressure === undefined ||
    pressure <= 0 ||
    pressure >= 1 ||
    Math.abs(pressure - 0.5) <= 0.01
  ) {
    return base;
  }
  return base * (0.75 + pressure * 0.5);
}

function drawStrokeIncremental(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  aspect: number,
  color: string,
  points: Stroke,
  fromIndex: number
) {
  if (!points.length) return;
  const scaleX = width / aspect;
  context.lineCap = context.lineJoin = "round";
  context.fillStyle = context.strokeStyle = color;

  if (points.length === 1) {
    if (fromIndex > 0) return;
    const first = points[0]!;
    context.beginPath();
    context.arc(
      first.x * scaleX,
      first.y * height,
      strokeWidth(height, first.p) / 2,
      0,
      Math.PI * 2
    );
    context.fill();
    return;
  }

  const start = Math.max(1, fromIndex);
  for (let i = start; i < points.length; i += 1) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const prevPrev = points[i - 2];
    context.lineWidth = strokeWidth(height, curr.p);
    context.beginPath();
    if (!prevPrev) {
      context.moveTo(prev.x * scaleX, prev.y * height);
      context.lineTo(
        ((prev.x + curr.x) / 2) * scaleX,
        ((prev.y + curr.y) / 2) * height
      );
    } else {
      context.moveTo(
        ((prevPrev.x + prev.x) / 2) * scaleX,
        ((prevPrev.y + prev.y) / 2) * height
      );
      context.quadraticCurveTo(
        prev.x * scaleX,
        prev.y * height,
        ((prev.x + curr.x) / 2) * scaleX,
        ((prev.y + curr.y) / 2) * height
      );
    }
    context.stroke();
  }
}

function paint(
  canvas: HTMLCanvasElement,
  strokes: Stroke[],
  aspect: number,
  color: string
) {
  const context = getCanvasContext(canvas);
  if (!context) return;
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  for (const stroke of strokes) {
    drawStrokeIncremental(context, width, height, aspect, color, stroke, 0);
  }
}

function downsampleForRecognize(stroke: Stroke) {
  const result: RecognizeHandwriting["strokes"][number] = [];
  for (const pt of stroke) {
    const last = result.at(-1);
    if (
      !last ||
      Math.hypot(pt.x - last.x, pt.y - last.y) >= RECOGNIZE_MIN_STEP
    ) {
      result.push({ x: pt.x, y: pt.y, t: pt.t });
    }
  }
  const tail = stroke.at(-1);
  const last = result.at(-1);
  if (tail && last && (tail.x !== last.x || tail.y !== last.y)) {
    result.push({ x: tail.x, y: tail.y, t: tail.t });
  }
  return result.map(({ x, y, t }) => ({ x: x * 256, y: y * 256, t }));
}

function isPalmTouch(event: globalThis.PointerEvent) {
  return (
    event.pointerType === "touch" &&
    (event.width > PALM_TOUCH_SIZE_PX || event.height > PALM_TOUCH_SIZE_PX)
  );
}

function isPenEraser(event: globalThis.PointerEvent) {
  return (
    event.pointerType === "pen" &&
    (event.button === 5 || (event.buttons & 32) !== 0)
  );
}

export function HandwritingAnswerField({
  runId,
  questionId,
  value,
  disabled,
  handwritingAvailable,
  onChange,
  onRecognitionChange
}: {
  runId: string;
  questionId: string;
  value: string;
  disabled: boolean;
  handwritingAvailable: boolean;
  onChange: (answer: string) => void;
  onRecognitionChange: (questionId: string, pending: boolean) => void;
}) {
  const text = useWebText(webTask);
  const answerId = useId();
  const board = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const active = useRef<{
    id: number;
    pointerType: string;
    points: Stroke;
    drawnCount: number;
  } | null>(null);
  const boundsRef = useRef<DOMRect | null>(null);
  const inkColorRef = useRef("#000000");
  const lastPenTimeRef = useRef(-Infinity);
  const aspect = useRef(1);
  const request = useRef<AbortController | null>(null);
  const [keyMode, setKeyMode] = useState(false);
  const [ink, setInk] = useState(false);
  const [canRecognize, setCanRecognize] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [loading, setLoading] = useState(false);
  // Keep the current pointer or cancel action available if capabilities refresh mid-answer.
  const hasHandwriting = handwritingAvailable || drawing || loading;
  const showBoard = hasHandwriting && !keyMode;
  const [recognized, setRecognized] = useState(false);
  useReloadProtection(
    "handwriting-answer",
    (ink && !recognized) || drawing || loading ? "dirty" : "clean"
  );
  const [error, setError] = useState<"failed" | "empty" | null>(null);

  useEffect(
    () => () => {
      if (!request.current) return;
      request.current.abort();
      request.current = null;
      onRecognitionChange(questionId, false);
    },
    [onRecognitionChange, questionId]
  );
  useEffect(() => {
    if (!showBoard) return;
    const canvas = board.current;
    if (!canvas) return;
    const preventTouch = (event: TouchEvent) => {
      event.preventDefault();
    };
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      boundsRef.current = bounds;
      inkColorRef.current = getComputedStyle(canvas).color;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(bounds.width * ratio);
      canvas.height = Math.ceil(bounds.height * ratio);
      const paths = active.current
        ? [...strokes.current, active.current.points]
        : strokes.current;
      paint(canvas, paths, aspect.current, inkColorRef.current);
      if (active.current)
        active.current.drawnCount = active.current.points.length;
    };
    resize();
    canvas.addEventListener("touchstart", preventTouch, { passive: false });
    canvas.addEventListener("touchmove", preventTouch, { passive: false });
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      canvas.removeEventListener("touchstart", preventTouch);
      canvas.removeEventListener("touchmove", preventTouch);
      observer.disconnect();
    };
  }, [showBoard]);

  function redraw() {
    if (!board.current) return;
    const paths = active.current
      ? [...strokes.current, active.current.points]
      : strokes.current;
    paint(board.current, paths, aspect.current, inkColorRef.current);
    if (active.current)
      active.current.drawnCount = active.current.points.length;
  }

  function flushActiveSegment() {
    const canvas = board.current;
    const stroke = active.current;
    if (!canvas || !stroke) return;
    const context = getCanvasContext(canvas);
    if (!context) return;
    drawStrokeIncremental(
      context,
      canvas.width,
      canvas.height,
      aspect.current,
      inkColorRef.current,
      stroke.points,
      stroke.drawnCount
    );
    stroke.drawnCount = stroke.points.length;
  }

  function syncInk() {
    setInk(strokes.current.length > 0);
    setCanRecognize(strokes.current.some((stroke) => stroke.length > 1));
    redraw();
  }

  function point(
    event: globalThis.PointerEvent,
    bounds: DOMRect,
    last?: StrokePoint
  ): StrokePoint {
    const clamp = (n: number) => Math.min(0.998, Math.max(0.002, n));
    const rawTime = Math.round(event.timeStamp);
    const t = last ? Math.max(last.t, rawTime || last.t) : rawTime;
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width) * aspect.current,
      y: clamp((event.clientY - bounds.top) / bounds.height),
      t,
      p: event.pointerType === "pen" ? event.pressure : undefined
    };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled || request.current) return;
    const native = event.nativeEvent;
    const pointerType = native.pointerType || "mouse";
    if (pointerType === "mouse" && event.button !== 0) return;
    if (isPenEraser(native)) return;

    if (pointerType === "pen") {
      lastPenTimeRef.current = Date.now();
      if (active.current) {
        if (active.current.pointerType !== "touch") return;
        // Preempt an accidental palm/finger touch when the stylus touches down.
        active.current = null;
        redraw();
      }
    } else {
      if (
        pointerType === "touch" &&
        (Date.now() - lastPenTimeRef.current < PEN_PALM_COOLDOWN_MS ||
          isPalmTouch(native))
      )
        return;
      if (active.current) return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    boundsRef.current = bounds;
    inkColorRef.current = getComputedStyle(event.currentTarget).color;
    event.preventDefault();
    if (!strokes.current.length) aspect.current = bounds.width / bounds.height;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some tablet browsers throw InvalidStateError if capture is unavailable.
    }
    active.current = {
      id: event.pointerId,
      pointerType,
      points: [point(native, bounds)],
      drawnCount: 0
    };
    if (recognized || error || value) discardResult();
    setDrawing(true);
    flushActiveSegment();
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const stroke = active.current;
    if (stroke?.id !== event.pointerId) return;
    if (stroke.pointerType === "pen") lastPenTimeRef.current = Date.now();
    const bounds =
      boundsRef.current ?? event.currentTarget.getBoundingClientRect();
    const samples = event.nativeEvent.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event.nativeEvent]) {
      const last = stroke.points.at(-1)!;
      const next = point(sample, bounds, last);
      if (Math.hypot(next.x - last.x, next.y - last.y) >= RENDER_MIN_STEP) {
        stroke.points.push(next);
      }
    }
    flushActiveSegment();
  }

  function finish(event: PointerEvent<HTMLCanvasElement>, keep: boolean) {
    const stroke = active.current;
    if (stroke?.id !== event.pointerId) return;
    if (stroke.pointerType === "pen") lastPenTimeRef.current = Date.now();
    const shouldKeep =
      keep || (stroke.pointerType === "pen" && stroke.points.length > 1);
    if (shouldKeep) {
      if (keep) move(event);
      strokes.current.push(stroke.points);
      if (recognized || error || value) discardResult();
    }
    active.current = null;
    setDrawing(false);
    setInk(strokes.current.length > 0);
    setCanRecognize(strokes.current.some((item) => item.length > 1));
    if (!shouldKeep) redraw();
  }

  function discardResult() {
    setRecognized(false);
    setError(null);
    onChange("");
  }

  function editInk(clear: boolean) {
    if (clear) strokes.current = [];
    else strokes.current.pop();
    discardResult();
    syncInk();
  }

  function switchMode() {
    if (request.current) {
      request.current.abort();
      request.current = null;
      onRecognitionChange(questionId, false);
      setLoading(false);
    }
    setKeyMode((mode) => !mode);
  }

  async function recognize() {
    if (!canRecognize || disabled || active.current || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    onRecognitionChange(questionId, true);
    setLoading(true);
    setError(null);
    try {
      const payload = strokes.current.map(downsampleForRecognize);
      const result = await api.learning.recognizeHandwriting(
        runId,
        questionId,
        { strokes: payload },
        { signal: controller.signal }
      );
      if (request.current !== controller || controller.signal.aborted) return;
      const answer = result.text.trim().replace(/[\r\n]+/g, " ");
      if (!answer || answer.length > 200) {
        setError("empty");
        return;
      }
      setRecognized(true);
      onChange(answer);
    } catch {
      if (!controller.signal.aborted && request.current === controller)
        setError("failed");
    } finally {
      if (request.current === controller && !controller.signal.aborted) {
        request.current = null;
        onRecognitionChange(questionId, false);
        setLoading(false);
      }
    }
  }

  const showInput = !showBoard || recognized || Boolean(value);
  const showResult = showBoard && recognized;
  return (
    <div className="grid w-full gap-3">
      <div className="flex select-none flex-wrap items-center justify-between gap-2 [-webkit-touch-callout:none]">
        {hasHandwriting ? (
          <span className="px-1 text-sm font-medium text-foreground-muted">
            {text("webTask:practice_answer")}
          </span>
        ) : (
          <label
            htmlFor={answerId}
            className="px-1 text-sm font-medium text-foreground-muted"
          >
            {text("webTask:practice_answer")}
          </label>
        )}
        {hasHandwriting && (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            className="ml-auto"
            disabled={disabled || drawing}
            onClick={switchMode}
          >
            {text(
              keyMode
                ? "webTask:handwriting_use_ink"
                : "webTask:handwriting_use_keyboard"
            )}
          </Button>
        )}
      </div>
      {showBoard && (
        <>
          <div
            className="relative touch-none select-none overflow-hidden rounded-2xl border border-border bg-surface [-webkit-touch-callout:none]"
            aria-busy={loading}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div className="flex justify-end gap-1 px-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="text-foreground-muted hover:text-foreground"
                aria-label={text("webTask:handwriting_undo")}
                title={text("webTask:handwriting_undo")}
                disabled={disabled || drawing || loading || !ink}
                onClick={() => editInk(false)}
              >
                <RotateCcw className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="text-foreground-muted hover:text-foreground"
                aria-label={text("webTask:handwriting_clear")}
                title={text("webTask:handwriting_clear")}
                disabled={disabled || drawing || loading || !ink}
                onClick={() => editInk(true)}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
            <div className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-3/4 border-t border-dashed border-border"
              />
              {!ink && !drawing && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-foreground-subtle"
                >
                  {text("webTask:write_answer_here")}
                </span>
              )}
              <canvas
                ref={board}
                role="img"
                aria-label={text("webTask:handwriting_board")}
                className="relative block h-44 w-full touch-none cursor-crosshair select-none text-foreground sm:h-48"
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={(event) => finish(event, true)}
                onPointerCancel={(event) => finish(event, false)}
                onLostPointerCapture={(event) => finish(event, false)}
              />
            </div>
          </div>
          <div className="flex select-none flex-wrap items-center justify-between gap-2 [-webkit-touch-callout:none]">
            <p className="text-xs text-foreground-muted">
              {text("webTask:handwriting_cloud")}
            </p>
            <Button
              className="ml-auto"
              type="button"
              variant="outline"
              size="compact"
              disabled={disabled || drawing || loading || !canRecognize}
              onClick={() => void recognize()}
            >
              {text(
                loading
                  ? "webTask:handwriting_recognizing"
                  : "webTask:handwriting_recognize"
              )}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {text(
                error === "empty"
                  ? "webTask:handwriting_empty_result"
                  : "webTask:handwriting_failed"
              )}
            </p>
          )}
        </>
      )}
      {showInput && (
        <div className="grid gap-2">
          {hasHandwriting && (
            <label htmlFor={answerId} className="text-sm font-medium">
              {text(
                showResult
                  ? "webTask:handwriting_result"
                  : "webTask:english_spelling"
              )}
            </label>
          )}
          <Input
            id={answerId}
            aria-label={
              hasHandwriting ? undefined : text("webTask:english_spelling")
            }
            className={
              !showBoard
                ? "font-[family-name:var(--tsz-font-words)] min-h-20 rounded-2xl px-4 text-lg sm:px-6 sm:text-2xl"
                : undefined
            }
            placeholder={
              !showBoard
                ? text("webTask:enter_the_english_spelling")
                : undefined
            }
            value={value}
            onFocus={() => {
              if (!handwritingAvailable) setKeyMode(true);
            }}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled || loading || drawing}
            aria-describedby={showResult ? `${answerId}-hint` : undefined}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={200}
            type="text"
          />
          {showResult && (
            <p
              id={`${answerId}-hint`}
              className="text-xs text-foreground-muted"
            >
              {text("webTask:handwriting_confirm_result")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
