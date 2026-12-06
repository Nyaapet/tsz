import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HandwritingAnswerField } from "./HandwritingAnswerField";

vi.mock("@/i18n/client", () => ({
  useWebText: () => (key: string) => key
}));

vi.mock("@/lib/request", () => ({
  api: {
    learning: {
      recognizeHandwriting: vi.fn()
    }
  }
}));

function makePointerEvent(
  type: string,
  props: {
    pointerId: number;
    pointerType: "pen" | "touch" | "mouse";
    clientX: number;
    clientY: number;
    button?: number;
    buttons?: number;
    width?: number;
    height?: number;
    pressure?: number;
  }
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: props.clientX,
    clientY: props.clientY,
    button: props.button ?? 0,
    buttons: props.buttons ?? 1
  });
  Object.defineProperties(event, {
    pointerId: { value: props.pointerId },
    pointerType: { value: props.pointerType },
    width: { value: props.width ?? 1 },
    height: { value: props.height ?? 1 },
    pressure: { value: props.pressure ?? 0.5 }
  });
  return event;
}

describe("HandwritingAnswerField stylus support", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function setup() {
    render(
      <HandwritingAnswerField
        runId="run-1"
        questionId="q-1"
        value=""
        disabled={false}
        handwritingAvailable
        onChange={vi.fn()}
        onRecognitionChange={vi.fn()}
      />
    );
    const canvas = screen.getByRole("img", {
      name: "webTask:handwriting_board"
    }) as HTMLCanvasElement;
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 200)
    );
    canvas.setPointerCapture = vi.fn();
    return {
      canvas,
      recognizeButton: () =>
        screen.getByRole("button", { name: "webTask:handwriting_recognize" })
    };
  }

  it("preempts an active touch stroke when a stylus touches down and allows touch again after cooldown", () => {
    let now = 10_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const { canvas, recognizeButton } = setup();

    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 1,
        pointerType: "touch",
        clientX: 10,
        clientY: 10
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 2,
        pointerType: "pen",
        clientX: 20,
        clientY: 20
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointermove", {
        pointerId: 2,
        pointerType: "pen",
        clientX: 80,
        clientY: 20
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointerup", {
        pointerId: 2,
        pointerType: "pen",
        clientX: 80,
        clientY: 20
      })
    );

    expect(recognizeButton()).toBeEnabled();

    // Clear and verify touch is ignored within the pen cooldown window.
    fireEvent.click(
      screen.getByRole("button", { name: "webTask:handwriting_clear" })
    );
    expect(recognizeButton()).toBeDisabled();

    now += 300;
    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 3,
        pointerType: "touch",
        clientX: 10,
        clientY: 10
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointermove", {
        pointerId: 3,
        pointerType: "touch",
        clientX: 90,
        clientY: 10
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointerup", {
        pointerId: 3,
        pointerType: "touch",
        clientX: 90,
        clientY: 10
      })
    );
    expect(recognizeButton()).toBeDisabled();

    // After the cooldown expires, normal finger touch (including ~40px fingertip size) works again.
    now += 1000;
    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 4,
        pointerType: "touch",
        clientX: 10,
        clientY: 10,
        width: 40,
        height: 40
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointermove", {
        pointerId: 4,
        pointerType: "touch",
        clientX: 90,
        clientY: 10,
        width: 40,
        height: 40
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointerup", {
        pointerId: 4,
        pointerType: "touch",
        clientX: 90,
        clientY: 10
      })
    );

    expect(recognizeButton()).toBeEnabled();
  });

  it("ignores large palm touch contacts and pen eraser buttons", () => {
    const { canvas, recognizeButton } = setup();

    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 1,
        pointerType: "touch",
        clientX: 10,
        clientY: 10,
        width: 80,
        height: 80
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointermove", {
        pointerId: 1,
        pointerType: "touch",
        clientX: 100,
        clientY: 10,
        width: 80,
        height: 80
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointerup", {
        pointerId: 1,
        pointerType: "touch",
        clientX: 100,
        clientY: 10
      })
    );
    expect(recognizeButton()).toBeDisabled();

    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 2,
        pointerType: "pen",
        clientX: 20,
        clientY: 20,
        button: 5,
        buttons: 32
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointermove", {
        pointerId: 2,
        pointerType: "pen",
        clientX: 100,
        clientY: 20,
        button: 5,
        buttons: 32
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointerup", {
        pointerId: 2,
        pointerType: "pen",
        clientX: 100,
        clientY: 20
      })
    );
    expect(recognizeButton()).toBeDisabled();
  });

  it("preserves a multi-point pen stroke on pointercancel to avoid mid-stroke drops", () => {
    const { canvas, recognizeButton } = setup();

    fireEvent(
      canvas,
      makePointerEvent("pointerdown", {
        pointerId: 10,
        pointerType: "pen",
        clientX: 20,
        clientY: 20
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointermove", {
        pointerId: 10,
        pointerType: "pen",
        clientX: 120,
        clientY: 40
      })
    );
    fireEvent(
      canvas,
      makePointerEvent("pointercancel", {
        pointerId: 10,
        pointerType: "pen",
        clientX: 120,
        clientY: 40
      })
    );

    expect(recognizeButton()).toBeEnabled();
  });

  it("prevents default on native touchstart and touchmove to block tablet browser gestures", () => {
    const { canvas } = setup();

    const startEvent = new Event("touchstart", {
      bubbles: true,
      cancelable: true
    });
    const moveEvent = new Event("touchmove", {
      bubbles: true,
      cancelable: true
    });
    canvas.dispatchEvent(startEvent);
    canvas.dispatchEvent(moveEvent);

    expect(startEvent.defaultPrevented).toBe(true);
    expect(moveEvent.defaultPrevented).toBe(true);
  });
});
