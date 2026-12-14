import { act, screen, within, waitFor } from "@testing-library/react";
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
  list.mockResolvedValue({ items: [], total: 0 });
  campuses.mockResolvedValue({
    items: [{ id: "north", name: "北校区", enabled: true }],
    total: 1
  });
  create.mockResolvedValue({ id: "new" });
  const actor = userEvent.setup();
  renderWithProviders(<ClassManager />);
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
