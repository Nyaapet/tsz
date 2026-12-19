import { authRuntime } from "@/lib/auth";
import {
  render,
  screen,
  within,
  waitFor,
  fireEvent
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { HttpError } from "@tsz/api-client";
import { renderWithProviders } from "@/test/render";
import { Assignment } from "./Assignment";
const c = vi.hoisted(() => ({
  list: vi.fn(),
  library: vi.fn(),
  myAvailability: vi.fn(),
  detail: vi.fn(),
  sources: vi.fn(),
  previewTask: vi.fn(),
  estimateTask: vi.fn(),
  members: vi.fn(),
  previewMembers: vi.fn(),
  publishAssignment: vi.fn(),
  taskQuestionTypes: vi.fn(),
  publish: vi.fn(),
  replace: vi.fn(),
  push: vi.fn()
}));
vi.mock("@/lib/request", () => ({
  api: {
    teacherClasses: c,
    wordList: { library: { list: c.library }, myAvailability: c.myAvailability }
  }
}));
const account = vi.hoisted(() => ({ user: { id: "u" } }));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (select: (s: unknown) => unknown) => select(account),
    { getState: () => account }
  )
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: c.push, replace: c.replace })
}));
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

function v2Setup() {
  const room = { id: "a", name: "一班", member_count: 2, code: "ABCDEF" };
  c.taskQuestionTypes.mockResolvedValue({
    assignment_version: 2,
    question_types: [
      "spelling",
      "single_choice",
      "dictation",
      "follow_along",
      "multi_select",
      "translation"
    ],
    business_day: "2027-04-18",
    max_daily_count: 999,
    max_classes: 100,
    max_wordlists: 5
  });
  c.detail.mockResolvedValue(room);
  c.list.mockResolvedValue({ items: [room], total: 1 });
  c.members.mockResolvedValue({
    items: [
      {
        id: "member-1",
        class_id: "a",
        student_name: "小林",
        cefr_level: "A2",
        english_variant: "BrE"
      }
    ],
    total: 1
  });
  c.sources.mockResolvedValue({
    items: [
      {
        id: "s",
        name: "课本",
        available: true,
        is_private: true,
        item_count: 234
      }
    ]
  });
  const result = {
    classes: [{ ...room, selected_count: 2, participating: 1, excluded: 1 }],
    sources: [
      {
        id: "s",
        name: "课本",
        author_name: "林老师",
        is_private: true,
        item_count: 234,
        custom_count: 0
      }
    ],
    business_day: "2027-04-18",
    selected_count: 2,
    participating: 1,
    excluded: 1,
    missing_settings: 1,
    min_questions: 234,
    max_questions: 234,
    min_learning_days: 3,
    max_learning_days: 3,
    missing_question_types: [],
    groups: [
      {
        cefr_level: "A2",
        english_variant: "BrE",
        student_count: 1,
        total_questions: 234,
        assigned_counts: { spelling: 234 },
        gaps: []
      }
    ],
    blocking_reasons: [],
    warnings: ["partial"],
    required_private_class_ids: ["a"],
    private_count: 1,
    preview_revision: "rev",
    can_publish: true,
    fingerprint: "token"
  };
  c.estimateTask.mockReset().mockResolvedValue(result);
  c.previewMembers.mockResolvedValue({
    total: 1,
    items: [
      {
        student_name: "小林",
        class_ids: ["a"],
        member_ids: ["member-1"],
        reason: null,
        cefr_level: "A2",
        english_variant: "BrE"
      }
    ]
  });
  return result;
}

it("新版试算不依赖名称，按最晚完成组启用日历，重新计算后给出不足题数与修复建议", async () => {
  v2Setup();
  const user = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  const dates = await screen.findByRole("button", { name: "选择起止日期" });
  expect(dates).toBeDisabled();
  const count = screen.getByLabelText("每日题量");
  await user.clear(count);
  await user.type(count, "100");
  await user.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await waitFor(() => expect(dates).toBeEnabled());
  expect(c.estimateTask).toHaveBeenCalledWith(
    expect.objectContaining({
      mode: "estimate",
      daily_count: 100,
      question_types: ["spelling"],
      class_ids: ["a"],
      member_ids: []
    }),
    expect.anything()
  );
  await user.click(screen.getByRole("button", { name: "发布前预览" }));
  expect(screen.getByLabelText("任务名称")).toHaveFocus();
  expect(screen.getByText(/请选择起止日期/)).toBeInTheDocument();
  await user.click(dates);
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("button", { current: "date" }));
  expect(dialog.getByRole("button", { name: "2027年4月20日" })).toHaveFocus();
  await user.click(dialog.getByRole("button", { name: "2027年4月19日" }));
  await user.click(dialog.getByRole("button", { name: "应用日期" }));
  expect(screen.getByText(/还差 34 题/)).toBeVisible();
  expect(screen.getByRole("button", { name: "改为每天 117 题" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "延至 2027-04-20" }));
  expect(screen.getByText(/2027-04-21 04:00/)).toBeVisible();
  await user.clear(count);
  await user.type(count, "80");
  expect(await screen.findByText(/没有缓冲日/)).toBeInTheDocument();
  await user.clear(count);
  await user.type(count, "70");
  expect(await screen.findByText(/还差 24 题/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "改为每天 78 题" }));
  expect(count).toHaveValue(78);
});

it("指定关系和整班草稿隔离，确认部分参与和私密授权后原键重试", async () => {
  v2Setup();
  c.publishAssignment
    .mockReset()
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({ id: "task-v2", classes: [{ id: "a" }] });
  const user = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await user.type(await screen.findByLabelText("任务名称"), "长期听写");
  await user.click(screen.getByLabelText("长期任务"));
  await user.click(screen.getByLabelText("指定学生"));
  await user.click(screen.getByRole("button", { name: "选择学生" }));
  const picker = within(screen.getByRole("dialog"));
  await user.click(await picker.findByRole("checkbox", { name: /小林/ }));
  await user.click(picker.getByRole("button", { name: "确认选择" }));
  await user.click(screen.getByLabelText("整班"));
  await user.click(screen.getByLabelText("指定学生"));
  await user.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await user.click(screen.getByRole("checkbox", { name: /^听写/ }));
  await user.click(screen.getByRole("checkbox", { name: /^拼写/ }));
  await user.click(screen.getByText("设置每人最低题数"));
  await user.type(screen.getByLabelText("听写最低题数"), "2");
  await waitFor(() =>
    expect(c.estimateTask).toHaveBeenLastCalledWith(
      expect.objectContaining({
        target_type: "members",
        member_ids: ["member-1"],
        class_ids: [],
        kind: "longterm",
        daily_count: null,
        question_types: ["dictation"],
        minimum_counts: { dictation: 2 }
      }),
      expect.anything()
    )
  );
  await user.click(screen.getByRole("button", { name: "发布前预览" }));
  const dialog = within(await screen.findByRole("dialog"));
  const submit = await dialog.findByRole("button", { name: "确认发布给 1 人" });
  expect(dialog.getByText(/小林.*一班/)).toBeVisible();
  expect(submit).toBeDisabled();
  await user.click(dialog.getByRole("checkbox", { name: /仅向符合条件/ }));
  expect(submit).toBeDisabled();
  await user.click(dialog.getByRole("checkbox", { name: /一班.*1 名/ }));
  await user.click(submit);
  const retry = await dialog.findByRole("button", { name: "重试" });
  expect(dialog.getByRole("button", { name: "关闭" })).toBeDisabled();
  await user.click(retry);
  await waitFor(() =>
    expect(c.push).toHaveBeenCalledWith("/teacher/tasks/task-v2?class_id=a")
  );
  expect(c.publishAssignment.mock.calls[0]![0]).toMatchObject({
    name: "长期听写",
    start_date: null,
    end_date: null,
    confirm_partial: true,
    confirmed_private_class_ids: ["a"],
    fingerprint: "token",
    idempotency_key: expect.any(String)
  });
  expect(c.publishAssignment.mock.calls[1]![0]).toEqual(
    c.publishAssignment.mock.calls[0]![0]
  );
});

it("全选六类时废弃晚到的旧试算，某组缺少录音且有最低数时阻止整份发布", async () => {
  const base = v2Setup();
  let release!: (data: unknown) => void;
  c.estimateTask
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    )
    .mockResolvedValue({
      ...base,
      participating: 2,
      excluded: 0,
      missing_settings: 0,
      min_questions: 10,
      groups: [
        {
          ...base.groups[0],
          total_questions: 10,
          assigned_counts: { spelling: 10 },
          gaps: [
            {
              question_type: "follow_along",
              actual: 0,
              required: 2,
              reason: "missing_audio"
            }
          ]
        },
        {
          cefr_level: "B1",
          english_variant: "AmE",
          student_count: 1,
          total_questions: 234,
          assigned_counts: { follow_along: 3, dictation: 10, spelling: 221 },
          gaps: []
        }
      ],
      blocking_reasons: ["minimum_counts"],
      fingerprint: null,
      can_publish: false
    });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await waitFor(() => expect(c.estimateTask).toHaveBeenCalledTimes(1));
  const signal = c.estimateTask.mock.calls[0]![1].signal;
  await actor.click(screen.getByRole("button", { name: "全选可用题型" }));
  expect(signal.aborted).toBe(true);
  await actor.click(screen.getByText("设置每人最低题数"));
  await actor.type(screen.getByLabelText("跟读最低题数"), "2");
  expect(await screen.findByText(/缺少匹配的录音.*缺 2 题/)).toBeVisible();
  release(base);
  expect(c.estimateTask).toHaveBeenLastCalledWith(
    expect.objectContaining({
      question_types: [
        "spelling",
        "single_choice",
        "dictation",
        "follow_along",
        "multi_select",
        "translation"
      ],
      minimum_counts: { follow_along: 2 }
    }),
    expect.anything()
  );
  expect(screen.getByText(/A2.*BrE/)).toBeVisible();
  expect(screen.getByText(/B1.*AmE/)).toBeVisible();
  expect(screen.getByText("每人 10–234 题")).toBeVisible();
  expect(screen.queryByText(/预计发给/)).toBeNull();
  expect(screen.getByRole("button", { name: "发布前预览" })).toBeDisabled();
});

it("同名成员按关系区分，移除后可撤销，取消切班修改不会变更已选名单", async () => {
  v2Setup();
  c.members.mockResolvedValue({
    items: ["abcde1", "abcde2"].map((id) => ({
      id,
      class_id: "a",
      student_name: "小林",
      cefr_level: "A2",
      english_variant: "BrE"
    })),
    total: 2
  });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.click(await screen.findByLabelText("指定学生"));
  await actor.click(screen.getByRole("button", { name: "选择学生" }));
  const picker = within(screen.getByRole("dialog"));
  await actor.click(
    await picker.findByRole("checkbox", { name: /小林.*abcde2/ })
  );
  await actor.click(picker.getByRole("button", { name: "确认选择" }));
  const remove = screen.getByRole("button", { name: /取消选择.*abcde2/ });
  await actor.click(remove);
  expect(screen.getByRole("button", { name: "选择学生" })).toHaveFocus();
  await actor.click(screen.getByRole("button", { name: "撤销" }));
  await actor.click(screen.getByRole("button", { name: "选择学生" }));
  const reopened = within(screen.getByRole("dialog"));
  await actor.click(
    await reopened.findByRole("checkbox", { name: /小林.*abcde1/ })
  );
  await actor.click(reopened.getByRole("button", { name: "取消" }));
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await waitFor(() =>
    expect(c.estimateTask).toHaveBeenCalledWith(
      expect.objectContaining({ member_ids: ["abcde2"] }),
      expect.anything()
    )
  );
});

it("正式预览过 04:00 作废授权，未发放不能沿用原确认", async () => {
  const now = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse("2027-04-18T19:59:00Z"));
  try {
    v2Setup();
    const actor = userEvent.setup();
    renderWithProviders(<Assignment classId="a" />);
    await actor.type(await screen.findByLabelText("任务名称"), "词汇课");
    await actor.click(screen.getByLabelText("长期任务"));
    await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
    await screen.findByText(/预计发给/);
    await actor.click(screen.getByRole("button", { name: "发布前预览" }));
    const dialog = within(screen.getByRole("dialog"));
    await actor.click(
      await dialog.findByRole("checkbox", { name: /仅向符合条件/ })
    );
    await actor.click(dialog.getByRole("checkbox", { name: /一班.*1 名/ }));
    expect(dialog.getByRole("button", { name: /确认发布给/ })).toBeEnabled();
    now.mockReturnValue(Date.parse("2027-04-18T20:00:01Z"));
    fireEvent.focus(window);
    await waitFor(() =>
      expect(dialog.queryByRole("button", { name: /确认发布给/ })).toBeNull()
    );
    expect(dialog.getByRole("button", { name: "重新预览" })).toBeEnabled();
  } finally {
    now.mockRestore();
  }
});

it("旧名单明细 409 后重算正式预览且清空逐班确认", async () => {
  const base = v2Setup();
  c.previewMembers.mockRejectedValueOnce(new HttpError(409, "stale"));
  c.estimateTask
    .mockResolvedValueOnce(base)
    .mockResolvedValueOnce(base)
    .mockResolvedValue({
      ...base,
      preview_revision: "new",
      fingerprint: "renewed"
    });
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "周末复习");
  await actor.click(screen.getByLabelText("长期任务"));
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await screen.findByText(/预计发给/);
  await actor.click(screen.getByRole("button", { name: "发布前预览" }));
  const dialog = within(screen.getByRole("dialog"));
  await actor.click(
    await dialog.findByRole("checkbox", { name: /仅向符合条件/ })
  );
  await actor.click(dialog.getByRole("checkbox", { name: /一班.*1 名/ }));
  await actor.click(dialog.getByRole("button", { name: "查看 1 人原因" }));
  await actor.click(await screen.findByRole("button", { name: "重新预览" }));
  expect(
    await dialog.findByRole("button", { name: /确认发布给/ })
  ).toBeDisabled();
  expect(
    dialog.getByRole("checkbox", { name: /一班.*1 名/ })
  ).not.toBeChecked();
  expect(c.previewMembers).toHaveBeenCalledWith(
    expect.objectContaining({
      preview_revision: "rev",
      excluded_only: true,
      draft: expect.objectContaining({ mode: "confirm", name: "周末复习" })
    }),
    expect.anything()
  );
});

it("已有日期时每日题量清空或越界可切换长期，恢复每日值能聚焦并修正过短日期", async () => {
  v2Setup();
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "日期测试");
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  const trigger = screen.getByRole("button", { name: "选择起止日期" });
  await waitFor(() => expect(trigger).toBeEnabled());
  await actor.click(trigger);
  await actor.click(screen.getByRole("button", { name: "未来 14 天" }));
  await actor.click(screen.getByRole("button", { name: "应用日期" }));
  const count = screen.getByLabelText("每日题量");
  for (const value of ["0", "1000", ""]) {
    await actor.clear(count);
    if (value) await actor.type(count, value);
    expect(trigger).toBeDisabled();
    expect(screen.getByText(/请输入 1–999 的整数/)).toBeVisible();
  }
  await actor.click(screen.getByLabelText("长期任务"));
  await screen.findByText(/预计发给/);
  expect(c.estimateTask).toHaveBeenLastCalledWith(
    expect.objectContaining({
      daily_count: null,
      start_date: null,
      end_date: null
    }),
    expect.anything()
  );
  await actor.click(screen.getByLabelText("每日任务"));
  await actor.type(screen.getByLabelText("每日题量"), "10");
  await screen.findByText(/还差 94 题/);
  await actor.click(screen.getByRole("button", { name: "发布前预览" }));
  const restored = screen.getByRole("button", { name: /2027\/04\/18/ });
  expect(restored).toHaveFocus();
  await actor.click(restored);
  expect(
    within(screen.getByRole("dialog")).getByRole("button", { name: "应用日期" })
  ).toBeDisabled();
});

it("自建词表补查自定义词数，已失去访问权的来源可直接移除", async () => {
  v2Setup();
  const lists = [
    { id: "my", name: "我创建的课本" },
    { id: "lost", name: "已撤销来源" }
  ];
  c.library.mockResolvedValue({
    version: "v1",
    ancestors: [],
    items: lists.map((w) => ({
      ...w,
      path: [],
      wordlist_id: w.id,
      wordlist: {
        ...w,
        owner_name: "林老师",
        owner_user_id: "u",
        state: "draft",
        item_count: 10
      }
    })),
    pagination: { total_pages: 1 }
  });
  c.myAvailability.mockImplementation((id: string) =>
    id === "my"
      ? Promise.resolve({
          revision: 1,
          available_count: 10,
          unavailable_count: 0,
          custom_count: 7
        })
      : Promise.reject(new HttpError(404, "missing"))
  );
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.click(await screen.findByRole("button", { name: "选择词表" }));
  const dialog = within(screen.getByRole("dialog"));
  await actor.click(
    await dialog.findByRole("checkbox", { name: /我创建的课本/ })
  );
  await actor.click(dialog.getByRole("checkbox", { name: /已撤销来源/ }));
  await actor.click(dialog.getByRole("button", { name: "确认选择" }));
  expect(await screen.findByText(/林老师.*自定义词 7/)).toBeVisible();
  expect(await screen.findByText(/该词表已不可用/)).toBeVisible();
  expect(screen.getByRole("button", { name: "发布前预览" })).toBeDisabled();
  await actor.click(screen.getByRole("button", { name: /取消选择已撤销来源/ }));
  await waitFor(() =>
    expect(c.estimateTask).toHaveBeenLastCalledWith(
      expect.objectContaining({ wordlist_ids: ["my"] }),
      expect.anything()
    )
  );
});

it("已选来源随试算更新，正式确认和版本冲突重算只展示对应版本及授权", async () => {
  const initial = v2Setup();
  const current = {
    id: "s",
    name: "新版课本",
    author_name: "张老师",
    item_count: 30,
    custom_count: 4,
    is_private: false
  };
  const estimate = {
    ...initial,
    private_count: 0,
    required_private_class_ids: [],
    sources: [current]
  };
  const confirmation = {
    ...estimate,
    sources: [{ ...current, name: "确认版", item_count: 39, custom_count: 6 }]
  };
  const updated = {
    ...initial,
    preview_revision: "changed",
    fingerprint: "new",
    sources: [
      {
        ...current,
        name: "重算版",
        is_private: true,
        item_count: 52,
        custom_count: 7
      }
    ]
  };
  c.estimateTask
    .mockReset()
    .mockResolvedValueOnce(estimate)
    .mockResolvedValueOnce(confirmation)
    .mockResolvedValue(updated);
  c.publishAssignment
    .mockReset()
    .mockRejectedValueOnce(
      new HttpError(409, "changed", [], "revision_conflict")
    );
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "新课本");
  await actor.click(screen.getByLabelText("长期任务"));
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await screen.findByText(/预计发给/);
  expect(
    screen.getByRole("button", { name: "取消选择新版课本" })
  ).toBeVisible();
  expect(
    screen.getByRole("checkbox", {
      name: /新版课本.*张老师.*公开.*词汇数 30.*自定义词 4/
    })
  ).toBeChecked();
  expect(screen.queryByText(/私密.*234/)).toBeNull();
  await actor.click(screen.getByRole("button", { name: "发布前预览" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(await dialog.findByText("确认版")).toBeVisible();
  expect(dialog.getByText(/公开.*词汇数 39.*自定义词 6/)).toBeVisible();
  expect(dialog.queryByRole("checkbox", { name: /私密/ })).toBeNull();
  await actor.click(dialog.getByRole("checkbox", { name: /仅向符合条件/ }));
  await actor.click(dialog.getByRole("button", { name: "确认发布给 1 人" }));
  await actor.click(await dialog.findByRole("button", { name: "重新预览" }));
  expect(await dialog.findByText("重算版")).toBeVisible();
  expect(dialog.getByText(/私密.*词汇数 52.*自定义词 7/)).toBeVisible();
  expect(dialog.queryByText("确认版")).toBeNull();
  expect(dialog.getByRole("checkbox", { name: /私密/ })).not.toBeChecked();
  expect(c.estimateTask.mock.calls[2]![0]).toMatchObject({
    mode: "confirm",
    wordlist_ids: ["s"]
  });
  expect(c.myAvailability).not.toHaveBeenCalledWith("s", expect.anything());
});

it("发布回执冲突引导查看已有任务，不允许重新预览换键发布", async () => {
  const p = v2Setup();
  c.estimateTask.mockResolvedValue({
    ...p,
    excluded: 0,
    required_private_class_ids: [],
    private_count: 0,
    sources: [{ ...p.sources[0], is_private: false }]
  });
  c.publishAssignment
    .mockReset()
    .mockRejectedValueOnce(
      new HttpError(409, "conflict", [], "idempotency_conflict")
    );
  const actor = userEvent.setup();
  renderWithProviders(<Assignment classId="a" />);
  await actor.type(await screen.findByLabelText("任务名称"), "第一次");
  await actor.click(screen.getByLabelText("长期任务"));
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await screen.findByText(/预计发给/);
  await actor.click(screen.getByRole("button", { name: "发布前预览" }));
  const dialog = within(await screen.findByRole("dialog"));
  await actor.click(
    await dialog.findByRole("button", { name: "确认发布给 1 人" })
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(/已有.*任务/);
  const conflict = within(screen.getByRole("dialog"));
  expect(
    conflict.queryByRole("button", { name: /重新预览|重试|确认发布/ })
  ).toBeNull();
  await actor.click(conflict.getByRole("button", { name: "查看已有任务" }));
  expect(c.replace).toHaveBeenCalledWith("/teacher/tasks");
  expect(c.publishAssignment).toHaveBeenCalledOnce();
});

async function submitRecoverable() {
  v2Setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  const page = (show: boolean) => (
    <QueryClientProvider client={client}>
      {show && <Assignment classId="a" />}
    </QueryClientProvider>
  );
  const view = render(page(true));
  const actor = userEvent.setup();
  await actor.type(await screen.findByLabelText("任务名称"), "晚间练习");
  await actor.click(screen.getByLabelText("长期任务"));
  await actor.click(await screen.findByRole("checkbox", { name: /课本/ }));
  await screen.findByText(/预计发给/);
  await actor.click(screen.getByRole("button", { name: "发布前预览" }));
  const dialog = within(await screen.findByRole("dialog"));
  await actor.click(
    await dialog.findByRole("checkbox", { name: /仅向符合条件/ })
  );
  await actor.click(dialog.getByRole("checkbox", { name: /一班.*1 名/ }));
  await actor.click(dialog.getByRole("button", { name: "确认发布给 1 人" }));
  await waitFor(() => expect(c.publishAssignment).toHaveBeenCalledOnce());
  return {
    actor,
    dialog,
    remount: () => {
      view.rerender(page(false));
      view.rerender(page(true));
    }
  };
}

it("超时后教师身份检查卸载表单，重挂仅可原键重放，成功清除未决发布", async () => {
  c.publishAssignment
    .mockReset()
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({ id: "recovered", classes: [{ id: "a" }] });
  const { actor, dialog, remount } = await submitRecoverable();
  await dialog.findByRole("button", { name: "重试" });
  const original = c.publishAssignment.mock.calls[0]![0];
  remount();
  const retry = await screen.findByRole("button", { name: "重试" });
  expect(screen.queryByLabelText("任务名称")).toBeNull();
  expect(screen.getByText("晚间练习")).toBeVisible();
  expect(c.publishAssignment).toHaveBeenCalledOnce();
  await actor.click(retry);
  await waitFor(() =>
    expect(c.push).toHaveBeenCalledWith("/teacher/tasks/recovered?class_id=a")
  );
  expect(c.publishAssignment.mock.calls[1]![0]).toEqual(original);
  remount();
  expect(await screen.findByLabelText("任务名称")).toHaveValue("");
});

it("重挂等待原提交，登录会话变化后不展示上个会话的晚到结果", async () => {
  let finish!: (value: unknown) => void;
  c.publishAssignment.mockReset().mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const { remount } = await submitRecoverable();
  remount();
  expect(await screen.findByText("晚间练习")).toBeVisible();
  expect(screen.queryByRole("button", { name: "重试" })).toBeNull();
  expect(c.publishAssignment).toHaveBeenCalledOnce();
  const generation = vi.spyOn(authRuntime.tokens, "getSessionGeneration");
  generation.mockReturnValue(authRuntime.tokens.getSessionGeneration() + 1);
  try {
    remount();
    expect(await screen.findByLabelText("任务名称")).toHaveValue("");
    finish({ id: "stale-session", classes: [] });
    await waitFor(() => expect(screen.queryByText("晚间练习")).toBeNull());
    expect(c.push).not.toHaveBeenCalledWith("/teacher/tasks/stale-session");
  } finally {
    generation.mockRestore();
  }
});

it("未决发布重放遇到限流仍只重试原键，不向其他账号展示", async () => {
  c.publishAssignment
    .mockReset()
    .mockRejectedValueOnce(new Error("timeout"))
    .mockRejectedValueOnce(new HttpError(429, "rate limited"))
    .mockResolvedValue({ id: "after-limit", classes: [] });
  const { actor, dialog, remount } = await submitRecoverable();
  await actor.click(await dialog.findByRole("button", { name: "重试" }));
  await dialog.findByText(/尝试次数过多/);
  try {
    account.user.id = "another";
    remount();
    expect(await screen.findByLabelText("任务名称")).toHaveValue("");
    expect(screen.queryByText("晚间练习")).toBeNull();
  } finally {
    account.user.id = "u";
  }
  remount();
  await actor.click(await screen.findByRole("button", { name: "重试" }));
  await waitFor(() =>
    expect(c.push).toHaveBeenCalledWith("/teacher/tasks/after-limit")
  );
  expect(c.publishAssignment.mock.calls[2]![0]).toEqual(
    c.publishAssignment.mock.calls[0]![0]
  );
});
