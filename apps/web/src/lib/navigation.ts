export const navigationStart = "tsz:navigation-start";

export function startNavigation(url: string) {
  const path = new URL(url, window.location.href).pathname;
  window.dispatchEvent(new CustomEvent(navigationStart, { detail: path }));
}
