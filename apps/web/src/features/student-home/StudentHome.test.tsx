import { HttpError } from "@tsz/api-client";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import type { LearningTaskDetail, User } from "@tsz/types";
import { renderWithProviders } from "@/test/render";
import { useUserStore } from "@/stores/user";
import { StudentHome } from "./StudentHome";
import { LearningPreferences } from "./LearningPreferences";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => "/student/home"
}));

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  featured: vi.fn(),
  plansList: vi.fn(),
  me: vi.fn(),
  course: vi.fn(),
  practice: vi.fn(),
  promote: vi.fn(),
  push: vi.fn(),
  save: vi.fn()
}));
vi.mock("@/lib/request", () => ({
  api: {
    freePractice: {
      open: async () => ({ question: null, lists: [], total: 0 })
    },
    learning: { list: mocks.list },
    learningPlans: {
      starterCourse: mocks.course,
      starterPractice: mocks.practice,
      overview: async () => {
        throw new HttpError(404, "API missing");
      },
      list: mocks.plansList,
      featured: mocks.featured
    },
    auth: {
      promote: mocks.promote,
      me: mocks.me,
      updateEnglishVariant: mocks.save
    },
    coins: { wallet: vi.fn().mockResolvedValue({ balance: "5" }) },
    teacherCertification: {
      notifications: vi
        .fn()
        .mockResolvedValue({ items: [], total: 0, unread_count: 0 })
    }
  }
}));
async function openPreferences(actions: ReturnType<typeof userEvent.setup>) {
  if (!screen.queryByRole("menu"))
    fireEvent.click(screen.getByRole("button", { name: "账户菜单" }), {
      detail: 0
    });
  await actions.click(
    await screen.findByRole("menuitem", { name: "偏好设置" })
  );
}

const user: User = {
  id: "student-a",
  display_name: "同学",
  phone: "13800138000",
  roles: ["student"],
  avatar_url: "",
  active_role: "student"
};
const detail: LearningTaskDetail = {
  task: {
    id: "task-a",
    name: "日常英语",
    task_type: "daily",
    wordlist_ids: ["words"],
    daily_question_count: 20,
    ends_at: null,
    state: "active",
    revision: 1,
    created_at: "2026-10-13T00:00:00Z"
  },
  server_time: "2026-10-13T00:00:00Z",
  business_day: "2026-10-13",
  timezone: "Asia/Shanghai",
  current_run: {
    id: "run-a",
    task_id: "task-a",
    task_type: "daily",
    state: "active",
    question_type: "definition_spelling",
    task_revision: 1,
    business_day: "2026-10-13",
    expires_at: null,
    started_at: "2026-10-13T00:00:00Z",
    server_time: "2026-10-13T00:00:00Z",
    settings: { cefr_level: "A2", english_variant: "BrE" },
    target_count: 20,
    answered_count: 12,
    correct_count: 8,
    generation_version: "v1",
    grading_version: "v1",
    completion_id: null
  }
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.course.mockResolvedValue({
    total_count: 0,
    next_group: null,
    review_group: null
  });
  mocks.featured.mockRejectedValue(new HttpError(404, "API missing"));
  mocks.plansList.mockRejectedValue(new HttpError(404, "API missing"));
  useUserStore.setState({ user, hydrated: true, onboarded: true });
  mocks.list.mockResolvedValue({
    items: [detail],
    pagination: { total: 1, total_pages: 1 }
  });
  mocks.me.mockResolvedValue({
    user,
    active_role: "student",
    onboarded: true,
    learning_settings: { cefr_level: "A2", english_variant: "BrE" }
  });
  mocks.save.mockResolvedValue({
    onboarded: true,
    learning_settings: { cefr_level: "A2", english_variant: "AmE" }
  });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  });
});

it("首页直接使用推荐计划，空结果不再请求列表", async () => {
  mocks.featured
    .mockResolvedValueOnce({
      plan: { ...detail, mode: "mastery_v1", can_start: true, status: "ready" }
    })
    .mockResolvedValueOnce({ plan: null });
  const view = renderWithProviders(<StudentHome />);
  expect(await screen.findByRole("link", { name: "继续练习" })).toHaveAttribute(
    "href",
    "/student/practice/run-a"
  );
  view.rerender(<StudentHome key="empty" />);
  await screen.findByRole("link", { name: "创建学习任务" });
  expect(mocks.plansList).not.toHaveBeenCalled();
  expect(mocks.list).not.toHaveBeenCalled();
});

it("摘要请求失败时展示重试，避免再次请求完整列表", async () => {
  mocks.featured.mockRejectedValueOnce(new HttpError(503, "busy"));
  renderWithProviders(<StudentHome />);
  await screen.findByRole("alert");
  expect(mocks.plansList).not.toHaveBeenCalled();
});

it("展示真实轮次进度并链接既有练习，不创建新轮次", async () => {
  renderWithProviders(<StudentHome />);
  expect(
    await screen.findByRole("heading", { name: "日常英语" })
  ).toBeInTheDocument();
  expect(
    screen.getByRole("progressbar", { name: "本轮答题进度" })
  ).toHaveAttribute("aria-valuenow", "12");
  expect(screen.getByRole("link", { name: "继续练习" })).toHaveAttribute(
    "href",
    "/student/practice/run-a"
  );
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href"))
  ).not.toContain("/student/review");
});

it("读取失败可重试，成功后的空态才提供创建任务入口", async () => {
  mocks.list.mockRejectedValueOnce(new Error("offline"));
  renderWithProviders(<StudentHome />);
  expect(await screen.findByRole("alert")).toHaveTextContent("读取失败");
  expect(
    screen.queryByRole("link", { name: "创建学习任务" })
  ).not.toBeInTheDocument();
  mocks.list.mockResolvedValue({
    items: [],
    pagination: { total: 0, total_pages: 0 }
  });
  fireEvent.click(screen.getByRole("button", { name: "重新读取" }));
  expect(
    await screen.findByRole("link", { name: "创建学习任务" })
  ).toHaveAttribute("href", "/student/tasks/new");
});

it("重新读取失败时不沿用缓存任务的副标题", async () => {
  const view = renderWithProviders(<StudentHome />);
  await screen.findByRole("heading", { name: "日常英语" });
  expect(screen.getByText("每日任务 · 1 个词表")).toBeInTheDocument();
  mocks.list.mockRejectedValueOnce(new Error("offline"));
  view.rerender(<StudentHome key="remount" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("读取失败");
  expect(screen.queryByText("每日任务 · 1 个词表")).not.toBeInTheDocument();
  expect(screen.getByText("学习首页")).toBeInTheDocument();
});

it.each(["expired", "invalidated", "cancelled"] as const)(
  "%s 轮次不提供继续练习",
  async (state) => {
    mocks.list.mockResolvedValue({
      items: [{ ...detail, current_run: { ...detail.current_run, state } }]
    });
    renderWithProviders(<StudentHome />);
    expect(
      await screen.findByRole("link", { name: "查看任务" })
    ).toHaveAttribute("href", "/student/tasks/task-a");
    expect(
      screen.queryByRole("link", { name: "继续练习" })
    ).not.toBeInTheDocument();
  }
);

it("左右面板互斥，Esc 关闭后返回触发器，外部点击关闭", async () => {
  const actions = userEvent.setup({ skipHover: true });
  renderWithProviders(<StudentHome />);
  await screen.findByText("日常英语");
  await actions.click(screen.getByRole("button", { name: "学习菜单" }));
  const menu = screen.getByRole("dialog", { name: "学习菜单" });
  expect(within(menu).getByRole("link", { name: "我的词表" })).toHaveAttribute(
    "href",
    "/account/wordlists"
  );
  await openPreferences(actions);
  expect(
    screen.queryByRole("dialog", { name: "学习菜单" })
  ).not.toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "偏好设置" })).toBeInTheDocument();
  await actions.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  );
  expect(screen.getByRole("button", { name: "账户菜单" })).toHaveFocus();
  await actions.click(screen.getByRole("button", { name: "学习菜单" }));
  await actions.click(screen.getByRole("heading", { level: 1 }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("外观立即生效不提交学习偏好，英美选择仍需明确保存", async () => {
  const actions = userEvent.setup({ skipHover: true });
  renderWithProviders(<StudentHome />);
  await openPreferences(actions);
  await screen.findByRole("radio", { name: "英式英语" });
  expect(screen.getByRole("button", { name: "保存学习偏好" })).toBeDisabled();
  await actions.click(screen.getByRole("button", { name: "深色" }));
  expect(mocks.save).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "保存学习偏好" })).toBeDisabled();
  await actions.click(screen.getByRole("radio", { name: "美式英语" }));
  expect(mocks.save).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "保存学习偏好" })).toBeEnabled();
  await actions.click(screen.getByRole("radio", { name: "英式英语" }));
  expect(screen.getByRole("button", { name: "保存学习偏好" })).toBeDisabled();
  await actions.click(screen.getByRole("button", { name: "跟随系统" }));
});

it("保存偏好保留固定难度，失败保留选择并支持重试，重新打开读取服务端结果", async () => {
  const actions = userEvent.setup({ skipHover: true });
  mocks.save.mockRejectedValueOnce(new Error("offline"));
  renderWithProviders(<StudentHome />);
  await openPreferences(actions);
  await actions.click(await screen.findByRole("radio", { name: "美式英语" }));
  await actions.click(screen.getByRole("button", { name: "保存学习偏好" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("保存失败");
  expect(mocks.me).toHaveBeenCalledTimes(2); // 网络失败后先回读，不自动重发
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("radio", { name: "美式英语" })).toBeChecked();
  await actions.click(screen.getByRole("button", { name: "保存学习偏好" }));
  await screen.findByText("英美偏好已保存");
  expect(mocks.save).toHaveBeenLastCalledWith({
    english_variant: "AmE"
  });
  mocks.me.mockResolvedValue({
    user,
    onboarded: true,
    learning_settings: { cefr_level: "A2", english_variant: "AmE" }
  });
  await actions.click(screen.getByRole("button", { name: "关闭偏好设置" }));
  await openPreferences(actions);
  await waitFor(() => expect(mocks.me).toHaveBeenCalledTimes(3));
  expect(await screen.findByRole("radio", { name: "美式英语" })).toBeChecked();
});

it("切换账号后关闭旧浮层并读取新账号任务，迟到的保存不覆盖新账号偏好", async () => {
  let finish!: (value: unknown) => void;
  mocks.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const actions = userEvent.setup({ skipHover: true });
  renderWithProviders(<StudentHome />);
  await openPreferences(actions);
  await actions.click(await screen.findByRole("radio", { name: "美式英语" }));
  await actions.click(screen.getByRole("button", { name: "保存学习偏好" }));
  expect(screen.getByRole("button", { name: "保存中…" })).toBeDisabled();
  mocks.list.mockResolvedValue({ items: [] });
  const nextUser = { ...user, id: "student-b" };
  mocks.me.mockResolvedValue({
    user: nextUser,
    onboarded: true,
    learning_settings: { cefr_level: "B1", english_variant: "BrE" }
  });
  act(() => useUserStore.setState({ user: nextUser }));
  await screen.findByRole("link", { name: "创建学习任务" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await act(async () =>
    finish({
      onboarded: true,
      learning_settings: { cefr_level: "A2", english_variant: "AmE" }
    })
  );
  await openPreferences(actions);
  expect(await screen.findByRole("radio", { name: "英式英语" })).toBeChecked();
  expect(screen.getByText("B1").closest("p")).toHaveTextContent("当前难度：B1");
  expect(screen.queryByText("日常英语")).not.toBeInTheDocument();
});

it("覆盖计划的每日完成不冒充整轮完成，跨日无 run 的整轮完成仍可进入详情", async () => {
  mocks.featured.mockRejectedValue(
    new HttpError(400, "old route", [], "invalid_path_parameter")
  );
  const plan = {
    ...detail,
    mode: "coverage_v1",
    status: "today_completed",
    can_start: false,
    current_cycle: {
      id: "cycle",
      state: "active",
      covered_count: 20,
      total_count: 35
    }
  };
  mocks.plansList.mockResolvedValue({
    items: [
      { ...plan, current_run: { ...detail.current_run, state: "completed" } }
    ],
    pagination: { total: 1, total_pages: 1 }
  });
  const view = renderWithProviders(<StudentHome />);
  await screen.findByText("今日已完成");
  expect(screen.queryByText("本轮已完成")).not.toBeInTheDocument();
  mocks.plansList.mockResolvedValue({
    items: [
      {
        ...plan,
        status: "cycle_completed",
        current_run: null,
        current_cycle: {
          ...plan.current_cycle,
          state: "completed",
          covered_count: 35
        }
      }
    ],
    pagination: { total: 1, total_pages: 1 }
  });
  view.rerender(<StudentHome key="next-day" />);
  await screen.findByText("本轮已完成");
  expect(screen.getByRole("link", { name: "查看任务" })).toHaveAttribute(
    "href",
    "/student/tasks/task-a"
  );
});

it("快捷设置保持打开时，换号后丢弃前一账号未保存的口音", async () => {
  const view = renderWithProviders(
    <LearningPreferences userId={user.id} accentOnly />
  );
  fireEvent.click(await screen.findByRole("radio", { name: "美式英语" }));
  const nextUser = { ...user, id: "student-b" };
  mocks.me.mockResolvedValue({
    user: nextUser,
    onboarded: true,
    learning_settings: { cefr_level: "C1", english_variant: "BrE" }
  });
  act(() => useUserStore.setState({ user: nextUser }));
  view.rerender(<LearningPreferences userId={nextUser.id} accentOnly />);
  await screen.findByText("C1");
  expect(screen.getByRole("radio", { name: "英式英语" })).toBeChecked();
  expect(screen.getByRole("button", { name: "保存学习偏好" })).toBeDisabled();
});

it("首页词表直练显示待练词数，并接着上次的练习", async () => {
  mocks.featured.mockResolvedValue({
    plan: {
      ...detail,
      task: { ...detail.task, task_type: "longterm" },
      mode: "adaptive_v1",
      status: "ready",
      can_start: true,
      current_cycle: { state: "active", covered_count: 15, total_count: 20 },
      current_run: {
        ...detail.current_run,
        answered_count: 40,
        target_count: 45
      }
    }
  });
  renderWithProviders(<StudentHome />);
  expect(await screen.findByText(/剩余 5 个词/)).toBeVisible();
  expect(screen.getByRole("progressbar")).toHaveTextContent("75%");
  expect(screen.getByRole("link", { name: "继续练习" })).toHaveAttribute(
    "href",
    "/student/practice/run-a"
  );
});

it("能力长期任务完成一批后可继续时，进入任务并展示已确认能力数", async () => {
  mocks.featured.mockResolvedValueOnce({
    plan: {
      ...detail,
      mode: "skill_v1",
      task: { ...detail.task, task_type: "longterm" },
      can_start: true,
      status: "ready",
      current_run: { ...detail.current_run, state: "completed" },
      current_cycle: { state: "active", total_count: 12, covered_count: 2 }
    }
  });
  renderWithProviders(<StudentHome />);
  expect(await screen.findByRole("link", { name: "查看任务" })).toHaveAttribute(
    "href",
    "/student/tasks/task-a"
  );
  expect(screen.getByRole("progressbar", { name: /跨天确认/ })).toHaveAttribute(
    "aria-valuenow",
    "2"
  );
});

const intro = {
  id: "g1",
  position: 1,
  title: "小动物",
  level: "Pre-A1",
  fingerprint: "v1",
  active_run_id: null,
  words: ["cat", "dog", "fish", "bird", "rabbit"].map((spelling, i) => ({
    spelling,
    meaning: ["猫", "狗", "鱼", "鸟", "兔子"][i]
  }))
};
it("启蒙首课不要求先建计划，保持原来的学习入口", async () => {
  mocks.course.mockResolvedValue({
    completed_count: 0,
    total_count: 20,
    next_group: intro,
    review_group: null
  });
  renderWithProviders(<StudentHome />);
  expect(await screen.findByText("小动物")).toBeInTheDocument();
  expect(screen.getByText("cat")).toBeInTheDocument();
  expect(screen.getByText("兔子")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "开始单选练习" })).toBeEnabled();
  expect(mocks.practice).not.toHaveBeenCalled();
});

it("已开始的课程恢复原练习，不创建重复任务", async () => {
  mocks.practice.mockResolvedValue({ active_run_id: "active" });
  mocks.course.mockResolvedValue({
    completed_count: 0,
    total_count: 20,
    next_group: { ...intro, active_run_id: "active" },
    review_group: null
  });
  renderWithProviders(<StudentHome />);
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: "继续本组练习" }));
  expect(mocks.practice).toHaveBeenCalledWith(
    { group_id: "g1", fingerprint: "v1" },
    expect.anything()
  );
  expect(mocks.push).toHaveBeenCalledWith(
    "/student/practice/active?from=starter"
  );
});

it("晋级需要二次确认并保留口音", async () => {
  mocks.me.mockResolvedValue({
    user,
    active_role: "student",
    onboarded: true,
    learning_settings: { cefr_level: "Pre-A1", english_variant: "AmE" }
  });
  mocks.promote.mockResolvedValue({
    onboarded: true,
    learning_settings: { cefr_level: "A1", english_variant: "AmE" }
  });
  renderWithProviders(<LearningPreferences userId={user.id} accentOnly />);
  const actor = userEvent.setup();
  await actor.click(await screen.findByRole("button", { name: "升入 A1" }));
  expect(mocks.promote).not.toHaveBeenCalled();
  await actor.click(screen.getByRole("button", { name: "取消" }));
  expect(mocks.promote).not.toHaveBeenCalled();
  await actor.click(screen.getByRole("button", { name: "升入 A1" }));
  await actor.click(screen.getByRole("button", { name: "确认升入 A1" }));
  await waitFor(() => expect(mocks.promote).toHaveBeenCalledTimes(1));
  expect(mocks.promote).toHaveBeenCalledWith({
    target_level: "A1",
    idempotency_key: expect.any(String)
  });
});

it("课程网络失败后可以重新检查并恢复五词", async () => {
  mocks.course
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValue({
      total_count: 20,
      completed_count: 0,
      next_group: intro
    });
  renderWithProviders(<StudentHome />);
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: "重新检查" }));
  expect(await screen.findByText("小动物")).toBeInTheDocument();
});
it("晋级请求未完成时不能同时换口音", async () => {
  mocks.me.mockResolvedValue({
    user,
    active_role: "student",
    onboarded: true,
    learning_settings: { cefr_level: "Pre-A1", english_variant: "BrE" }
  });
  mocks.promote.mockImplementationOnce(() => new Promise(() => {}));
  renderWithProviders(<LearningPreferences userId={user.id} accentOnly />);
  const actor = userEvent.setup();
  await actor.click(await screen.findByRole("button", { name: "升入 A1" }));
  await actor.click(screen.getByRole("button", { name: "确认升入 A1" }));
  await waitFor(() =>
    expect(screen.getByRole("radio", { name: "美式英语" })).toBeDisabled()
  );
});

it("读取偏好失败时可以重试听读准备", async () => {
  mocks.me.mockRejectedValueOnce(new TypeError("offline"));
  mocks.course.mockResolvedValue({
    completed_count: 0,
    total_count: 20,
    next_group: intro,
    review_group: null
  });
  renderWithProviders(<StudentHome />);
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: "重新检查" }));
  await waitFor(() => expect(mocks.me).toHaveBeenCalledTimes(2));
});

it("晋级响应中断时回读本人的新等级和口音，避免重复提交", async () => {
  const profile = { user, active_role: "student", onboarded: true };
  mocks.me
    .mockResolvedValueOnce({
      ...profile,
      learning_settings: { cefr_level: "Pre-A1", english_variant: "BrE" }
    })
    .mockResolvedValue({
      ...profile,
      learning_settings: { cefr_level: "A1", english_variant: "AmE" }
    });
  mocks.promote.mockRejectedValueOnce(new TypeError("offline"));
  renderWithProviders(<LearningPreferences userId={user.id} accentOnly />);
  const actor = userEvent.setup();
  await actor.click(await screen.findByRole("button", { name: "升入 A1" }));
  await actor.click(screen.getByRole("button", { name: "确认升入 A1" }));
  expect(await screen.findByRole("link", { name: /已升入 A1/ })).toBeVisible();
  expect(screen.getByRole("radio", { name: "美式英语" })).toBeChecked();
  expect(mocks.promote).toHaveBeenCalledTimes(1);
});
