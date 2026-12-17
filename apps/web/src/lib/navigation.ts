import { hasPracticeDocumentPolicy } from "./site";

export const navigationStart = "tsz:navigation-start";

// Avoid fetching the App Router payload immediately before the mandatory reload.
export function openPracticeRun(
  router: { push: (href: string) => void },
  href: `/student/${"practice" | "follow-along"}/${string}`,
  clearProtection?: () => void
) {
  if (!hasPracticeDocumentPolicy()) return router.push(href);
  clearProtection?.();
  location.assign(href);
}

export function startNavigation(url: string) {
  const target = new URL(url, window.location.href);
  const path = target.pathname + "?" + target.searchParams.toString();
  window.dispatchEvent(new CustomEvent(navigationStart, { detail: path }));
}
