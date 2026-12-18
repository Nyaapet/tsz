import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { CheckIns } from "./CheckIns";
import type { CheckInMonth } from "@tsz/types";

vi.mock("@/lib/request", () => ({
  api: { checkIns: { month: vi.fn(), day: vi.fn() } }
}));
const today = {
  date: "2027-01-02",
  answered: 18,
  total: 25,
  status: "in_progress"
} as const;
const rest = {
  date: "2027-01-01",
  answered: 0,
  total: 0,
  status: "rest"
} as const;
const month: CheckInMonth = {
  month: "2027-01",
  business_day: today.date,
  next_day_at: new Date(Date.now() + 86400000).toISOString(),
  first_day: "2026-12-01",
  streak: 7,
  completed_days: 0,
  days: [rest, today]
};
function seed(id: string) {
  useUserStore.setState({
    user: {
      id,
      display_name: id,
      avatar_url: "",
      roles: ["student"],
      active_role: "student"
    }
  });
}
function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={client}>
      <CheckIns />
    </QueryClientProvider>
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  seed("u1");
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.mocked(api.checkIns.month).mockResolvedValue(month);
});
it("shows weighted progress and distinct rest days, opens per-task detail, and retries failed details", async () => {
  vi.mocked(api.checkIns.day)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({
      day: today,
      tasks: [
        { name: "听力", source: "class", answered: 8, total: 10 },
        { name: "翻译", source: "personal", answered: 10, total: 15 }
      ]
    });
  open();
  const day = await screen.findByRole("button", { name: /2027-01-02.*72%/ });
  expect(day).toHaveAttribute("aria-current", "date");
  expect(
    screen.getByRole("button", { name: /2027-01-01.*休息.*100%/ })
  ).toBeEnabled();
  fireEvent.click(day);
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(await dialog.findByRole("button", { name: "重试" }));
  expect(await dialog.findByText("听力")).toBeVisible();
  expect(dialog.getByText("翻译")).toBeVisible();
  expect(dialog.getByText("18 / 25")).toBeVisible();
});
it("navigates within server bounds across years and returns to current month", async () => {
  vi.mocked(api.checkIns.month).mockImplementation(async (requested) =>
    requested ? { ...month, month: requested, days: [] } : month
  );
  open();
  expect(await screen.findByRole("button", { name: "下个月" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "上个月" }));
  expect(await screen.findByText("2026年12月")).toBeVisible();
  expect(screen.getByRole("button", { name: "上个月" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "回到本月" }));
  expect(await screen.findByText("2027年1月")).toBeVisible();
});
it("removes previous account data while a new account retries, never rounding an unfinished day to 100%", async () => {
  vi.mocked(api.checkIns.month)
    .mockResolvedValueOnce(month)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({
      ...month,
      days: [{ ...today, answered: 999, total: 1000 }]
    });
  open();
  await screen.findByRole("button", { name: /2027-01-02.*72%/ });
  act(() => seed("u2"));
  expect(screen.queryByRole("button", { name: /72%/ })).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: "重试" }));
  expect(
    await screen.findByRole("button", { name: /2027-01-02.*99%/ })
  ).toBeVisible();
});
it("retries a clock-skewed rollover when the server still reports yesterday", async () => {
  const previous = {
    ...month,
    next_day_at: new Date(Date.now() + 100).toISOString()
  };
  vi.mocked(api.checkIns.month)
    .mockResolvedValueOnce(previous)
    .mockResolvedValueOnce(previous)
    .mockResolvedValue({
      ...month,
      month: "2027-02",
      business_day: "2027-02-01",
      days: []
    });
  open();
  await waitFor(() => expect(screen.getByText("2027年2月")).toBeVisible(), {
    timeout: 3000
  });
});
it("refreshes the calendar when today's detail includes a newly assigned task", async () => {
  const updated = { ...today, total: 36 };
  vi.mocked(api.checkIns.month)
    .mockResolvedValueOnce(month)
    .mockResolvedValue({ ...month, days: [rest, updated] });
  vi.mocked(api.checkIns.day).mockResolvedValue({
    day: updated,
    tasks: [{ name: "追加任务", source: "class", answered: 18, total: 36 }]
  });
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: /2027-01-02.*72%/ })
  );
  await screen.findByText("追加任务");
  expect(
    await screen.findByRole("button", { name: /2027-01-02.*50%/ })
  ).toBeInTheDocument();
});
it("does not request another role's student calendar", () => {
  const user = useUserStore.getState().user!;
  useUserStore.setState({
    user: { ...user, roles: ["teacher"], active_role: "teacher" }
  });
  open();
  expect(api.checkIns.month).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(/学生/);
});
it("does not reopen the old day detail after a month rollover", async () => {
  const february = {
    ...month,
    month: "2027-02",
    business_day: "2027-02-01",
    days: []
  };
  vi.mocked(api.checkIns.month)
    .mockResolvedValueOnce({
      ...month,
      next_day_at: new Date(Date.now() + 400).toISOString()
    })
    .mockImplementation(async (requested) =>
      requested === month.month
        ? { ...month, business_day: february.business_day }
        : february
    );
  vi.mocked(api.checkIns.day).mockResolvedValue({ day: today, tasks: [] });
  open();
  fireEvent.click(
    await screen.findByRole("button", { name: /2027-01-02.*72%/ })
  );
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  await screen.findByText("2027年2月");
  fireEvent.click(screen.getByRole("button", { name: "上个月" }));
  await screen.findByText("2027年1月");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("keeps today's remaining questions and streak independent of the selected month", async () => {
  vi.mocked(api.checkIns.month).mockImplementation(async (requested) =>
    requested
      ? {
          ...month,
          month: requested,
          completed_days: 10,
          days: [{ ...rest, date: "2026-12-31" }]
        }
      : month
  );
  open();
  expect(
    await screen.findByRole("heading", { name: "今日还差 7 题" })
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "去我的任务" })).toHaveAttribute(
    "href",
    "/student/practice"
  );
  fireEvent.click(screen.getByRole("button", { name: "上个月" }));
  expect(await screen.findByText("已打卡 10 天")).toBeVisible();
  expect(screen.getByText("休息 1 天")).toBeVisible();
  expect(screen.getByText("今天完成后将达到 8 天")).toBeVisible();
  expect(screen.getByText("今日还差 7 题")).toBeVisible();
  expect(screen.getByRole("button", { name: /2026-12-31/ })).toHaveAttribute(
    "tabindex",
    "0"
  );
});
it("distinguishes a rest day from a completed day and never prompts for more work", async () => {
  vi.mocked(api.checkIns.month).mockResolvedValue({
    ...month,
    days: [{ ...rest, date: today.date }]
  });
  open();
  expect(
    await screen.findByRole("heading", { name: "今天休息" })
  ).toBeVisible();
  expect(screen.queryByRole("link", { name: "去我的任务" })).toBeNull();
  expect(screen.queryByRole("button", { name: "查看明细" })).toBeNull();
  expect(screen.getByText(/休息日不增加也不中断连续天数/)).toBeVisible();
});
it("opens the current completed day from its summary even when browsing history", async () => {
  const day = { ...today, answered: 25, status: "completed" as const };
  vi.mocked(api.checkIns.month).mockImplementation(async (requested) =>
    requested
      ? { ...month, month: requested, days: [] }
      : { ...month, days: [day], completed_days: 1 }
  );
  vi.mocked(api.checkIns.day).mockResolvedValue({ day, tasks: [] });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "上个月" }));
  await screen.findByText("2026年12月");
  fireEvent.click(screen.getByRole("button", { name: "查看明细" }));
  const dialog = within(await screen.findByRole("dialog", { name: /1月2日/ }));
  expect(await dialog.findByText("25 / 25")).toBeVisible();
  expect(dialog.queryByRole("link")).toBeNull();
});
it("moves focus between recorded dates with a single tab stop and shows unfinished tasks first", async () => {
  vi.mocked(api.checkIns.day).mockResolvedValue({
    day: today,
    tasks: [
      { name: "听力", source: "personal", answered: 10, total: 10 },
      { name: "翻译", source: "class", answered: 8, total: 15 }
    ]
  });
  open();
  const current = await screen.findByRole("button", { name: /2027-01-02/ });
  const previous = screen.getByRole("button", { name: /2027-01-01/ });
  expect(previous.tabIndex).toBe(-1);
  fireEvent.keyDown(current, { key: "ArrowLeft" });
  expect(previous).toHaveFocus();
  fireEvent.keyDown(previous, { key: "ArrowRight" });
  expect(current).toHaveFocus();
  fireEvent.click(current);
  const dialog = within(await screen.findByRole("dialog"));
  const items = await dialog.findAllByRole("listitem");
  expect(items[0]).toHaveTextContent("翻译");
  expect(items[1]).toHaveTextContent("听力");
  expect(dialog.getByRole("link", { name: "去我的任务" })).toHaveAttribute(
    "href",
    "/student/practice"
  );
});
it("rechecks today's work on return from a past month after a class assignment", async () => {
  const done = { ...today, answered: 25, status: "completed" as const };
  vi.mocked(api.checkIns.month)
    .mockResolvedValueOnce({
      ...month,
      completed_days: 1,
      streak: 8,
      days: [rest, done]
    })
    .mockResolvedValueOnce({ ...month, month: "2026-12", days: [] })
    .mockResolvedValue({
      ...month,
      days: [rest, { ...today, answered: 25, total: 30 }]
    });
  open();
  await screen.findByRole("heading", { name: "今日已打卡" });
  fireEvent.click(screen.getByRole("button", { name: "上个月" }));
  fireEvent.click(await screen.findByRole("button", { name: "回到本月" }));
  expect(
    await screen.findByRole("heading", { name: "今日还差 5 题" })
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: /2027-01-02.*83%/ })
  ).toHaveAttribute("aria-current", "date");
  expect(screen.getByText("已打卡 0 天")).toBeVisible();
});
