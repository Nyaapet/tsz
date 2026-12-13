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

it("清理旧复习的待提交请求，保留其他站点设置", () => {
  const pendingKeys = [
    "tsz:review-pending:student-a:start",
    "tsz:review-pending:student-b:answer:session"
  ];
  const otherKey = "tsz:review-pending-unrelated";
  for (const key of pendingKeys) localStorage.setItem(key, "pending");
  localStorage.setItem(otherKey, "keep");

  try {
    render(
      <Providers initialLocale="zh-Hans">
        <main>学习首页</main>
      </Providers>
    );

    for (const key of pendingKeys) expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem(otherKey)).toBe("keep");
  } finally {
    for (const key of [...pendingKeys, otherKey]) localStorage.removeItem(key);
  }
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
