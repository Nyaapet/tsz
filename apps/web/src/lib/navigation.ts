export const navigationStart = "tsz:navigation-start";

export function startNavigation(url: string) {
  const target = new URL(url, window.location.href);
  const path = target.pathname + "?" + target.searchParams.toString();
  window.dispatchEvent(new CustomEvent(navigationStart, { detail: path }));
}
