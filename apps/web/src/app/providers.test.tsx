import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Providers } from "./providers";

vi.mock("@/features/auth/hooks/useSessionRestore", () => ({
  useSessionRestore: () => ({ retry: vi.fn(), retrying: false })
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/student/tasks/new",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("lang=zh-Hans")
}));

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("dark");
});

it("不开偏好设置时也跟随系统从深色切换到浅色", () => {
  vi.stubGlobal("localStorage", { getItem: () => null });
  const systemTheme = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => systemTheme);

  render(
    <Providers initialLocale="zh-Hans">
      <main>创建任务</main>
    </Providers>
  );
  expect(document.documentElement).toHaveClass("dark");

  systemTheme.matches = false;
  systemTheme.dispatchEvent(new Event("change"));

  expect(document.documentElement).not.toHaveClass("dark");
});
