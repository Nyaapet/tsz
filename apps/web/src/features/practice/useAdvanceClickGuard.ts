import { useRef, type MouseEvent } from "react";

// A fast response can put a new live control under the previous pointer.
export function useAdvanceClickGuard() {
  const last = useRef<{ x: number; y: number; time: number } | null>(null);
  function remember(event: MouseEvent) {
    last.current =
      event.detail > 0
        ? { x: event.clientX, y: event.clientY, time: event.timeStamp }
        : null;
  }
  function guard(event: MouseEvent) {
    const previous = last.current;
    if (
      previous &&
      event.detail > 0 &&
      event.timeStamp - previous.time < 400 &&
      Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 12
    ) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    last.current = null;
  }
  return { remember, guard };
}
