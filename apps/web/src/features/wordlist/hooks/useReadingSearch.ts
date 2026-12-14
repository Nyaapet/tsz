import { useEffect, useRef } from "react";

// 转屏和软键盘改变可见高度时，仅将仍在输入的搜索框移回可见范围。
export function useReadingSearch() {
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let frame = 0;
    const viewport = window.visualViewport;
    const cancel = () => cancelAnimationFrame(frame);
    const reveal = () => {
      const input = search.current;
      if (
        !input ||
        input !== document.activeElement ||
        (viewport && viewport.scale !== 1)
      )
        return;
      const rect = input.getBoundingClientRect();
      const top = Math.max(64, viewport?.offsetTop ?? 0) + 8;
      const bottom = viewport
        ? viewport.offsetTop + viewport.height - 8
        : window.innerHeight - 8;
      if (bottom - top < rect.height) return;
      const delta =
        rect.top < top ? rect.top - top : Math.max(0, rect.bottom - bottom);
      if (Math.abs(delta) >= 1)
        window.scrollBy({ top: delta, behavior: "instant" });
    };
    const schedule = () => {
      cancel();
      if (search.current === document.activeElement)
        frame = requestAnimationFrame(reveal);
    };
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    window.addEventListener("touchmove", cancel, { passive: true });
    window.addEventListener("wheel", cancel, { passive: true });
    return () => {
      cancel();
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      window.removeEventListener("touchmove", cancel);
      window.removeEventListener("wheel", cancel);
    };
  }, []);
  return search;
}
