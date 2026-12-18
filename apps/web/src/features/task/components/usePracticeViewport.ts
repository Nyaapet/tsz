import { useLayoutEffect, useRef, type RefObject } from "react";

type AnswerInput = HTMLInputElement | HTMLTextAreaElement;
const fieldSelector = "[data-spelling-input], [data-sentence-input]";
const actionsSelector = "[data-spelling-actions], [data-sentence-actions]";

// Keep the clue, editor and actions in the same coordinate system. On iPad
// offsetTop can include scrolling already reflected in getBoundingClientRect.
function visibleArea(
  viewport: VisualViewport | null,
  nav: Element | null | undefined
) {
  const height = viewport?.height ?? window.innerHeight;
  const offset =
    viewport && Number.isFinite(viewport.pageTop)
      ? Math.max(0, viewport.pageTop - window.scrollY)
      : (viewport?.offsetTop ?? 0);
  const top = Math.max(offset, nav?.getBoundingClientRect().bottom ?? 0) + 8;
  const bottom = offset + height - 8;
  return { top, bottom, keyboard: window.innerHeight - height > 100 };
}

export function usePracticeViewport(
  area: RefObject<HTMLElement | null>,
  questionId: string | undefined,
  mode: "spelling" | "sentence"
) {
  const composing = useRef(false);
  useLayoutEffect(() => {
    const root = area.current;
    if (!root || !questionId) return;
    const viewport = window.visualViewport;
    const stage =
      root.closest(".practice-stage") ?? root.querySelector(".practice-stage");
    const nav = root.closest("main")?.previousElementSibling?.firstElementChild;
    const header = stage?.querySelector("header");
    const prompt = root.querySelector(".practice-prompt");
    const action = root.querySelector(".practice-action");
    if (
      mode === "spelling" &&
      window.scrollY > 0 &&
      (!viewport || viewport.scale === 1)
    ) {
      window.scrollTo(0, 0);
    }
    let frame = 0;
    let wasEditing = false;
    let pressing = false;
    let userScrolling = false;
    let releaseTimer = 0;

    const align = () => {
      if (pressing || root.querySelector("[data-drawing]")) return;
      const input = root.querySelector<AnswerInput>(fieldSelector);
      const editing =
        !!input &&
        !input.readOnly &&
        !input.disabled &&
        document.activeElement === input;
      const zoomed = viewport && viewport.scale !== 1;
      const { top, bottom, keyboard } = visibleArea(viewport, nav);
      const compact = !zoomed && editing && keyboard;
      root.toggleAttribute("data-compact", compact);
      if (compact) {
        root.style.setProperty(
          "--practice-room",
          Math.max(0, bottom - top) + "px"
        );
        // The editor grows when rewriting a sentence or showing a warning.
        const answerHeight = action?.getBoundingClientRect().height;
        if (answerHeight)
          root.style.setProperty("--answer-height", answerHeight + "px");
      } else {
        root.style.removeProperty("--practice-room");
        root.style.removeProperty("--answer-height");
      }
      if (zoomed || (!editing && !wasEditing)) return;

      // Restore only a clipped heading on close. Never pan to an unfocused
      // draft, especially when switching back to the handwriting canvas.
      const restore = wasEditing && !keyboard;
      wasEditing = keyboard && (editing || wasEditing);
      if (!compact || !input) {
        if (restore && header) {
          const box = header.getBoundingClientRect();
          const delta = box.top - top;
          if (box.height && delta < -1)
            window.scrollBy({ top: delta, behavior: "instant" });
        }
        return;
      }

      const actions = root
        .querySelector(actionsSelector)
        ?.getBoundingClientRect();
      if (!actions?.height) return;
      const field = input.getBoundingClientRect();
      const promptBox = prompt?.getBoundingClientRect();
      const clue = root
        .querySelector("[data-practice-clue]")
        ?.getBoundingClientRect();
      // Preserve as much of the prompt as fits, always keeping the editor
      // and actions visible. Long prompts have their own scrollable area.
      const end = Math.max(actions.bottom, field.bottom);
      const start = [promptBox, clue].find(
        (rect) =>
          rect?.height && end - Math.min(rect.top, field.top) <= bottom - top
      );
      const first = Math.min(start?.top ?? field.top, field.top);
      const delta = Math.min(first - top, Math.max(0, end - bottom));
      if (Math.abs(delta) > 1)
        window.scrollBy({ top: delta, behavior: "instant" });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };
    // WebKit may still pan to the pre-layout caret after the resize. Recover
    // even partial clipping, but never fight a deliberate swipe or wheel scroll.
    const resumeAlignment = () => {
      userScrolling = false;
      schedule();
    };
    const allowScroll = () => {
      userScrolling = true;
    };
    const recoverPan = () => {
      if (pressing || userScrolling || !root.hasAttribute("data-compact"))
        return;
      const field = root.querySelector<AnswerInput>(fieldSelector);
      if (!field || document.activeElement !== field) return;
      const { top } = visibleArea(viewport, nav);
      const promptBox = prompt?.getBoundingClientRect();
      if (
        field.getBoundingClientRect().top < top - 1 ||
        (promptBox?.height && promptBox.top < top - 1)
      )
        schedule();
    };
    const onBlur = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.matches(fieldSelector)
      ) {
        wasEditing ||= visibleArea(viewport, nav).keyboard;
        composing.current = false;
      }
      schedule();
    };
    const onCompositionStart = () => {
      composing.current = true;
    };
    const onCompositionEnd = () => {
      composing.current = false;
      schedule();
    };
    const isAction = (event: MouseEvent) =>
      event.button === 0 &&
      event.target instanceof Element &&
      event.target.closest("button:enabled")?.closest(actionsSelector) &&
      root.hasAttribute("data-compact");
    // Safari can blur the field before click. Don't move the target between
    // press and activation. Only the native click/submit may send an answer.
    const hold = (event: PointerEvent) => {
      if (!isAction(event)) return;
      window.clearTimeout(releaseTimer);
      pressing = true;
    };
    const keepFocus = (event: MouseEvent) => {
      if (
        isAction(event) &&
        !composing.current &&
        document.activeElement?.matches(fieldSelector)
      )
        event.preventDefault();
    };
    const release = () => {
      if (!pressing) return;
      window.clearTimeout(releaseTimer);
      pressing = false;
      schedule();
    };
    const afterPointerUp = () => {
      // A drag off the button can end without a click.
      if (pressing) releaseTimer = window.setTimeout(release, 350);
    };
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(schedule);
    observer?.observe(root);
    if (prompt) observer?.observe(prompt);
    if (action) observer?.observe(action);
    schedule();
    const controller = new AbortController();
    const options = { signal: controller.signal };
    root.addEventListener("focusin", resumeAlignment, options);
    root.addEventListener("touchmove", allowScroll, {
      ...options,
      passive: true
    });
    root.addEventListener("wheel", allowScroll, { ...options, passive: true });
    root.addEventListener("focusout", onBlur, options);
    root.addEventListener("input", resumeAlignment, options);
    root.addEventListener("compositionstart", onCompositionStart, options);
    root.addEventListener("compositionend", onCompositionEnd, options);
    root.addEventListener("pointerdown", hold, options);
    root.addEventListener("mousedown", keepFocus, options);
    root.addEventListener("click", release, { ...options, capture: true });
    window.addEventListener("pointercancel", release, options);
    window.addEventListener("pointerup", afterPointerUp, options);
    window.addEventListener("blur", release, options);
    viewport?.addEventListener("scroll", recoverPan, options);
    window.addEventListener("scroll", recoverPan, options);
    viewport?.addEventListener("resize", resumeAlignment, options);
    window.addEventListener("resize", resumeAlignment, options);
    return () => {
      controller.abort();
      observer?.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(releaseTimer);
      composing.current = false;
      root.removeAttribute("data-compact");
      root.style.removeProperty("--practice-room");
      root.style.removeProperty("--answer-height");
    };
  }, [area, questionId, mode]);
  return composing;
}
