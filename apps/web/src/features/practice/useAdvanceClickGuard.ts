import { useRef, type MouseEvent } from "react";

// A fast response can put a new live control under the previous pointer.
export function useAdvanceClickGuard() {
  const last = useRef<{
    x: number;
    y: number;
    time: number;
    questionId?: string;
  } | null>(null);
  function remember(event: MouseEvent, questionId?: string) {
    last.current =
      event.detail > 0
        ? {
            x: event.clientX,
            y: event.clientY,
            time: event.timeStamp,
            questionId
          }
        : null;
  }
  function guard(event: MouseEvent, questionId?: string) {
    const previous = last.current;
    if (
      previous &&
      (!questionId || previous.questionId !== questionId) &&
      event.detail > 0 &&
      event.timeStamp - previous.time < 400 &&
      Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 12
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // An adaptive answer may advance without a Next button. Only guard the
    // transition to a different question, so the same option can be toggled.
    if (questionId) remember(event, questionId);
    else last.current = null;
  }
  return { remember, guard };
}
