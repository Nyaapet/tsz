import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { NavigationProgress } from "./NavigationProgress";
import { startNavigation } from "@/lib/navigation";

let path = "/";
let search = "";
vi.mock("next/navigation", () => ({
  usePathname: () => path,
  useSearchParams: () => new URLSearchParams(search)
}));
it("快速导航不闪烁，慢导航显示进度，提交或取消后清除", () => {
  vi.useFakeTimers();
  try {
    const view = render(<NavigationProgress />);
    const advance = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    act(() => startNavigation("/wordlists"));
    advance(150);
    path = "/wordlists";
    view.rerender(<NavigationProgress />);
    advance(100);
    expect(screen.queryByRole("progressbar")).toBeNull();
    act(() => startNavigation("/student/practice"));
    advance(201);
    expect(screen.getByRole("progressbar")).toBeTruthy();
    act(() => startNavigation("/wordlists"));
    expect(screen.queryByRole("progressbar")).toBeNull();
    act(() => startNavigation("/account/profile"));
    advance(201);
    path = "/account/profile";
    view.rerender(<NavigationProgress />);
    expect(screen.queryByRole("progressbar")).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("同路径搜索翻页显示进度，提交参数后结束，锚点变化不触发", () => {
  vi.useFakeTimers();
  path = "/dictionary";
  search = "q=ice+cream";
  try {
    const view = render(<NavigationProgress />);
    act(() => startNavigation("/dictionary?q=ice%20cream#results"));
    act(() => {
      vi.advanceTimersByTime(201);
    });
    expect(screen.queryByRole("progressbar")).toBeNull();
    act(() => startNavigation("/dictionary?q=ice+cream&page=2"));
    act(() => {
      vi.advanceTimersByTime(201);
    });
    expect(screen.getByRole("progressbar")).toBeVisible();
    search = "q=ice+cream&page=2";
    view.rerender(<NavigationProgress />);
    expect(screen.queryByRole("progressbar")).toBeNull();
  } finally {
    search = "";
    path = "/";
    vi.useRealTimers();
  }
});
