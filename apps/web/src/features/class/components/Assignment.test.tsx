import { render, screen, within, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { HttpError } from "@tsz/api-client";
import { renderWithProviders } from "@/test/render";
import { Assignment } from "./Assignment";
const c = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  sources: vi.fn(),
  previewTask: vi.fn(),
  taskQuestionTypes: vi.fn(),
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
beforeEach(() => {
  c.taskQuestionTypes
    .mockReset()
    .mockRejectedValue(new HttpError(404, "legacy"));
});

it("跟读与翻译服务未启用时仍说明题型但禁止勾选", async () => {
  c.taskQuestionTypes.mockResolvedValue({
    question_types: ["single_choice", "multi_select", "spelling"]
  });
  const room = { id: "a", name: "一班", member_count: 1 };
  c.list.mockResolvedValue({ items: [room], total: 1 });
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({ items: [] });
  renderWithProviders(<Assignment classId="a" />);
  expect(await screen.findByRole("checkbox", { name: /^跟读/ })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: /^翻译/ })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: /^拼写/ })).toBeEnabled();
});

it("选择多种题型后预览只提交已勾选的题型", async () => {
  c.taskQuestionTypes.mockResolvedValue({
    question_types: [
      "single_choice",
      "multi_select",
      "spelling",
      "follow_along",
      "translation"
    ]
  });
  const room = { id: "a", name: "一班", member_count: 1 };
  c.list.mockResolvedValue({ items: [room], total: 1 });
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({
    items: [{ name: "课本", id: "s", available: true }]
  });
  c.previewTask.mockResolvedValue({
    classes: [room],
    participating: 1,
    excluded: 0,
    missing_settings: 0,
    private_count: 0,
    min_questions: 1,
    max_questions: 1,
    insufficient_days: false,
    fingerprint: "new",
    missing_question_types: ["multi_select"]
  });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "组合练习");
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  const preview = screen.getByRole("button", { name: "发布前预览" });
  await actor.click(await screen.findByRole("checkbox", { name: /^拼写/ }));
  expect(preview).toBeDisabled();
  await actor.click(screen.getByRole("checkbox", { name: /^多选/ }));
  await actor.click(screen.getByRole("checkbox", { name: /^翻译/ }));
  await actor.click(preview);
  expect(await screen.findByText(/无法出题.*多选/)).toBeVisible();
  expect(c.previewTask).toHaveBeenLastCalledWith(
    expect.objectContaining({
      question_type: "configured",
      question_types: ["multi_select", "translation"]
    }),
    expect.anything()
  );
});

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
it("每日计划天数不足时禁止发布，调整为长期任务时不带每日字段", async () => {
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
  await actor.click(screen.getByRole("button", { name: "选择起止日期" }));
  const calendar = within(screen.getByRole("dialog"));
  await actor.click(calendar.getByRole("button", { name: "未来 7 天" }));
  await actor.click(calendar.getByRole("button", { name: "应用日期" }));
  await actor.click(preview);
  const dialog = within(await screen.findByRole("dialog"));
  expect(
    await dialog.findByRole("button", { name: "确认发布" })
  ).toBeDisabled();
  await actor.click(dialog.getByRole("button", { name: "调整内容" }));
  await actor.click(screen.getByRole("button", { name: "长期任务" }));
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

it("取消未填齐的日期后仍可预览，应用同日起止日期后可清除", async () => {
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
  const chooseDates = screen.getByRole("button", { name: "选择起止日期" });
  expect(preview).toBeEnabled();
  await actor.click(chooseDates);
  const calendar = within(screen.getByRole("dialog"));
  const today = calendar.getByRole("button", { current: "date" });
  await actor.click(today);
  const apply = calendar.getByRole("button", { name: "应用日期" });
  expect(apply).toBeDisabled();
  await actor.click(calendar.getByRole("button", { name: "取消" }));
  expect(preview).toBeEnabled();
  expect(chooseDates).toHaveFocus();

  await actor.click(chooseDates);
  const reopened = within(screen.getByRole("dialog"));
  const currentDay = reopened.getByRole("button", { current: "date" });
  await actor.click(currentDay);
  await actor.click(currentDay);
  await actor.click(reopened.getByRole("button", { name: "应用日期" }));
  await actor.click(screen.getByRole("button", { name: "清除日期" }));
  expect(chooseDates).toHaveAccessibleName("选择起止日期");
  expect(preview).toBeEnabled();
});

it("能力查询回到旧 API 时清除缓存题型并恢复 200 题上限", async () => {
  const room = { id: "a", name: "一班" };
  c.list.mockResolvedValue({ items: [room], total: 1 });
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({
    items: [{ name: "课本", id: "s", available: true }]
  });
  const client = new QueryClient();
  client.setQueryData(["teacher-classes", "u", "task-question-types"], {
    question_types: ["single_choice", "multi_select", "spelling"]
  });
  render(
    <QueryClientProvider client={client}>
      <Assignment classId="a" />
    </QueryClientProvider>
  );
  const actor = userEvent.setup();
  expect(
    await screen.findByRole("button", { name: "看中文写英文" })
  ).toBeEnabled();
  await actor.type(screen.getByLabelText("任务名称"), "复习");
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  const count = screen.getByLabelText("每日题量");
  await actor.clear(count);
  await actor.type(count, "201");
  expect(screen.getByRole("button", { name: "发布前预览" })).toBeDisabled();
});

it("每日题量接受 1 和 999，超出范围时禁止预览", async () => {
  c.taskQuestionTypes.mockResolvedValue({
    question_types: ["single_choice", "multi_select", "spelling"]
  });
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
  const count = screen.getByLabelText("每日题量");
  for (const [value, allowed] of [
    ["0", false],
    ["1", true],
    ["1000", false],
    ["999", true]
  ] as const) {
    await actor.clear(count);
    await actor.type(count, value);
    await actor.tab();
    expect(preview).toHaveProperty("disabled", !allowed);
    expect(count).toHaveAttribute("aria-invalid", String(!allowed));
  }
  await actor.click(preview);
  await waitFor(() =>
    expect(c.previewTask).toHaveBeenLastCalledWith(
      expect.objectContaining({
        daily_count: 999,
        start_date: null,
        end_date: null
      }),
      expect.anything()
    )
  );
});
