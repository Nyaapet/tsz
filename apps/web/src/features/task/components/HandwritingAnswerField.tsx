"use client";

import { useReloadProtection } from "@tsz/shared/recovery";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent
} from "react";
import { flushSync } from "react-dom";
import { Check, Keyboard, PenLine, RotateCcw, Trash2, X } from "lucide-react";
import { Button } from "@tsz/ui/components/button";
import { Input } from "@tsz/ui/components/input";
import { cn } from "@tsz/ui/lib/cn";
import type { LearningQuestion, RecognizeHandwriting } from "@tsz/types";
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

export interface SpellingInputState {
  working: boolean;
  blocked: boolean;
  dirty: boolean;
}

export function HandwritingAnswerField({
  runId,
  questionId,
  value,
  feedback,
  disabled,
  handwritingAvailable,
  preferKeyboard = false,
  onModeChange,
  onChange,
  onStateChange
}: {
  runId: string;
  questionId: string;
  value: string;
  feedback?: LearningQuestion["feedback"];
  disabled: boolean;
  handwritingAvailable: boolean;
  preferKeyboard?: boolean;
  onModeChange?: (keyboard: boolean) => void;
  onChange: (answer: string) => void;
  onStateChange: (questionId: string, state: SpellingInputState | null) => void;
}) {
  const text = useWebText(webTask);
  const answerId = useId();
  const graded = feedback !== undefined;
  const unsure = feedback?.submitted_answer === "不确定";
  const verdict = feedback && !unsure ? feedback.is_correct : null;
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
  const input = useRef<HTMLInputElement>(null);
  const [keyMode, setKeyMode] = useState(preferKeyboard);
  useLayoutEffect(() => {
    const field = input.current;
    if (disabled || !field || window.matchMedia?.("(pointer: coarse)").matches)
      return;
    const focus = () => {
      if (
        document.activeElement === document.body &&
        !document.querySelector('dialog[open], [aria-modal="true"]')
      ) {
        field.focus({ preventScroll: true });
      }
    };
    // A resumed question can load before the interface locale is ready.
    const boundary = field.closest("[inert]");
    if (!boundary) return focus();
    const observer = new MutationObserver(() => {
      if (boundary.hasAttribute("inert")) return;
      observer.disconnect();
      focus();
    });
    observer.observe(boundary, { attributeFilter: ["inert"] });
    return () => observer.disconnect();
  }, [disabled]);
  const [ink, setInk] = useState(false);
  const [canRecognize, setCanRecognize] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [loading, setLoading] = useState(false);
  const hasHandwriting = handwritingAvailable || drawing;
  const showBoard = drawing || (handwritingAvailable && !keyMode);
  const [recognized, setRecognized] = useState(false);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [error, setError] = useState<"failed" | "empty" | "unavailable" | null>(
    null
  );
  const [wasAvailable, setWasAvailable] = useState(handwritingAvailable);
  const autoValue = useRef<string | null>(null);
  const revision = useRef(0);
  const pendingInk = ink && !recognized;
  const working = drawing || loading;
  const blocked =
    working || needsConfirmation || (showBoard && (pendingInk || !!candidate));
  const dirty =
    !graded && (working || pendingInk || needsConfirmation || !!candidate);
  useReloadProtection("handwriting-answer", dirty ? "dirty" : "clean");

  if (wasAvailable !== handwritingAvailable) {
    setWasAvailable(handwritingAvailable);
    if (!handwritingAvailable && !keyMode) {
      setKeyMode(true);
      setLoading(false);
      setCandidate(null);
      setError("unavailable");
      if (value && (working || pendingInk || candidate))
        setNeedsConfirmation(true);
    }
  }
  useLayoutEffect(() => {
    onStateChange(questionId, { working, blocked, dirty });
  }, [questionId, working, blocked, dirty, onStateChange]);
  useLayoutEffect(
    () => () => onStateChange(questionId, null),
    [onStateChange, questionId]
  );
  useLayoutEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [questionId, handwritingAvailable]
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
    if (graded || disabled || request.current) return;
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

  function finish(
    event: PointerEvent<HTMLCanvasElement>,
    keep: boolean,
    time: number
  ) {
    const stroke = active.current;
    if (stroke?.id !== event.pointerId) return;
    if (stroke.pointerType === "pen") lastPenTimeRef.current = time;
    const shouldKeep =
      keep || (stroke.pointerType === "pen" && stroke.points.length > 1);
    if (shouldKeep) {
      if (keep) move(event);
      strokes.current.push(stroke.points);
      invalidateInk();
    }
    active.current = null;
    setDrawing(false);
    setInk(strokes.current.length > 0);
    setCanRecognize(strokes.current.some((item) => item.length > 1));
    if (!shouldKeep) redraw();
  }

  // The board owns strokes, never the learner's typed answer.
  function invalidateInk() {
    revision.current++;
    setRecognized(false);
    setCandidate(null);
    setError(null);
  }

  function editInk(clear: boolean) {
    if (clear) strokes.current = [];
    else strokes.current.pop();
    invalidateInk();
    syncInk();
  }

  function switchToKeyboard() {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setCandidate(null);
    onModeChange?.(true);
    // iOS 只允许在当前用户手势内唤起软键盘。
    flushSync(() => setKeyMode(true));
    input.current?.focus({ preventScroll: true });
  }

  function switchMode() {
    if (!keyMode) return switchToKeyboard();
    input.current?.blur();
    onModeChange?.(false);
    setError(null);
    setKeyMode(false);
  }

  function keepText() {
    autoValue.current = null;
    setNeedsConfirmation(false);
    setError(null);
    switchToKeyboard();
  }

  function adopt(answer: string) {
    setRecognized(true);
    setCandidate(null);
    setNeedsConfirmation(false);
    if (value !== answer) {
      autoValue.current = answer;
      onChange(answer);
    }
  }

  async function recognize() {
    if (!canRecognize || disabled || active.current || request.current) return;
    const controller = new AbortController();
    const version = revision.current;
    request.current = controller;
    setLoading(true);
    setCandidate(null);
    setError(null);
    try {
      const payload = strokes.current.map(downsampleForRecognize);
      const result = await api.learning.recognizeHandwriting(
        runId,
        questionId,
        { strokes: payload },
        { signal: controller.signal }
      );
      if (request.current !== controller || version !== revision.current)
        return;
      const answer = result.text.trim().replace(/[\r\n]+/g, " ");
      if (!answer || answer.length > 200) {
        setError("empty");
        setNeedsConfirmation(!!value);
        return;
      }
      if (value && value !== answer && value !== autoValue.current)
        setCandidate(answer);
      else adopt(answer);
    } catch {
      if (request.current === controller && version === revision.current) {
        setError("failed");
        setNeedsConfirmation(!!value);
      }
    } finally {
      if (request.current === controller && !controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  const showInput = !showBoard || recognized || Boolean(value);
  const showResult =
    showBoard && recognized && !needsConfirmation && !candidate;
  return (
    <div
      className="grid w-full min-w-0 gap-2 sm:gap-3 group-data-compact/spell:gap-1"
      data-drawing={drawing ? "" : undefined}
    >
      <div className="flex min-h-11 select-none flex-wrap items-center justify-between gap-2 [-webkit-touch-callout:none]">
        {hasHandwriting ? (
          <span
            className={
              showBoard && !graded
                ? "sr-only sm:not-sr-only sm:text-sm sm:font-medium sm:text-foreground-muted"
                : "px-1 text-sm font-medium text-foreground-muted"
            }
          >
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
        {graded && (
          <span
            role={feedback ? undefined : "status"}
            className={cn(
              "inline-flex items-center gap-1.5 text-sm font-semibold",
              verdict === null
                ? "text-foreground-muted"
                : verdict
                  ? "text-success"
                  : "text-danger"
            )}
          >
            {verdict === true && (
              <Check aria-hidden className="size-5" strokeWidth={2.6} />
            )}
            {verdict === false && (
              <X aria-hidden className="size-5" strokeWidth={2.6} />
            )}
            {text(
              !feedback
                ? "webTask:saved_no_details"
                : unsure
                  ? "webTask:not_sure"
                  : verdict
                    ? "webTask:correct_2"
                    : "webTask:incorrect"
            )}
          </span>
        )}
        {showBoard && !graded && (
          <div className="flex flex-wrap items-center gap-1 group-data-compact/spell:hidden sm:ml-auto">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="touch-target text-foreground-muted hover:text-foreground"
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
              className="touch-target text-foreground-muted hover:text-foreground"
              aria-label={text("webTask:handwriting_clear")}
              title={text("webTask:handwriting_clear")}
              disabled={disabled || drawing || loading || !ink}
              onClick={() => editInk(true)}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
            <Button
              className="touch-target"
              type="button"
              variant="outline"
              size="compact"
              disabled={disabled || drawing || loading || !canRecognize}
              aria-label={text(
                loading
                  ? "webTask:handwriting_recognizing"
                  : "webTask:handwriting_recognize"
              )}
              onClick={() => void recognize()}
            >
              {loading ? (
                text("webTask:handwriting_recognizing")
              ) : (
                <>
                  <span className="sm:hidden">
                    {text("webTask:handwriting_recognize_short")}
                  </span>
                  <span className="hidden sm:inline">
                    {text("webTask:handwriting_recognize")}
                  </span>
                </>
              )}
            </Button>
          </div>
        )}
        {hasHandwriting && !graded && (
          <Button
            type="button"
            variant="secondary"
            size="compact"
            className={
              showBoard
                ? "touch-target ml-auto group-data-compact/spell:hidden sm:ml-0"
                : "touch-target ml-auto"
            }
            disabled={disabled || drawing}
            onClick={switchMode}
          >
            {keyMode ? (
              <PenLine className="size-4" aria-hidden />
            ) : (
              <Keyboard className="size-4" aria-hidden />
            )}
            {keyMode ? (
              text("webTask:handwriting_use_ink")
            ) : (
              <span className="max-[420px]:sr-only">
                {text("webTask:handwriting_use_keyboard")}
              </span>
            )}
          </Button>
        )}
        {showBoard && showInput && !graded && (
          <Button
            type="button"
            size="compact"
            variant="secondary"
            className="touch-target hidden group-data-compact/spell:inline-flex"
            onClick={() => input.current?.blur()}
          >
            <PenLine className="size-4" aria-hidden />
            {text("webTask:back_to_board")}
          </Button>
        )}
      </div>
      {showBoard && (
        <>
          <div
            className={cn(
              "group-data-compact/spell:hidden relative select-none overflow-hidden rounded-2xl border border-border bg-surface [-webkit-touch-callout:none]",
              graded ? "pointer-events-none" : "touch-none",
              verdict === true && "border-success",
              verdict === false && "border-danger/60"
            )}
            aria-busy={loading}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-3/4 border-t border-dashed border-border"
              />
              {!ink && !drawing && !graded && (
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
                className="relative block h-36 w-full touch-none cursor-crosshair select-none text-foreground sm:h-48"
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={(event) => finish(event, true, Date.now())}
                onPointerCancel={(event) => finish(event, false, Date.now())}
                onLostPointerCapture={(event) =>
                  finish(event, false, Date.now())
                }
              />
            </div>
          </div>
          {!graded && ink && !canRecognize && !drawing && (
            <p className="text-sm text-foreground-muted">
              {text("webTask:ink_too_short")}
            </p>
          )}
        </>
      )}
      {!graded && error && (
        <p role="alert" className="text-sm text-danger">
          {text(
            error === "unavailable"
              ? "webTask:ink_unavailable"
              : error === "empty"
                ? "webTask:handwriting_empty_result"
                : "webTask:handwriting_failed"
          )}
        </p>
      )}
      {showInput && (
        <div
          className={
            showBoard && !candidate && !needsConfirmation
              ? "flex min-w-0 items-center gap-2 sm:grid"
              : "grid gap-2"
          }
        >
          {hasHandwriting && (
            <label
              htmlFor={answerId}
              className={
                showBoard || needsConfirmation
                  ? "shrink-0 text-sm font-medium"
                  : "sr-only"
              }
            >
              {text(
                showResult
                  ? "webTask:handwriting_result"
                  : (showBoard && pendingInk) || needsConfirmation
                    ? "webTask:kept_text"
                    : "webTask:english_spelling"
              )}
            </label>
          )}
          <Input
            ref={input}
            data-spelling-input=""
            id={answerId}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.repeat ||
                  event.nativeEvent.isComposing ||
                  event.nativeEvent.keyCode === 229 ||
                  event.altKey ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey)
              )
                event.preventDefault();
            }}
            aria-label={
              hasHandwriting ? undefined : text("webTask:english_spelling")
            }
            className={cn(
              !showBoard
                ? "font-[family-name:var(--tsz-font-words)] min-h-16 rounded-2xl px-4 text-xl sm:min-h-20 sm:px-6 sm:text-2xl group-data-compact/spell:min-h-12"
                : "min-h-11 text-base",
              verdict === true &&
                "border-success bg-success-muted ring-1 ring-success",
              verdict === false &&
                "border-danger/60 bg-danger-muted ring-1 ring-danger/60"
            )}
            readOnly={graded}
            tabIndex={graded ? -1 : undefined}
            placeholder={
              !showBoard && !graded
                ? text("webTask:enter_the_english_spelling")
                : undefined
            }
            value={value}
            onFocus={() => {
              if (!graded && !handwritingAvailable) setKeyMode(true);
            }}
            onChange={(event) => {
              if (graded) return;
              autoValue.current = null;
              setCandidate(null);
              setError(null);
              setNeedsConfirmation(false);
              if (showBoard && !recognized) {
                setKeyMode(true);
                onModeChange?.(true);
              }
              onChange(event.target.value);
            }}
            disabled={!graded && (disabled || loading || drawing)}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={200}
            type="text"
          />
          {!graded &&
            (candidate ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span role="status" className="w-full wrap-anywhere">
                  {text("webTask:handwriting_result")}：
                  <strong lang="en">{candidate}</strong>
                </span>
                <Button
                  type="button"
                  className="touch-target"
                  disabled={disabled}
                  onClick={() => adopt(candidate)}
                >
                  {text("webTask:adopt_ink")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="touch-target"
                  disabled={disabled}
                  onClick={keepText}
                >
                  {text("webTask:keep_input")}
                </Button>
              </div>
            ) : (
              needsConfirmation && (
                <Button
                  type="button"
                  variant="outline"
                  className="touch-target"
                  disabled={disabled || working}
                  onClick={keepText}
                >
                  {text("webTask:confirm_kept_text")}
                </Button>
              )
            ))}
        </div>
      )}
    </div>
  );
}
