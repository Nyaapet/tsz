import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { PlanDateRange, type PlanDates } from "./PlanDateRange";

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(
    new Date("2026-11-02T00:00:00Z").getTime()
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

it("starts a new range for an earlier second date and permits a single learning day", () => {
  const change = vi.fn();
  render(<PlanDateRange value={null} disabled={false} onChange={change} />);
  fireEvent.click(screen.getByRole("button", { name: /选择起止日期/ }));
  const dialog = screen.getByRole("dialog");
  const day = (date: number) =>
    within(dialog).getByRole("button", { name: `2026年11月${date}日` });
  fireEvent.click(day(10));
  fireEvent.click(day(2));
  expect(
    within(dialog).getByRole("button", { name: "应用日期" })
  ).toBeDisabled();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(day(2));
  fireEvent.click(within(dialog).getByRole("button", { name: "应用日期" }));
  expect(change).toHaveBeenCalledExactlyOnceWith({
    start_date: "2026-11-02",
    end_date: "2026-11-02"
  });
});

it("moves keyboard focus across a month boundary without committing the draft and restores the trigger on cancel", () => {
  const change = vi.fn();
  render(
    <PlanDateRange
      value={{ start_date: "2028-02-28", end_date: "2028-03-03" }}
      disabled={false}
      onChange={change}
    />
  );
  const trigger = screen.getByRole("button", { name: /2028\/02\/28/ });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole("dialog");
  fireEvent.keyDown(
    within(dialog).getByRole("button", { name: "2028年2月28日" }),
    { key: "ArrowRight" }
  );
  expect(
    within(dialog).getByRole("button", { name: "2028年2月29日" })
  ).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
  expect(
    within(dialog).getByRole("button", { name: "2028年3月1日" })
  ).toHaveFocus();
  fireEvent.click(document.activeElement!);
  fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));
  expect(change).not.toHaveBeenCalled();
  expect(trigger).toHaveFocus();
});

it.each([
  [7, "2026-11-07"],
  [14, "2026-11-14"]
])("counts the %i-day shortcut and clears dates", (days, endDate) => {
  vi.spyOn(Date, "now").mockReturnValue(
    new Date("2026-11-01T19:59:59Z").getTime()
  );
  const change = vi.fn();
  function Form() {
    const [value, setValue] = useState<PlanDates | null>(null);
    return (
      <PlanDateRange
        value={value}
        disabled={false}
        onChange={(next) => {
          change(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Form />);
  fireEvent.click(screen.getByRole("button", { name: /选择起止日期/ }));
  fireEvent.click(screen.getByRole("button", { name: `未来 ${days} 天` }));
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "应用日期" }));
  expect(change).toHaveBeenLastCalledWith({
    start_date: "2026-11-01",
    end_date: endDate
  });
  fireEvent.click(screen.getByRole("button", { name: "清除日期" }));
  expect(change).toHaveBeenLastCalledWith(null);
  expect(
    screen.getByRole("button", { name: /选择起止日期/ })
  ).toBeInTheDocument();
});

it("按服务端学习日跨月定位最早结束日，并可重选开始日", () => {
  const change = vi.fn();
  render(
    <PlanDateRange
      value={null}
      today="2026-11-29"
      minimumDays={4}
      disabled={false}
      onChange={change}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "选择起止日期" }));
  const day = (name: string) => screen.getByRole("button", { name });
  expect(day("2026年11月28日")).toBeDisabled();
  fireEvent.click(day("2026年11月29日"));
  expect(day("2026年12月2日")).toHaveFocus();
  fireEvent.click(day("重选开始日期"));
  expect(day("2026年11月29日")).toHaveFocus();
  fireEvent.click(day("2026年11月30日"));
  fireEvent.click(day("2026年12月3日"));
  fireEvent.click(day("应用日期"));
  expect(change).toHaveBeenCalledExactlyOnceWith({
    start_date: "2026-11-30",
    end_date: "2026-12-03"
  });
});

it("切换月份时可以往返跳过整月不可选的日期", () => {
  render(
    <PlanDateRange
      value={null}
      today="2026-11-02"
      minimumDays={90}
      disabled={false}
      onChange={vi.fn()}
    />
  );
  const button = (name: string) => screen.getByRole("button", { name });
  fireEvent.click(button("选择起止日期"));
  fireEvent.click(button("2026年11月3日"));
  expect(button("2027年1月31日")).toHaveFocus();
  fireEvent.click(button("上个月"));
  expect(button("2026年11月2日")).toHaveFocus();
  fireEvent.click(button("下个月"));
  expect(button("2027年1月31日")).toHaveFocus();
});

it("教师可保留不足天数的日期回到表单调整题量，个人任务仍限制最早结束日", () => {
  const change = vi.fn();
  render(
    <PlanDateRange
      value={null}
      today="2027-04-18"
      minimumDays={3}
      allowShortRange
      disabled={false}
      onChange={change}
    />
  );
  const button = (name: string) => screen.getByRole("button", { name });
  fireEvent.click(button("选择起止日期"));
  fireEvent.click(button("2027年4月18日"));
  expect(button("2027年4月20日")).toHaveFocus();
  fireEvent.click(button("2027年4月19日"));
  expect(screen.getByRole("status")).toHaveTextContent(/4月20日/);
  fireEvent.click(button("应用日期"));
  expect(change).toHaveBeenCalledWith({
    start_date: "2027-04-18",
    end_date: "2027-04-19"
  });
});
