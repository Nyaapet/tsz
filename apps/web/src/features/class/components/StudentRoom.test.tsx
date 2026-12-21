import { focusManager, onlineManager } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, beforeEach, it, expect, vi } from "vitest";
import { HttpError } from "@tsz/api-client";
import { renderWithProviders } from "@/test/render";
import { useStudentMembership } from "../student-membership";
import { StudentClassList, StudentRoom } from "./StudentRoom";

const c = vi.hoisted(() => ({
  me: vi.fn(),
  mine: vi.fn(),
  joined: vi.fn(),
  studentClass: vi.fn(),
  studentTasks: vi.fn(),
  studentTask: vi.fn(),
  studentSources: vi.fn(),
  sourceItems: vi.fn().mockResolvedValue({
    revision: 1,
    pagination: { page: 1, total_pages: 1 },
    items: [
      { item_id: "a", custom_word: { word: "apple", definition: "苹果" } },
      { item_id: "b", custom_word: { word: "pear", definition: "梨" } }
    ]
  }),
  studentReading: vi.fn(),
  studentMembers: vi.fn(),
  leave: vi.fn(),
  next: vi.fn(),
  replace: vi.fn(),
  interactionStats: vi.fn(),
  interactionStates: vi.fn(),
  tipStates: vi.fn(),
  setInteraction: vi.fn()
}));
vi.mock("@/lib/request", () => ({
  api: { auth: { me: c.me }, teacherClasses: c, wordList: c }
}));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (select: (s: unknown) => unknown) =>
      select({ user: { id: "u", roles: ["student"] } }),
    { getState: () => ({ user: { id: "u" } }) }
  )
}));
vi.mock("next/navigation", () => ({
  useRouter: () => c
}));
const room = {
  id: "c",
  name: "英语一班",
  teacher_name: "张老师",
  membership_id: "m",
  joined_at: "2026-12-01T00:00:00Z",
  code: "ABC123",
  active: true,
  member_count: 3,
  wordlist_count: 1,
  task_count: 2
};
const old = {
  id: "prior",
  name: "第一单元",
  kind: "daily",
  work: null,
  created_at: "2026-11-21T02:00:00Z"
};
const task = {
  ...old,
  id: "current",
  name: "第二单元",
  work: {
    kind: "daily",
    name: "第二单元",
    id: "work",
    class_names: ["英语一班"],
    status: "ready",
    today_total: 10,
    today_answered: 3,
    wordlists: [],
    progress: { total: 20, covered: 8, answered: 8, graded: 8, correct: 6 }
  }
};
const source = {
  id: "s",
  name: "课堂词汇",
  is_private: true,
  available: true,
  author_name: "张老师",
  interaction: "none",
  total: 8,
  covered: 4,
  item_count: 6,
  custom_count: 2
};
beforeEach(() => {
  vi.clearAllMocks();
  c.me.mockResolvedValue({
    learning_settings: { cefr_level: "Pre-A1", english_variant: "BrE" }
  });
  c.studentClass.mockResolvedValue(room);
  c.mine.mockResolvedValue({
    items: [{ class_id: "c", status: "approved" }],
    total: 1
  });
  c.studentTasks.mockResolvedValue({ items: [task, old], total: 2 });
});
it("只给已分配可练任务提供个人练习链接，打开列表不提前取题", async () => {
  renderWithProviders(<StudentRoom id="c" />);
  expect(await screen.findByRole("link", { name: "第一单元" })).toHaveAttribute(
    "href",
    "/student/classes/c?tab=tasks&task=prior"
  );
  expect(screen.getAllByRole("link", { name: "继续学习" })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "继续学习" })).toHaveAttribute(
    "href",
    "/student/class-tasks/work?class_id=c"
  );
  const current = within(
    screen.getByRole("link", { name: "第二单元" }).closest("li")!
  );
  expect(
    current.getByRole("progressbar", { name: "今日进度" })
  ).toHaveTextContent("30%");
  expect(current.getByText(/40%/)).not.toBeVisible();
  await userEvent.click(current.getByText(/今日进度/));
  expect(current.getByText(/40%/)).toBeVisible();
  const unassigned = within(
    screen.getByRole("link", { name: "第一单元" }).closest("li")!
  );
  expect(unassigned.getByText("未分配给我")).toBeVisible();
  expect(unassigned.queryByRole("progressbar")).toBeNull();
  expect(unassigned.queryByText(/%/)).toBeNull();
  expect(c.next).not.toHaveBeenCalled();
});
it("已分配但暂无目标时不显示百分比，也不提供练习入口", async () => {
  const work = {
    ...task.work,
    status: "empty",
    today_total: 0,
    today_answered: 0,
    progress: { total: 0, covered: 0, answered: 0, graded: 0, correct: 0 }
  };
  c.studentTasks.mockResolvedValue({ items: [{ ...task, work }], total: 1 });
  renderWithProviders(<StudentRoom id="c" />);
  const link = await screen.findByRole("link", { name: "第二单元" });
  expect(link.closest("li")).not.toHaveTextContent("%");
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.queryByRole("link", { name: /学习/ })).toBeNull();
});
it("失效任务保留总进度和简介入口，不能进入练习", async () => {
  c.studentTasks.mockResolvedValue({
    items: [{ ...task, work: { ...task.work, status: "expired" } }],
    total: 1
  });
  renderWithProviders(<StudentRoom id="c" />);
  expect(await screen.findByText("已失效")).toBeVisible();
  expect(screen.getByRole("progressbar", { name: "总进度" })).toHaveTextContent(
    "40%"
  );
  expect(screen.getByRole("link", { name: "第二单元" })).toHaveAttribute(
    "href",
    "/student/classes/c?tab=tasks&task=current"
  );
  expect(screen.queryByRole("link", { name: /学习/ })).toBeNull();
});
it("未分配的任务简介没有进度或做题入口", async () => {
  c.studentTask.mockResolvedValue(old);
  renderWithProviders(<StudentRoom id="c" task="prior" />);
  expect(await screen.findByText("未分配给我")).toBeVisible();
  expect(screen.getByText(/张老师/)).toBeVisible();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.queryByRole("link", { name: /学习/ })).toBeNull();
  expect(c.next).not.toHaveBeenCalled();
});
it("私密来源只进入本班详情，不发起公开互动查询", async () => {
  c.studentSources.mockResolvedValue({ items: [source], total: 1 });
  renderWithProviders(<StudentRoom id="c" tab="sources" />);
  expect(await screen.findByRole("link", { name: "课堂词汇" })).toHaveAttribute(
    "href",
    "/student/classes/c?tab=sources&source=s"
  );
  expect(c.interactionStats).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "点赞" })).toBeNull();
});
it("授权阅读只显示本词表的已练状态", async () => {
  c.studentReading.mockResolvedValue({
    source,
    units: [
      { word: "apple", definition: "苹果", covered: true },
      { word: "pear", definition: "梨", covered: false }
    ]
  });
  renderWithProviders(<StudentRoom id="c" tab="sources" source="s" />);
  expect(await screen.findByText("apple")).toBeVisible();
  expect(screen.getByText("梨")).toBeVisible();
  expect(c.studentReading).toHaveBeenCalledWith("c", "s", expect.anything());
  expect(c.sourceItems).toHaveBeenCalledWith(
    "student",
    "c",
    "s",
    expect.objectContaining({ page: 1 }),
    expect.anything()
  );
  expect(screen.getByRole("table")).toBeVisible();
  expect(screen.getByRole("button", { name: /作者顺序/ })).toBeVisible();
  expect(screen.queryByRole("link", { name: /编辑词表|开始练习/ })).toBeNull();
  expect(c.next).not.toHaveBeenCalled();
});
it("读取学习等级失败时隐藏词条，重试成功后恢复授权阅读", async () => {
  c.me.mockRejectedValueOnce(new Error("offline"));
  c.studentReading.mockResolvedValue({
    source,
    units: [{ word: "apple", definition: "苹果", covered: false }]
  });
  renderWithProviders(<StudentRoom id="c" tab="sources" source="s" />);
  expect(await screen.findByText(/阅读设置读取失败/)).toBeVisible();
  expect(screen.queryByText("apple")).toBeNull();
  await userEvent.setup().click(screen.getByRole("button", { name: "重试" }));
  expect(await screen.findByText("apple")).toBeVisible();
  expect(screen.queryByText(/阅读设置读取失败/)).toBeNull();
});
it("公开词表点赞按 ID 读取互动状态，点击操作不打开词表", async () => {
  c.studentSources.mockResolvedValue({
    items: [
      { ...source, is_private: false, interaction: "public" },
      source
    ].map((v, i) => (i ? { ...v, id: "private" } : v)),
    total: 2
  });
  c.interactionStats.mockResolvedValue({
    items: [
      { wordlist_id: "s", like_count: 6, favorite_count: 1, tip_amount: "3" }
    ]
  });
  c.interactionStates.mockResolvedValue({
    items: [{ wordlist_id: "s", liked: false, favorited: false }]
  });
  c.tipStates.mockResolvedValue({ items: [] });
  const user = userEvent.setup();
  renderWithProviders(<StudentRoom id="c" tab="sources" />);
  const like = await screen.findByRole("button", { name: "点赞" });
  await waitFor(() => expect(like).toBeEnabled());
  await user.click(like);
  expect(c.interactionStats).toHaveBeenCalledWith(["s"], expect.anything());
  expect(c.setInteraction).toHaveBeenCalledWith(
    "s",
    { kind: "like", active: true },
    expect.anything()
  );
  expect(c.studentReading).not.toHaveBeenCalled();
});
it("跨页定位按全班名次找到本人，保留并列名次", async () => {
  const item = {
    id: "r",
    student_name: "李同学",
    rank: 2,
    progress: 60,
    accuracy: 92,
    is_me: false,
    avatar_url: ""
  };
  c.studentMembers.mockImplementation((_: string, q: { page: number }) =>
    Promise.resolve({
      items: [
        q.page === 2
          ? { ...item, id: "me", student_name: "林同学", is_me: true }
          : item
      ],
      total: 23,
      my_rank: 2,
      my_tied: true,
      my_page: 2,
      has_task: true
    })
  );
  const user = userEvent.setup();
  renderWithProviders(<StudentRoom id="c" tab="members" />);
  expect(await screen.findByText(/并列第 2 名/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "定位到我" }));
  expect(await screen.findByText("林同学")).toBeVisible();
  expect(document.activeElement).toHaveTextContent("林同学");
  expect(c.studentMembers).toHaveBeenLastCalledWith(
    "c",
    expect.objectContaining({ sort: "progress", page: 2 }),
    expect.anything()
  );
});
it("成员请求失权时撤下整个班级内容", async () => {
  c.studentMembers.mockRejectedValue(new HttpError(403, "forbidden"));
  renderWithProviders(<StudentRoom id="c" tab="members" />);
  await waitFor(() => expect(c.studentMembers).toHaveBeenCalled());
  await waitFor(() => expect(screen.queryByText("ABC123")).toBeNull());
});
it("取消后不退班，确认退出最后一个班级回我的班级", async () => {
  c.leave.mockResolvedValue(undefined);
  c.mine
    .mockResolvedValueOnce({
      items: [{ class_id: "c", status: "approved" }],
      total: 1
    })
    .mockResolvedValue({
      items: [{ class_id: "c", status: "removed" }],
      total: 1
    });
  const user = userEvent.setup();
  renderWithProviders(<StudentRoom id="c" />);
  const leave = await screen.findByRole("button", { name: "更多" });
  expect(screen.getByRole("link", { name: "我的班级" })).toHaveAttribute(
    "href",
    "/student/classes"
  );
  await user.click(leave);
  await user.click(await screen.findByRole("menuitem", { name: "退出班级" }));
  const cancel = within(await screen.findByRole("dialog")).getByRole("button", {
    name: "取消"
  });
  await waitFor(() => expect(cancel).toHaveFocus());
  await user.click(cancel);
  expect(c.leave).not.toHaveBeenCalled();
  await user.click(leave);
  await user.click(await screen.findByRole("menuitem", { name: "退出班级" }));
  await user.click(
    within(await screen.findByRole("dialog")).getByRole("button", {
      name: "退出班级"
    })
  );
  await waitFor(() =>
    expect(c.replace).toHaveBeenCalledWith("/student/classes")
  );
  expect(c.leave).toHaveBeenCalledWith("c", "m");
});

it("退出响应丢失后重新核验，不能重放到新的成员关系", async () => {
  const user = userEvent.setup();
  c.leave.mockRejectedValueOnce(new Error("offline"));
  renderWithProviders(<StudentRoom id="c" />);
  await user.click(await screen.findByRole("button", { name: "更多" }));
  await user.click(await screen.findByRole("menuitem", { name: "退出班级" }));
  const modal = within(await screen.findByRole("dialog"));
  await user.click(modal.getByRole("button", { name: "退出班级" }));
  expect(await modal.findByRole("alert")).toBeVisible();
  c.studentClass.mockResolvedValue({ ...room, membership_id: "new" });
  await user.click(modal.getByRole("button", { name: "退出班级" }));
  await waitFor(() =>
    expect(c.replace).toHaveBeenCalledWith("/student/classes")
  );
  expect(c.leave).toHaveBeenCalledTimes(1);
});
it("来源已被老师移除时返回词表页并重新核验班级", async () => {
  c.studentReading.mockRejectedValueOnce(new HttpError(404, "missing"));
  renderWithProviders(<StudentRoom id="c" tab="sources" source="missing" />);
  await waitFor(() =>
    expect(c.replace).toHaveBeenCalledWith("/student/classes/c?tab=sources")
  );
  expect(c.studentClass).toHaveBeenCalledTimes(2);
});

function RefreshMembership() {
  useStudentMembership("u");
  return null;
}
it("菜单复核发现已离班时立即收起私密内容和班级码", async () => {
  c.studentReading.mockResolvedValue({
    source,
    units: [{ word: "apple", definition: "苹果", covered: false }]
  });
  const { rerender } = renderWithProviders(
    <>
      <StudentRoom id="c" source="s" />
      {null}
    </>
  );
  expect(await screen.findByText("apple")).toBeVisible();
  c.mine.mockResolvedValue({
    items: [{ class_id: "c", status: "removed" }],
    total: 1
  });
  rerender(
    <>
      <StudentRoom id="c" source="s" />
      <RefreshMembership />
    </>
  );
  await waitFor(() => expect(screen.queryByText("apple")).toBeNull());
  expect(screen.queryByText("课堂词汇")).toBeNull();
});
it("教师暂停保留退班入口，资格恢复后重新聚焦可查看班级", async () => {
  c.studentClass.mockResolvedValueOnce(room).mockResolvedValue({
    ...room,
    active: false,
    code: null,
    teacher_name: ""
  });
  c.studentTasks.mockRejectedValueOnce(new HttpError(404, "missing"));
  renderWithProviders(<StudentRoom id="c" />);
  await waitFor(() => expect(c.studentClass).toHaveBeenCalledTimes(2));
  const actor = userEvent.setup();
  await actor.click(await screen.findByRole("button", { name: "更多" }));
  expect(
    await screen.findByRole("menuitem", { name: "退出班级" })
  ).toBeVisible();
  await actor.keyboard("{Escape}");
  expect(screen.queryByText("ABC123")).toBeNull();

  c.studentClass.mockResolvedValue(room);
  try {
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(await screen.findByRole("link", { name: "第二单元" })).toBeVisible();
  } finally {
    focusManager.setFocused(undefined);
  }
});

it("词表页签替换当前路由，保留界面语言且不新增历史记录", async () => {
  const user = userEvent.setup();
  c.studentSources.mockResolvedValue({ items: [source], total: 1 });
  window.history.replaceState(null, "", "/student/classes/c?lang=zh-Hans");
  try {
    const { rerender } = renderWithProviders(<StudentRoom id="c" />);
    await user.click(await screen.findByRole("tab", { name: "词表 1" }));
    expect(c.replace).toHaveBeenCalledWith(
      "/student/classes/c?lang=zh-Hans&tab=sources",
      { scroll: false }
    );
    rerender(<StudentRoom id="c" tab="sources" />);
    expect(await screen.findByRole("link", { name: "课堂词汇" })).toBeVisible();
  } finally {
    window.history.replaceState(null, "", "/");
  }
});

it("上一个页签还未切换时，仍提交最后一次点击的页签", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "/student/classes/c");
  try {
    renderWithProviders(<StudentRoom id="c" tab="tasks" />);
    await user.click(await screen.findByRole("tab", { name: "词表 1" }));
    await user.click(screen.getByRole("tab", { name: "任务 2" }));

    expect(c.replace).toHaveBeenNthCalledWith(
      1,
      "/student/classes/c?tab=sources",
      { scroll: false }
    );
    expect(c.replace).toHaveBeenNthCalledWith(
      2,
      "/student/classes/c?tab=tasks",
      { scroll: false }
    );
  } finally {
    window.history.replaceState(null, "", "/");
  }
});

it("同一班级的路由参数变化时，以浏览器恢复的页签为准", async () => {
  c.studentSources.mockResolvedValue({ items: [source], total: 1 });
  const { rerender } = renderWithProviders(<StudentRoom id="c" tab="tasks" />);
  await screen.findByRole("link", { name: "第一单元" });

  rerender(<StudentRoom id="c" tab="sources" />);
  expect(await screen.findByRole("link", { name: "课堂词汇" })).toBeVisible();
  expect(screen.getByRole("tab", { name: "词表 1" })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  rerender(<StudentRoom id="c" tab="tasks" />);
  expect(await screen.findByRole("link", { name: "第一单元" })).toBeVisible();
});

it("选班页随菜单复核撤下旧班级，并读取刚获批的班级", async () => {
  const other = { ...room, id: "d", code: "NEW123", name: "新班级" };
  let resolve!: (value: { items: (typeof room)[]; total: number }) => void;
  const pending = new Promise<{ items: (typeof room)[]; total: number }>(
    (r) => {
      resolve = r;
    }
  );
  c.joined
    .mockResolvedValueOnce({ items: [room], total: 1 })
    .mockReturnValueOnce(pending);
  const { rerender } = renderWithProviders(
    <>
      <StudentClassList />
      {null}
    </>
  );
  expect(await screen.findByText("ABC123")).toBeVisible();
  c.mine.mockResolvedValue({
    items: [
      { class_id: "c", status: "removed" },
      { class_id: "d", status: "approved" }
    ],
    total: 2
  });
  rerender(
    <>
      <StudentClassList />
      <RefreshMembership />
    </>
  );
  await waitFor(() => expect(screen.queryByText("ABC123")).toBeNull());
  resolve({ items: [other], total: 1 });
  expect(await screen.findByText("NEW123")).toBeVisible();
  expect(screen.getByRole("link", { name: "查看任务" })).toHaveAttribute(
    "href",
    "/student/classes/d?tab=tasks"
  );
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "重新申请" }));
  expect(await screen.findByLabelText("班级码")).toHaveValue("");

  expect(screen.queryByText("ABC123")).toBeNull();
});
it("班级已有词表但本人未获授权时说明暂不可用", async () => {
  c.studentSources.mockResolvedValue({ items: [], total: 0 });
  renderWithProviders(<StudentRoom id="c" tab="sources" />);
  expect(await screen.findByText(/暂时无法查看本班词表/)).toBeVisible();
  expect(c.studentReading).not.toHaveBeenCalled();
});

it("断网时确认退班可取消，恢复网络后不会自动提交", async () => {
  const user = userEvent.setup();
  c.leave.mockRejectedValue(new TypeError("offline"));
  renderWithProviders(<StudentRoom id="c" />);
  await user.click(await screen.findByRole("button", { name: "更多" }));
  await user.click(await screen.findByRole("menuitem", { name: "退出班级" }));
  const modal = within(await screen.findByRole("dialog"));
  try {
    onlineManager.setOnline(false);
    await user.click(modal.getByRole("button", { name: "退出班级" }));
    expect(await modal.findByRole("alert")).toBeVisible();
    await user.click(modal.getByRole("button", { name: "取消" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    await act(async () => {
      onlineManager.setOnline(true);
    });
  }
  expect(c.leave).not.toHaveBeenCalled();
  expect(c.replace).not.toHaveBeenCalled();
});

it("已移除词表自动复核失败后手动重试回到词表页", async () => {
  const user = userEvent.setup();
  c.studentClass
    .mockResolvedValueOnce(room)
    .mockRejectedValueOnce(new HttpError(503, "offline"))
    .mockResolvedValue(room);
  c.studentReading.mockRejectedValue(new HttpError(404, "missing"));
  renderWithProviders(<StudentRoom id="c" source="missing" />);
  // Wait for the parent check to fail, not the initial missing child.
  expect(await screen.findByText(/加载失败/)).toBeVisible();
  await user.click(await screen.findByRole("button", { name: "重试" }));
  await waitFor(() =>
    expect(c.replace).toHaveBeenCalledWith("/student/classes/c?tab=sources")
  );
});

it("词表末页在翻页时被移除，自动返回仍有数据的最后一页", async () => {
  const user = userEvent.setup();
  const items = Array.from({ length: 8 }, (_, index) => ({
    ...source,
    id: String(index),
    name: "词表 " + index
  }));
  c.studentClass.mockResolvedValue({ ...room, wordlist_count: 9 });
  c.studentSources
    .mockResolvedValueOnce({ items, total: 9 })
    .mockResolvedValueOnce({ items: [], total: 8 })
    .mockResolvedValue({
      items: [{ ...items[0], name: "更新后的首份词表" }, ...items.slice(1)],
      total: 8
    });
  renderWithProviders(<StudentRoom id="c" tab="sources" />);
  await user.click(await screen.findByRole("button", { name: "下一页" }));
  expect(
    await screen.findByRole("link", { name: "更新后的首份词表" })
  ).toBeVisible();
  expect(screen.queryByText(/暂时无法查看本班词表/)).toBeNull();
});

function rankResult(name: string, rank: number) {
  return {
    total: 1,
    has_task: true,
    my_rank: rank,
    my_tied: false,
    my_page: 1,
    items: [
      {
        id: "me",
        is_me: true,
        student_name: name,
        rank,
        progress: 60,
        accuracy: 92,
        avatar_url: "",
        cefr_level: "A1",
        english_variant: "BrE"
      }
    ]
  };
}

const originalScrollIntoView = Element.prototype.scrollIntoView;
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterAll(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

async function chooseRanking(name: string) {
  fireEvent.click(screen.getByRole("combobox", { name: "成员排序" }));
  fireEvent.click(await screen.findByRole("option", { name }));
}

it("更换排序时保留搜索和榜单高度，失败原位重试后同步名次", async () => {
  const user = userEvent.setup();
  let fail!: (reason: unknown) => void;
  const slow = new Promise((_, reject) => {
    fail = reject;
  });
  const progress = rankResult("小满", 2);
  c.studentMembers.mockImplementation((_: string, params: { sort: string }) =>
    params.sort === "accuracy" ? slow : Promise.resolve(progress)
  );
  renderWithProviders(<StudentRoom id="c" tab="members" />);
  await screen.findByText("第 2 名");
  await user.type(screen.getByRole("searchbox"), "小满");
  await waitFor(() =>
    expect(c.studentMembers).toHaveBeenLastCalledWith(
      "c",
      expect.objectContaining({ q: "小满" }),
      expect.anything()
    )
  );
  await screen.findByText("第 2 名");

  const original = HTMLElement.prototype.getBoundingClientRect;
  const bounds = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
  bounds.mockImplementation(function (this: HTMLElement) {
    const rect = original.call(this);
    return this.getAttribute("aria-label") === "成员排名"
      ? { ...rect, height: 486 }
      : rect;
  });
  try {
    await chooseRanking("正确率从高到低");
    expect(await screen.findByText("正在更新排名…")).toBeVisible();
    const body = screen.getByRole("region", { name: "成员排名" });
    expect(body).toHaveStyle({ minHeight: "486px" });
    expect(screen.queryByText("第 2 名")).toBeNull();
    fail(new HttpError(503, "busy"));
    await screen.findByText(/加载失败/);
    expect(body).toHaveStyle({ minHeight: "486px" });
    expect(screen.getByRole("searchbox")).toHaveValue("小满");
    expect(screen.getByRole("combobox", { name: "成员排序" })).toHaveFocus();
    c.studentMembers.mockResolvedValueOnce(rankResult("小满", 1));
    await user.click(screen.getByRole("button", { name: "重试" }));
    expect(await screen.findByText("第 1 名")).toBeVisible();
    expect(screen.getByText(/我的正确率排名/)).toBeVisible();
    expect(body.style.minHeight).toBe("");
    expect(c.studentMembers).toHaveBeenLastCalledWith(
      "c",
      expect.objectContaining({ sort: "accuracy", q: "小满", page: 1 }),
      expect.anything()
    );
  } finally {
    bounds.mockRestore();
  }
});

it("手机更多菜单保留加入时间和退班确认", async () => {
  const user = userEvent.setup();
  renderWithProviders(<StudentRoom id="c" />);
  await user.click(await screen.findByRole("button", { name: "更多" }));
  const menu = within(await screen.findByRole("menu"));
  expect(menu.getByText("加入时间")).toBeVisible();
  await user.click(menu.getByRole("menuitem", { name: "退出班级" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText(/ABC123/)).toBeVisible();
  await waitFor(() =>
    expect(dialog.getByRole("button", { name: "取消" })).toHaveFocus()
  );
  await user.click(dialog.getByRole("button", { name: "取消" }));
  expect(screen.getByRole("button", { name: "更多" })).toHaveFocus();
  expect(c.leave).not.toHaveBeenCalled();
});

it("快速切回进度排序时，迟到的正确率结果不会替换当前名次", async () => {
  let finishAccuracy!: (result: ReturnType<typeof rankResult>) => void;
  const slowAccuracy = new Promise<ReturnType<typeof rankResult>>((resolve) => {
    finishAccuracy = resolve;
  });
  c.studentMembers.mockImplementation(
    (_: string, { sort }: { sort: string }) =>
      sort === "accuracy"
        ? slowAccuracy
        : Promise.resolve(rankResult("小满", 2))
  );
  renderWithProviders(<StudentRoom id="c" tab="members" />);
  await screen.findByText("第 2 名");
  await chooseRanking("正确率从高到低");
  await screen.findByText("正在更新排名…");
  await chooseRanking("学习进度从高到低");
  expect(await screen.findByText("第 2 名")).toBeVisible();
  await act(async () => finishAccuracy(rankResult("小满", 1)));
  expect(screen.getByText(/我的进度排名/)).toBeVisible();
  expect(screen.queryByText("第 1 名")).toBeNull();
});

it("排序完成后清空搜索，重新加载成员时使用普通加载状态", async () => {
  const user = userEvent.setup();
  let finishSearch!: (result: ReturnType<typeof rankResult>) => void;
  const slowSearch = new Promise<ReturnType<typeof rankResult>>((resolve) => {
    finishSearch = resolve;
  });
  c.studentMembers.mockResolvedValue(rankResult("所有成员", 2));
  renderWithProviders(<StudentRoom id="c" tab="members" />);
  await screen.findByText("我的进度排名");

  c.studentMembers.mockResolvedValueOnce(rankResult("所有成员", 1));
  await chooseRanking("正确率从高到低");
  await screen.findByText("我的正确率排名");

  const search = screen.getByRole("searchbox");
  c.studentMembers.mockResolvedValueOnce(rankResult("小满", 1));
  await user.type(search, "小满");
  await screen.findByText("小满");

  c.studentMembers.mockReturnValueOnce(slowSearch);
  await user.clear(search);
  await waitFor(() =>
    expect(c.studentMembers).toHaveBeenLastCalledWith(
      "c",
      expect.objectContaining({ sort: "accuracy", q: "", page: 1 }),
      expect.anything()
    )
  );
  const ranking = within(screen.getByRole("region", { name: "成员排名" }));
  expect(ranking.getByRole("status")).toHaveTextContent("正在加载…");
  await act(async () => finishSearch(rankResult("所有成员", 1)));
  expect(await screen.findByText("所有成员")).toBeVisible();
});

it("从任务入口返回时等已加入班级加载后恢复列表位置", async () => {
  c.joined.mockResolvedValue({ items: [room], total: 1 });
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("scrollY", 460);
  try {
    const view = renderWithProviders(<StudentClassList />);
    const link = await screen.findByRole("link", { name: "查看任务" });
    link.addEventListener("click", (e) => e.preventDefault());
    await userEvent.setup().click(link);
    view.rerender(<div />);
    vi.stubGlobal("scrollY", 0);
    view.rerender(<StudentClassList />);
    await screen.findByText("ABC123");
    expect(scroll).toHaveBeenCalledWith(0, 460);
  } finally {
    scroll.mockRestore();
    vi.unstubAllGlobals();
  }
});

it("提前结束的作业按整轮显示已交进度，不再提供主练或补练", async () => {
  c.studentTasks.mockResolvedValue({
    items: [
      {
        ...task,
        work: {
          ...task.work,
          assignment_version: 2,
          status: "ended",
          can_remedy: false
        }
      }
    ],
    total: 1
  });
  renderWithProviders(<StudentRoom id="c" />);
  expect(await screen.findByText("老师已结束")).toBeVisible();
  expect(screen.getByRole("progressbar")).toHaveTextContent("40%");
  expect(screen.queryByRole("link", { name: /继续学习|补练/ })).toBeNull();
});
