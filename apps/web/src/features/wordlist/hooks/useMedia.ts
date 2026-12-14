import { useCallback, useSyncExternalStore } from "react";

export const compactWordlistQuery = "(max-width: 1023px)";

export function useMedia(query: string) {
  const subscribe = useCallback(
    (callback: () => void) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener("change", callback);
      return () => media?.removeEventListener("change", callback);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false
  );
}
