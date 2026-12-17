import { useLayoutEffect, type RefObject } from "react";

// Safari can pan the visual viewport without changing the document scroll offset.
export function useSpellingViewport(
  area: RefObject<HTMLDivElement | null>,
  questionId: string | undefined
) {
  useLayoutEffect(() => {
    const root = area.current;
    if (!root || !questionId) return;
    const viewport = window.visualViewport;
    if (window.scrollY > 0 && (!viewport || viewport.scale === 1)) {
      window.scrollTo(0, 0);
    }
    const nav = root.closest("main")?.previousElementSibling?.firstElementChild;
    let frame = 0;
    let wasEditing = false;
    const align = () => {
      const input = root.querySelector<HTMLInputElement>(
        "[data-spelling-input]"
      );
      const editing = !!input && document.activeElement === input;
      const offset = viewport?.offsetTop ?? 0;
      const height = viewport?.height ?? window.innerHeight;
      if (root.querySelector("[data-drawing]")) return;
      const zoomed = viewport && viewport.scale !== 1;
      const compact =
        !zoomed &&
        editing &&
        (window.innerHeight - height > 100 || height < 540);
      root.toggleAttribute("data-compact", compact);
      if (zoomed) return;
      const top =
        Math.max(offset, nav?.getBoundingClientRect().bottom ?? 0) + 6;
      const bottom = offset + height - 8;
      const header = root.querySelector("header")?.getBoundingClientRect();
      const title = root.querySelector("h1")?.getBoundingClientRect();
      const actions = root
        .querySelector("[data-spelling-actions]")
        ?.getBoundingClientRect();
      if (!header || !title || !actions || !actions.height) return;
      const fits = (y: number) => actions.bottom - y <= bottom - top;
      const field = input?.getBoundingClientRect();
      // A short landscape viewport should start at the question, not at Submit.
      const showingResult = !!field && !!root.querySelector("canvas");
      if (!editing && !wasEditing && !showingResult) return;
      wasEditing = editing;
      if (!editing && !showingResult && !fits(header.top)) return;
      const start = fits(header.top)
        ? header.top
        : fits(title.top)
          ? title.top
          : (field?.top ?? actions.top);
      const delta = Math.min(start - top, Math.max(0, actions.bottom - bottom));
      if (Math.abs(delta) > 1)
        window.scrollBy({ top: delta, behavior: "instant" });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };
    schedule();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(schedule)
        : null;
    observer?.observe(root);
    root.addEventListener("focusin", schedule);
    root.addEventListener("focusout", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      root.removeEventListener("focusin", schedule);
      root.removeEventListener("focusout", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.removeAttribute("data-compact");
    };
  }, [area, questionId]);
}
