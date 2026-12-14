import {
  act,
  fireEvent,
  screen,
  within,
  waitFor
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { ClassManager } from "./ClassManager";

const { push, create, campuses, list } = vi.hoisted(() => ({
  push: vi.fn(),
  create: vi.fn(),
  campuses: vi.fn(),
  list: vi.fn()
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/request", () => ({
  api: { teacherClasses: { create, campuses, list } }
}));
const account = vi.hoisted(() => ({ user: { id: "t" } }));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (select: (s: unknown) => unknown) => select(account),
    { getState: () => account }
  )
}));

it("改写校区关键词后必须重新选定，创建传校区 ID 并打开详情", async () => {
  list.mockResolvedValue({ items: [], total: 13 });
  campuses.mockResolvedValue({
    items: [{ id: "north", name: "北校区", enabled: true }],
    total: 1
  });
  create.mockResolvedValue({ id: "new" });
  const actor = userEvent.setup();
  const view = renderWithProviders(<ClassManager />);
  await actor.type(screen.getByRole("searchbox"), "旧班级");
  await actor.click(await screen.findByRole("button", { name: "下一页" }));
  await actor.click(await screen.findByRole("button", { name: "创建班级" }));
  const modal = within(await screen.findByRole("dialog"));
  await actor.type(modal.getByLabelText("班级名称"), " 一班 ");
  const submit = modal.getByRole("button", { name: "创建班级" });
  const input = modal.getByLabelText("校区名称");
  await actor.type(input, "北");
  expect(submit).toBeDisabled();
  await actor.click(await modal.findByText("北校区"));
  expect(submit).toBeEnabled();
  await actor.clear(input);
  expect(submit).toBeDisabled();
  await actor.click(await modal.findByText("北校区"));
  await actor.click(submit);
  await waitFor(() =>
    expect(push).toHaveBeenCalledWith("/teacher/classes/new")
  );
  expect(create).toHaveBeenCalledWith({ name: "一班", campus_id: "north" });
  view.rerender(<div>新班详情</div>);
  view.rerender(<ClassManager />);
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(list).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: "", page: 1 }),
    expect.anything()
  );
});

it("复制列表上的班级码不打开详情", async () => {
  list.mockResolvedValue({
    items: [{ id: "a", name: "一班", campus_name: "北校区", code: "K7NH2A" }],
    total: 1
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassManager />);
  await actor.click(await screen.findByRole("button", { name: "复制班级码" }));
  expect(await navigator.clipboard.readText()).toBe("K7NH2A");
  expect(
    await screen.findByRole("button", { name: "已复制" })
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "一班" })).toHaveAttribute(
    "href",
    "/teacher/classes/a"
  );
});

it.each(["离开页面", "切换帐号"])(
  "%s后建班成功不应打断当前操作",
  async (mode) => {
    let resolve!: (value: { id: string }) => void;
    const result = new Promise<{ id: string }>((done) => {
      resolve = done;
    });
    create.mockReset().mockReturnValue(result);
    push.mockClear();
    list.mockResolvedValue({ items: [], total: 0 });
    campuses.mockResolvedValue({
      items: [{ id: "north", name: "北校区", enabled: true }],
      total: 1
    });
    const actor = userEvent.setup();
    const { unmount } = renderWithProviders(<ClassManager />);
    await actor.click(await screen.findByRole("button", { name: "创建班级" }));
    const dialog = within(await screen.findByRole("dialog"));
    await actor.type(dialog.getByLabelText("班级名称"), "一班");
    await actor.click(await dialog.findByText("北校区"));
    await actor.click(dialog.getByRole("button", { name: "创建班级" }));
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    if (mode === "离开页面") unmount();
    else account.user.id = "new-user";
    try {
      await act(async () => {
        resolve({ id: "late" });
        await result;
      });
      expect(push).not.toHaveBeenCalled();
    } finally {
      account.user.id = "t";
    }
  }
);

it("从班级或申请入口往返保留搜索和分页，链接与其他账号不携带筛选", async () => {
  list.mockResolvedValue({
    items: [
      {
        id: "a",
        name: "一班",
        campus_name: "北校区",
        code: "K7NH2A",
        pending_count: 1
      }
    ],
    total: 13
  });
  const actor = userEvent.setup();
  const view = renderWithProviders(<ClassManager />);
  await actor.type(screen.getByRole("searchbox"), "K7NH2A");
  await actor.click(await screen.findByRole("button", { name: "下一页" }));
  for (const [name, href] of [
    ["一班", "/teacher/classes/a"],
    ["1 份入班申请待处理", "/teacher/classes/a?applications=1"]
  ] as const) {
    const link = await screen.findByRole("link", { name });
    expect(link).toHaveAttribute("href", href);
    link.addEventListener("click", (e) => e.preventDefault());
    await actor.click(link);
    view.rerender(<div>详情</div>);
    view.rerender(<ClassManager />);
    expect(screen.getByRole("searchbox")).toHaveValue("K7NH2A");
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: "K7NH2A", page: 2 }),
      expect.anything()
    );
  }
  try {
    account.user.id = "other";
    view.rerender(<ClassManager />);
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: "", page: 1 }),
      expect.anything()
    );
  } finally {
    account.user.id = "t";
  }
});

it("触屏建班不自动唤起键盘，手动搜索校区后跟随可视区域", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 780,
    offsetTop: 0,
    scale: 1
  });
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("pointer: coarse")
  }));
  vi.stubGlobal("innerWidth", 390);
  vi.stubGlobal("innerHeight", 780);
  list.mockResolvedValue({ items: [], total: 0 });
  campuses.mockResolvedValue({
    items: [{ id: "north", name: "北校区" }],
    total: 1
  });
  const actor = userEvent.setup();
  const view = renderWithProviders(<ClassManager />);
  try {
    await actor.click(screen.getByRole("button", { name: "创建班级" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("班级名称")).not.toHaveFocus();
    const campus = within(dialog).getByLabelText("校区名称");
    const body = within(dialog).getByRole("region", { name: "创建班级" });
    // 键盘弹出后只剩 124px，校区框的下半部在操作区之外。
    body.getBoundingClientRect = () => new DOMRect(0, 150, 330, 124);
    campus.getBoundingClientRect = () => new DOMRect(0, 256, 330, 42);
    await actor.click(campus);
    viewport.height = 310;
    viewport.offsetTop = 80;
    viewport.dispatchEvent(new Event("resize"));
    await waitFor(() => expect(dialog.style.top).toBe("235px"));
    expect(body.scrollTop).toBeGreaterThanOrEqual(298 + 44 - 274);
    expect(body.scrollTop).toBeLessThanOrEqual(256 - 150);
    await actor.click(await within(dialog).findByText("北校区"));
    expect(within(dialog).getByLabelText("校区名称")).toHaveValue("北校区");
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
});

it("在班级和任务详情停留超过查询缓存期，站内返回仍保留筛选", async () => {
  list.mockResolvedValue({
    items: [{ id: "a", name: "一班", campus_name: "北校区", code: "K7NH2A" }],
    total: 1
  });
  vi.useFakeTimers();
  const view = renderWithProviders(<ClassManager />);
  try {
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "K7NH2A" }
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    await act(async () => vi.advanceTimersByTimeAsync(10));
    const link = screen.getByRole("link", { name: "一班" });
    link.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(link);
    view.rerender(<div>任务详情</div>);
    await act(async () => vi.advanceTimersByTimeAsync(10 * 60 * 1000));
    view.rerender(<ClassManager />);
    expect(screen.getByRole("searchbox")).toHaveValue("K7NH2A");
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});
