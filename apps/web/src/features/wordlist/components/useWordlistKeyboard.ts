import { useEffect, useState } from "react";

// Only the mobile action bar is fixed. Ignore pinch zoom and small changes
// from the browser's address bar while a field is focused.
function keyboardVisible(viewport: VisualViewport) {
  return (
    window.innerWidth < 640 &&
    viewport.scale === 1 &&
    window.innerHeight - viewport.height >= 120
  );
}

// Reserve the header, input and their spacing. Very short viewports can
// scroll the list independently without pushing the input above the header.
export function candidateListHeight(height: number) {
  return Math.min(256, Math.max(108, height - 140));
}

export function revealWordInput(input: HTMLInputElement) {
  const viewport = window.visualViewport;
  if (
    !viewport ||
    document.activeElement !== input ||
    !keyboardVisible(viewport)
  )
    return;
  const rect = input.getBoundingClientRect();
  const top = Math.max(64, viewport.offsetTop) + 12;
  const bottom = viewport.offsetTop + viewport.height - 12;
  const delta = Math.min(
    rect.top - top,
    Math.max(0, rect.bottom + 8 + candidateListHeight(viewport.height) - bottom)
  );
  if (Math.abs(delta) >= 1)
    window.scrollBy({ top: delta, behavior: "instant" });
}

export function useWordlistKeyboard(mode: "editor" | "dialog" | false) {
  const [area, setArea] = useState<{ height: number; top: number } | null>(
    null
  );
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!mode || !viewport) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const input = document.activeElement;
        if (
          !keyboardVisible(viewport) ||
          (mode === "editor" &&
            (!input?.matches("input, textarea") || input.closest("dialog")))
        ) {
          setArea(null);
          return;
        }
        const height = viewport.height;
        const top = mode === "dialog" ? viewport.offsetTop : 0;
        setArea((previous) =>
          previous?.height === height && previous.top === top
            ? previous
            : { height, top }
        );
      });
    };
    update();
    viewport.addEventListener("resize", update);
    if (mode === "dialog") viewport.addEventListener("scroll", update);
    else {
      document.addEventListener("focusin", update);
      document.addEventListener("focusout", update);
    }
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, [mode]);
  return mode ? area : null;
}
