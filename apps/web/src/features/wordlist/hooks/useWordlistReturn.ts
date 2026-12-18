import { useEffect, useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUserStore } from "@/stores/user";
import { wordListKeys } from "./useWordLists";

// Keep transient filters out of URLs and storage. The user cache is removed
// by Providers on account changes. Only the originating surface can resume.
export function useWordlistReturn<T>(surface: string) {
  const client = useQueryClient();
  const userId = useUserStore((s) => s.user?.id);
  const key = [...wordListKeys.mine(userId), "return", surface];
  const [saved] = useState(() =>
    client.getQueryData<{ value: T; scroll: number; focus: string }>(key)
  );

  function save(value: T, focus: string) {
    client.setQueryData(key, { value, scroll: window.scrollY, focus });
  }
  return { saved, save };
}
export function useRestoreWordlistFocus(
  saved: { scroll: number; focus: string } | undefined,
  ready: boolean
) {
  const restored = useRef(false);
  useEffect(() => {
    if (!saved || !ready || restored.current) return;
    restored.current = true;
    const target = Array.from(
      document.querySelectorAll<HTMLElement>("[data-wordlist-return]")
    ).find((el) => el.dataset.wordlistReturn === saved.focus);
    target?.focus({ preventScroll: true });
    if (saved.scroll) window.scrollTo(0, saved.scroll);
  }, [ready, saved]);
}
