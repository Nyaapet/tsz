import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { HttpError } from "@tsz/api-client";
import { renderWithProviders } from "@/test/render";
import { Assignment } from "./Assignment";
const c = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  sources: vi.fn(),
  previewTask: vi.fn(),
  publish: vi.fn(),
  push: vi.fn()
}));
vi.mock("@/lib/request", () => ({ api: { teacherClasses: c } }));
const account = vi.hoisted(() => ({ user: { id: "u" } }));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (select: (s: unknown) => unknown) => select(account),
    { getState: () => account }
  )
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: c.push }) }));
it("跨班发布逐班确认私密授权和部分参与，冲突后须重看预览", async () => {
  const classes = [
    { id: "a", name: "一班", member_count: 2 },
    { id: "b", name: "二班", member_count: 2 }
  ];
  c.list.mockResolvedValue({ items: classes, total: 2 });
  c.detail.mockResolvedValue(classes[0]);
  c.sources.mockResolvedValue({
    items: [{ name: "水果", id: "s", available: true, is_private: true }]
  });
  const preview = {
    classes,
    participating: 2,
    excluded: 1,
    missing_settings: 1,
    private_count: 1,
    min_questions: 1,
    max_questions: 2,
    insufficient_days: false
  };
  c.previewTask
    .mockResolvedValueOnce({ ...preview, fingerprint: "old" })
    .mockResolvedValue({ ...preview, fingerprint: "new" });
  c.publish
    .mockRejectedValueOnce(new HttpError(409, "stale"))
    .mockResolvedValue({ id: "t" });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "作业");
  await actor.click(await screen.findByRole("checkbox", { name: /二班/ }));
  await actor.click(await screen.findByRole("checkbox", { name: /水果/ }));
  await actor.click(screen.getByRole("button", { name: "发布前预览" }));
  for (const i of [0, 1]) {
    const dialog = within(await screen.findByRole("dialog"));
    const publish = await dialog.findByRole("button", { name: "确认发布" });
    const checks = dialog.getAllByRole("checkbox");
    expect(checks).toHaveLength(3);
    for (const check of checks) {
      expect(publish).toBeDisabled();
      await actor.click(check);
    }
    await actor.click(publish);
    if (i === 0)
      await actor.click(
        await dialog.findByRole("button", { name: "重新预览" })
      );
  }
  await waitFor(() =>
    expect(c.push).toHaveBeenCalledWith("/teacher/tasks/t?class_id=a")
  );
  expect(c.publish.mock.calls[1]![0]).toMatchObject({
    fingerprint: "new",
    class_ids: ["a", "b"],
    wordlist_ids: ["s"]
  });
  expect(c.publish.mock.calls[1]![0].idempotency_key).not.toBe(
    c.publish.mock.calls[0]![0].idempotency_key
  );
});
it("每日计划天数不足时禁止发布，调整为长期作业时不带每日字段", async () => {
  const classes = [{ id: "a", name: "一班", member_count: 1 }];
  c.list.mockResolvedValue({ items: classes, total: 1 });
  c.detail.mockResolvedValue(classes[0]);
  c.sources.mockResolvedValue({
    items: [{ name: "水果", id: "s", available: true, is_private: false }]
  });
  c.previewTask.mockResolvedValue({
    classes,
    participating: 1,
    excluded: 0,
    missing_settings: 0,
    private_count: 0,
    min_questions: 1,
    max_questions: 50,
    insufficient_days: true,
    fingerprint: "short"
  });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "水果拼写");
  await actor.click(await screen.findByRole("checkbox", { name: /水果/ }));
  const preview = screen.getByRole("button", { name: "发布前预览" });
  await actor.type(screen.getByLabelText("开始日期"), "2027-05-01");
  expect(preview).toBeDisabled();
  await actor.type(screen.getByLabelText("截止日期"), "2027-05-01");
  await actor.click(preview);
  const dialog = within(await screen.findByRole("dialog"));
  expect(
    await dialog.findByRole("button", { name: "确认发布" })
  ).toBeDisabled();
  await actor.click(dialog.getByRole("button", { name: "调整内容" }));
  await actor.click(screen.getByRole("button", { name: "长期作业" }));
  await actor.click(preview);
  await waitFor(() =>
    expect(c.previewTask).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: "longterm",
        start_date: null,
        end_date: null,
        daily_count: null
      }),
      expect.anything()
    )
  );
});

it("发布结果未知时关闭再预览复用原键，修改草稿后使用新键", async () => {
  const classes = [{ id: "a", name: "一班", member_count: 2 }];
  c.list.mockResolvedValue({ items: classes, total: 1 });
  c.detail.mockResolvedValue(classes[0]);
  c.sources.mockResolvedValue({
    items: [{ name: "课本", id: "s", available: true, is_private: false }]
  });
  c.previewTask.mockResolvedValue({
    classes,
    participating: 2,
    excluded: 0,
    missing_settings: 0,
    private_count: 0,
    min_questions: 1,
    max_questions: 2,
    insufficient_days: false,
    fingerprint: "same"
  });
  c.publish.mockReset().mockRejectedValue(new Error("timeout"));
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  const name = await screen.findByLabelText("任务名称");
  await actor.type(name, "听写");
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  for (let i = 0; i < 3; i++) {
    if (i === 2) await actor.type(name, "第二轮");
    await actor.click(screen.getByRole("button", { name: "发布前预览" }));
    const dialog = within(await screen.findByRole("dialog"));
    await actor.click(await dialog.findByRole("button", { name: "确认发布" }));
    await dialog.findByRole("alert");
    await actor.click(dialog.getByRole("button", { name: "关闭" }));
  }
  const keys = c.publish.mock.calls.map(([input]) => input.idempotency_key);
  expect(keys).toHaveLength(3);
  expect(keys[0]).toEqual(keys[1]);
  expect(keys[2]).not.toEqual(keys[0]);
});

it("每日日期可留空，未填齐时阻止预览，离开后只提示缺失或顺序错误的字段", async () => {
  const room = { id: "a", name: "一班" };
  c.list.mockResolvedValue({ items: [room], total: 1 });
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({
    items: [{ name: "课本", id: "s", available: true }]
  });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  const name = await screen.findByLabelText("任务名称");
  await actor.type(name, "作业");
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  const preview = screen.getByRole("button", { name: "发布前预览" });
  const start = screen.getByLabelText("开始日期");
  const end = screen.getByLabelText("截止日期");
  const count = screen.getByLabelText("每日题量");
  expect(preview).toBeEnabled();
  await actor.type(start, "2027-05-03");
  expect(preview).toBeDisabled();
  expect(start).not.toHaveAttribute("aria-invalid", "true");
  expect(end).not.toHaveAttribute("aria-invalid", "true");
  expect(count).not.toHaveAccessibleDescription(/日期/);
  await actor.click(name);
  expect(end).toHaveAttribute("aria-invalid", "true");
  expect(end).toHaveAccessibleDescription(/截止日期/);
  await actor.type(end, "2027-05-01");
  await actor.click(name);
  expect(preview).toBeDisabled();
  expect(end).toHaveAccessibleDescription(/早于/);
  expect(start).not.toHaveAttribute("aria-invalid", "true");
  await actor.clear(start);
  await actor.click(name);
  expect(start).toHaveAttribute("aria-invalid", "true");
  expect(end).not.toHaveAttribute("aria-invalid", "true");
  await actor.type(start, "2027-05-01");
  expect(preview).toBeEnabled();
  await actor.clear(count);
  await actor.type(count, "201");
  await actor.click(name);
  expect(count).toHaveAttribute("aria-invalid", "true");
  expect(count).toHaveAccessibleDescription(/整数/);
  expect(start).not.toHaveAttribute("aria-invalid", "true");
  expect(end).not.toHaveAttribute("aria-invalid", "true");
  expect(preview).toBeDisabled();
  await actor.clear(count);
  await actor.type(count, "200");
  expect(preview).toBeEnabled();
});
