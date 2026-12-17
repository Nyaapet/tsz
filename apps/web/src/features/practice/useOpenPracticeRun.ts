import { useEffect, useEffectEvent, useRef } from "react";
import { useRouter } from "next/navigation";
import { hasPracticeDocumentPolicy } from "@/lib/site";

export function useOpenPracticeRun(onReturn: () => void) {
  const router = useRouter();
  const leaving = useRef(false);
  const restore = useEffectEvent((event: PageTransitionEvent) => {
    // BFCache restores the old form with its submitted operation still in memory.
    if (!event.persisted || !leaving.current) return;
    leaving.current = false;
    onReturn();
  });
  useEffect(() => {
    if (!hasPracticeDocumentPolicy()) return;
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  return (
    href: `/student/${"practice" | "follow-along"}/${string}`,
    clearProtection?: () => void
  ) => {
    if (!hasPracticeDocumentPolicy()) return router.push(href);
    // Skip the App Router payload immediately before the mandatory document load.
    clearProtection?.();
    leaving.current = true;
    location.assign(href);
  };
}
