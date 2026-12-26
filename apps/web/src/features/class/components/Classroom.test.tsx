import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import type { MouseEvent } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import {
  StudentClasses as ClassTaskPanel,
  StudentExercise,
  StudentWorkDetails,
  useStudentClassList
} from "./StudentClasses";
import { StudentClassList } from "./StudentRoom";
import { HttpError } from "@tsz/api-client";
import { DictationAudio } from "@/features/task/components/DictationPrompt";
import { TaskManager, TeacherTaskDetail } from "./TeacherTasks";
import type { ClassTask } from "@tsz/types";
import { ClassDetail } from "./ClassDetail";
import { ChooseSources } from "./Sources";
import { StudentResult } from "./AssignmentReport";
function StudentClasses({ userId }: { userId: string }) {
  const list = useStudentClassList(userId);
  return <ClassTaskPanel list={list} />;
}

afterEach(() => window.history.replaceState(null, "", "/"));

const c = vi.hoisted(() => ({
  mine: vi.fn(),
  work: vi.fn(),
  workDetail: vi.fn(),
  lookup: vi.fn(),
  apply: vi.fn(),
  overview: vi.fn().mockResolvedValue(null),
  next: vi.fn(),
  answer: vi.fn(),
  submitTranslation: vi.fn(),
  translation: vi.fn(),
  detail: vi.fn(),
  updateCampus: vi.fn(),
  members: vi.fn(),
  sources: vi.fn(),
  source: vi.fn(),
  sourceItems: vi.fn(),
  previewSources: vi.fn(),
  saveSources: vi.fn(),
  library: vi.fn(),
  wordlistSelection: vi.fn(),
  wordlistMatches: vi.fn(),
  applications: vi.fn(),
  review: vi.fn(),
  removeMember: vi.fn(),
  tasks: vi.fn(),
  task: vi.fn(),
  endTask: vi.fn(),
  nextRemedy: vi.fn(),
  answerRemedy: vi.fn(),
  dictationAudio: vi.fn(),
  study: vi.fn()
}));
vi.mock("@/lib/request", () => ({
  api: {
    learningPlans: { overview: c.overview },
    teacherClasses: c,
    wordList: { library: { list: c.library } }
  }
}));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (select: (s: unknown) => unknown) =>
      select({ user: { id: "u", roles: ["student"] } }),
    { getState: () => ({ user: { id: "u" } }) }
  )
}));
vi.mock("@/features/practice/components/FollowAlongQuestion", () => ({
  FollowAlongQuestion: ({
    question,
    onAdvance
  }: {
    question: { word: string };
    onAdvance: (attempt: null, event: MouseEvent) => void;
  }) => (
    <button type="button" onClick={(event) => onAdvance(null, event)}>
      跳过 {question.word}
    </button>
  )
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
const progress = { total: 1, covered: 0, correct: 0, graded: 0, answered: 0 };
it("在我的班级核对班级码后提交申请，并在列表显示审核状态", async () => {
  const item = {
    class_id: "c",
    class_name: "一班",
    campus_name: "北校区",
    teacher_name: "于老师",
    status: "none"
  };
  const pending = { ...item, status: "pending" };
  c.mine
    .mockResolvedValueOnce({ items: [], total: 0 })
    .mockResolvedValueOnce({ items: [pending], total: 1 });
  c.lookup.mockResolvedValue(item);
  c.apply.mockResolvedValue(pending);
  const actor = userEvent.setup();
  renderWithProviders(<StudentClassList />);
  expect(await screen.findByText("还没有班级")).toBeVisible();
  const empty = screen.getByRole("group", { name: "还没有班级" });
  await actor.click(within(empty).getByRole("button", { name: "加入班级" }));
  const modal = within(await screen.findByRole("dialog"));
  const code = modal.getByLabelText("班级码");
  await actor.type(code, "abc");
  expect(modal.getByRole("button", { name: "核对班级" })).toBeDisabled();
  expect(code).toHaveAccessibleDescription(/6.*字母.*数字/);
  await actor.type(code, "123");
  await actor.click(modal.getByRole("button", { name: "核对班级" }));
  await modal.findByText("一班");
  expect(c.apply).not.toHaveBeenCalled();
  await actor.clear(code);
  expect(modal.queryByRole("button", { name: "提交申请" })).toBeNull();
  await actor.type(code, "def345");
  await actor.click(modal.getByRole("button", { name: "核对班级" }));
  await actor.click(await modal.findByRole("button", { name: "提交申请" }));
  await waitFor(() => expect(c.apply).toHaveBeenCalledWith("DEF345"));
  expect(await modal.findByText("等待审核")).toBeVisible();
  await actor.click(modal.getByRole("button", { name: "关闭" }));
  expect(await screen.findByText("等待审核")).toBeVisible();
  expect(screen.getByRole("heading", { name: "入班申请" })).toBeVisible();
  expect(screen.getByText("一班")).toBeVisible();
  expect(screen.getByText(/于老师.*北校区/)).toBeVisible();
  expect(screen.queryByText("还没有班级")).toBeNull();
  expect(screen.getByRole("button", { name: "加入班级" })).toBeVisible();
});
it.each([-12, 98])(
  "横屏软键盘仅剩 %i 像素可视空间时收起键盘并保留班级码",
  async (height) => {
    const viewport = Object.assign(new EventTarget(), {
      height: 376,
      offsetTop: 0,
      scale: 1
    });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 714);
    c.mine.mockResolvedValueOnce({ items: [], total: 0 });
    const actor = userEvent.setup();
    const view = renderWithProviders(<StudentClassList />);
    try {
      expect(screen.queryByRole("button", { name: "加入班级" })).toBeNull();
      await actor.click(
        await screen.findByRole("button", { name: "加入班级" })
      );
      const dialog = await screen.findByRole("dialog", { name: "加入班级" });
      const modal = within(dialog);
      const code = modal.getByLabelText("班级码");
      const close = modal.getByRole("button", { name: "关闭" });
      code.getBoundingClientRect = () => new DOMRect(0, 155, 330, 42);
      close.getBoundingClientRect = () => new DOMRect(0, 87, 36, 36);
      await actor.type(code, "abc123");
      expect(code).toHaveFocus();

      vi.stubGlobal("innerHeight", 292);
      viewport.height = height;
      viewport.dispatchEvent(new Event("resize"));

      await waitFor(() => expect(close).toHaveFocus());
      expect(dialog).toBeVisible();
      expect(code).toHaveValue("ABC123");
      expect(modal.getByRole("button", { name: "核对班级" })).toBeEnabled();
    } finally {
      view.unmount();
      vi.unstubAllGlobals();
    }
  }
);

it("提交网络失败后复用作答凭据，按服务端判定展示答案", async () => {
  c.next.mockResolvedValue({
    work: {
      id: "t",
      name: "水果",
      class_names: ["一班"],
      kind: "fixed",
      status: "ready",
      progress,
      wordlists: ["水果"]
    },
    question: { id: "q", definition: "苹果", options: [], part_of_speech: "n." }
  });
  c.answer
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ correct: false, answer: "apple" });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="t" />);
  await actor.type(await screen.findByLabelText("英文答案"), "pear");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("alert");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  expect(await screen.findByText("apple")).toBeVisible();
  expect(c.answer.mock.calls[1]).toEqual(c.answer.mock.calls[0]);
  expect(c.answer.mock.calls[0]).toEqual([
    "t",
    { question_id: "q", answer: "pear", idempotency_key: expect.any(String) }
  ]);
});
it("移除最后一份词表须预览暂停后携带版本确认", async () => {
  c.detail.mockResolvedValue({
    id: "c",
    name: "一班",
    wordlist_count: 1,
    member_count: 2,
    code: "ABC123",
    created_at: "2026-01-01"
  });
  c.sources.mockResolvedValue({
    revision: 5,
    items: [{ id: "s", name: "水果", available: true, other_task_count: 2 }]
  });
  c.previewSources.mockResolvedValue({
    fingerprint: "fp",
    member_count: 2,
    added: 0,
    removed: 1,
    private_count: 0,
    min_questions: 0,
    max_questions: 0
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  await actor.click(await screen.findByRole("button", { name: "词表操作" }));
  await actor.click(await screen.findByRole("menuitem", { name: "移除词表" }));
  const modal = within(await screen.findByRole("dialog"));
  await modal.findByText(/常规学习将暂停/);
  expect(c.saveSources).not.toHaveBeenCalled();
  await actor.click(await modal.findByRole("button", { name: "确认移除" }));
  await waitFor(() =>
    expect(c.saveSources).toHaveBeenCalledWith("c", {
      revision: 5,
      refresh_ids: [],
      wordlist_ids: [],
      fingerprint: "fp",
      idempotency_key: expect.any(String)
    })
  );
});

const room = {
  id: "c",
  name: "一班",
  wordlist_count: 1,
  member_count: 1,
  pending_count: 1,
  code: "ABC123",
  created_at: "2026-01-01"
};
it("空班级的三个标签收起无用筛选，各自保留一个可用入口", async () => {
  c.detail.mockResolvedValue({
    ...room,
    member_count: 0,
    wordlist_count: 0,
    task_count: 0,
    pending_count: 0
  });
  c.members.mockResolvedValue({ items: [], total: 0 });
  c.sources.mockResolvedValue({ items: [], revision: 1 });
  c.tasks.mockResolvedValue({ items: [], total: 0 });
  c.library.mockResolvedValue({
    version: "v1",
    ancestors: [],
    items: [],
    pagination: { total_pages: 1 }
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await screen.findByText("还没有成员");
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.queryByRole("combobox", { name: "成员排序" })).toBeNull();
  expect(screen.queryByText("未添加班级词表")).toBeNull();
  await actor.click(screen.getByRole("button", { name: "邀请学生" }));
  const invite = within(
    await screen.findByRole("dialog", { name: "邀请学生" })
  );
  await actor.click(invite.getByRole("button", { name: "关闭" }));

  const members = screen.getByRole("tab", { name: "成员 0" });
  members.focus();
  await actor.keyboard("{ArrowRight}");
  await waitFor(() =>
    expect(screen.getByRole("tab", { name: "词表 0" })).toHaveFocus()
  );
  expect(members).toHaveAttribute("aria-selected", "true");
  await actor.keyboard("{Enter}");
  await screen.findByText("未添加班级词表");
  expect(screen.queryByRole("searchbox")).toBeNull();
  await actor.click(screen.getByRole("button", { name: "添加词表" }));
  const picker = within(
    await screen.findByRole("dialog", { name: "选择词表" })
  );
  await actor.click(picker.getByRole("button", { name: "取消" }));

  await actor.click(screen.getByRole("tab", { name: "任务 0" }));
  await screen.findByText("还没有任务");
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.getByRole("link", { name: "布置任务" })).toHaveAttribute(
    "href",
    "/teacher/tasks/new?class_id=c"
  );
});

it("首次打开空任务标签时，等待响应期间不闪现搜索工具栏", async () => {
  c.detail.mockResolvedValue({ ...room, task_count: 0 });
  let finish!: (data: { items: []; total: number }) => void;
  c.tasks.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  renderWithProviders(<ClassDetail id="c" initialTab="tasks" />);
  await screen.findByRole("tab", { name: "任务 0" });
  expect(await screen.findByText("正在加载…")).toBeVisible();
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.queryByText("还没有任务")).toBeNull();
  finish({ items: [], total: 0 });
  expect(await screen.findByText("还没有任务")).toBeVisible();
});

it("切回词表标签立即显示上次结果，同时仍重新验证权限", async () => {
  c.detail.mockResolvedValue(room);
  c.members.mockResolvedValue({ items: [], total: 0 });
  let deny!: (error: HttpError) => void;
  c.sources
    .mockReset()
    .mockResolvedValueOnce({
      items: [{ id: "w", name: "班级词汇", available: true }],
      revision: 1
    })
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          deny = reject;
        })
    );
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  await screen.findByText("班级词汇");
  await actor.click(screen.getByRole("tab", { name: "成员 1" }));
  await screen.findByText("还没有成员");
  await actor.click(screen.getByRole("tab", { name: "词表 1" }));
  await waitFor(() => expect(c.sources).toHaveBeenCalledTimes(2));
  expect(screen.getByText("班级词汇")).toBeVisible();
  expect(screen.queryByText("正在加载…")).toBeNull();
  deny(new HttpError(403, "forbidden"));
  await screen.findByRole("alert");
  expect(screen.queryByText("班级词汇")).toBeNull();
  expect(screen.queryByText("ABC123")).toBeNull();
});

it("教学任务页头仅有一个布置入口，列表显示完成与参与人数并保留搜索", async () => {
  const task: ClassTask = {
    id: "t",
    name: "课后练习",
    kind: "daily",
    question_type: "spelling",
    classes: [{ id: "c", name: "一班", member_count: 16 }],
    item_count: 20,
    wordlist_count: 2,
    daily_count: 5,
    start_date: null,
    end_date: null,
    status: "ready",
    average: 38,
    median: 25,
    today: 52,
    accuracy: 72,
    completed: 3,
    participating: 15,
    started: 9,
    excluded: 1,
    blocked: false
  };
  const emptyTask: ClassTask = {
    ...task,
    id: "empty",
    name: "未有人参与的任务",
    status: "empty",
    average: null,
    median: null,
    today: null,
    accuracy: null,
    completed: 0,
    participating: 0,
    started: 0,
    excluded: 0
  };
  c.tasks.mockImplementation(async ({ q, history }) => {
    if (q) return { items: [], total: 0 };
    const items = history
      ? [{ ...task, id: "old", name: "已结束的作业", status: "expired" }]
      : [task, emptyTask];
    return { items, total: items.length };
  });
  const actor = userEvent.setup();
  renderWithProviders(<TaskManager />);

  const header = screen.getByRole("heading", { level: 1 }).closest("header")!;
  expect(
    within(header).getByRole("link", { name: "布置任务" })
  ).toHaveAttribute("href", "/teacher/tasks/new");
  expect(screen.getAllByRole("link", { name: "布置任务" })).toHaveLength(1);
  const row = within(
    (await screen.findByRole("heading", { name: task.name })).closest("li")!
  );
  expect(row.getByText("一班")).toBeVisible();
  expect(row.getByText("3 / 15 人完成")).toBeVisible();
  expect(row.getByRole("progressbar")).toHaveTextContent("20%");
  expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  expect(screen.getByText("0 / 0 人完成")).toBeVisible();
  expect(row.getByText("今日平均进度")).not.toBeVisible();
  expect(row.getByText(/每日题量 5/)).not.toBeVisible();
  await actor.click(row.getByText("3 / 15 人完成"));
  expect(row.getByText("52%")).toBeVisible();
  expect(row.getByText(/每日题量 5/)).toBeVisible();
  expect(row.getByRole("link", { name: "查看任务：课后练习" })).toHaveAttribute(
    "href",
    "/teacher/tasks/t"
  );
  await actor.type(screen.getByRole("searchbox"), "找不到");
  expect(await screen.findByText("没有匹配的结果")).toBeVisible();
  expect(screen.getByRole("link", { name: "布置任务" })).toBeVisible();
  await actor.keyboard("{Escape}");
  expect(await screen.findByText(task.name)).toBeVisible();
  await actor.click(screen.getByRole("button", { name: "历史任务" }));
  expect(await screen.findByText("已结束的作业")).toBeVisible();
  expect(screen.queryByText(task.name)).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "查看任务：已结束的作业" })
  ).toBeVisible();
  expect(c.tasks).toHaveBeenLastCalledWith(
    expect.objectContaining({ history: true, page: 1 }),
    expect.anything()
  );
});

it("老师长时间保持在历史列表后返回仍恢复历史筛选和搜索词", async () => {
  c.tasks.mockResolvedValue({ items: [], total: 0 });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 0, retry: false } }
  });
  const actor = userEvent.setup();
  const view = (list: boolean) => (
    <QueryClientProvider client={client}>
      {list && <TaskManager />}
    </QueryClientProvider>
  );
  const rendered = render(view(true));
  await actor.click(screen.getByRole("button", { name: "历史任务" }));
  await actor.type(screen.getByRole("searchbox"), "复习");
  await waitFor(() =>
    expect(c.tasks).toHaveBeenLastCalledWith(
      expect.objectContaining({ history: true, q: "复习" }),
      expect.anything()
    )
  );

  rendered.rerender(view(false));
  await waitFor(() =>
    expect(client.getQueriesData({ queryKey: ["teacher-classes"] })).toEqual([])
  );
  rendered.rerender(view(true));
  expect(screen.getByRole("button", { name: "历史任务" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  expect(screen.getByRole("searchbox")).toHaveValue("复习");
});

it("教师班级任务按参与人数展示完成率，保留班级上下文、统计与固定任务管理", async () => {
  c.detail.mockResolvedValue({ ...room, task_count: 1 });
  c.tasks.mockResolvedValue({
    items: [
      {
        id: "fixed",
        name: "",
        kind: "fixed",
        question_type: "spelling",
        status: "ready",
        classes: [
          { id: "other", name: "二班" },
          { id: "c", name: "一班" }
        ],
        item_count: 40,
        wordlist_count: 2,
        completed: 3,
        participating: 12,
        average: 61,
        median: 70,
        accuracy: 83,
        blocked: true
      }
    ],
    total: 1
  });
  renderWithProviders(<ClassDetail id="c" initialTab="tasks" />);
  const card = within(
    (await screen.findByRole("heading", { name: "班级常规学习" })).closest(
      "li"
    )!
  );
  expect(card.getByRole("progressbar")).toHaveTextContent("25%");
  expect(card.getByText("部分学习内容不可用")).toBeVisible();
  expect(card.getByRole("link", { name: /查看任务/ })).toHaveAttribute(
    "href",
    "/teacher/tasks/fixed?class_id=c"
  );
  await userEvent.click(card.getByText("3 / 12 人完成"));
  expect(card.getByText("83%")).toBeVisible();
  expect(card.getByText(/二班/)).toBeVisible();
  expect(card.getByRole("link", { name: "管理词表" })).toHaveAttribute(
    "href",
    "/teacher/classes/c?tab=sources"
  );
});

it("班级任务搜索无匹配时保留查询和清除入口", async () => {
  const task = {
    id: "t",
    name: "课后练习",
    kind: "daily",
    question_type: "spelling",
    classes: [],
    status: "active"
  };
  c.detail.mockResolvedValue({ ...room, task_count: 1 });
  c.tasks.mockImplementation(async ({ q }) =>
    q ? { items: [], total: 0 } : { items: [task], total: 1 }
  );
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="tasks" />);
  await screen.findByText("课后练习");
  await actor.type(
    screen.getByRole("searchbox", { name: "搜索任务名称" }),
    "找不到"
  );
  await screen.findByText("没有匹配的结果");
  expect(screen.getByRole("searchbox")).toHaveValue("找不到");
  await actor.keyboard("{Escape}");
  expect(await screen.findByText("课后练习")).toBeVisible();
});

it("清空校区后关闭编辑并显示最新班级详情", async () => {
  const original = { ...room, campus_name: "北校区" };
  const saved = { ...room, campus_name: null };
  c.detail.mockResolvedValueOnce(original).mockResolvedValue(saved);
  c.updateCampus.mockResolvedValue(saved);
  c.members.mockResolvedValue({ items: [], total: 0 });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  expect(await screen.findByText(/北校区/)).toBeVisible();
  await actor.click(screen.getByRole("button", { name: "更多" }));
  await actor.click(
    await screen.findByRole("menuitem", { name: "编辑学校名称" })
  );
  const modal = within(await screen.findByRole("dialog"));
  await actor.clear(modal.getByRole("combobox", { name: /学校名称/ }));
  await actor.click(modal.getByRole("button", { name: "保存" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(c.updateCampus).toHaveBeenCalledWith("c", null);
  expect(screen.queryByText(/北校区/)).toBeNull();
  expect(screen.getByText("ABC123")).toBeVisible();
});
const member = {
  id: "m",
  class_id: "c",
  student_name: "小林",
  english_variant: "BrE",
  cefr_level: "A1",
  progress
};
it("成员排序会回到第一页，搜索与清空后保留该排序", async () => {
  c.detail.mockResolvedValue({ ...room, member_count: 21 });
  c.members.mockImplementation(async (_, { q, sort, page }) =>
    q
      ? { items: [], total: 0 }
      : {
          items: [{ ...member, student_name: `${sort}-${page}` }],
          total: 21
        }
  );
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await screen.findByText("progress-1");
  await actor.click(screen.getByRole("button", { name: "下一页" }));
  await screen.findByText("progress-2");
  const scrollIntoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = vi.fn();
  onTestFinished(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  screen.getByRole("combobox", { name: "成员排序" }).focus();
  await actor.keyboard("{Enter}");
  const last = await screen.findByRole("option", { name: "最早加入在前" });
  await actor.keyboard("{End}");
  await waitFor(() => expect(last).toHaveFocus());
  await actor.keyboard("{Enter}");
  await screen.findByText("joined-1");
  await actor.click(screen.getByRole("button", { name: "下一页" }));
  await screen.findByText("joined-2");

  const input = screen.getByRole("searchbox", { name: "搜索学生姓名" });
  await actor.type(input, " 不存在 ");
  await screen.findByText("没有匹配的结果");
  expect(c.members).toHaveBeenLastCalledWith(
    "c",
    { q: "不存在", page: 1, page_size: 20, sort: "joined" },
    expect.objectContaining({ signal: expect.anything() })
  );
  await actor.keyboard("{Escape}");
  expect(await screen.findByText("joined-1")).toBeVisible();
});

it("从成员搜索的无结果提示清空时，焦点回到搜索框", async () => {
  c.detail.mockResolvedValue(room);
  c.members.mockImplementation(async (_, { q }) =>
    q ? { items: [], total: 0 } : { items: [member], total: 1 }
  );
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await screen.findByText("小林");
  const input = screen.getByRole("searchbox", { name: "搜索学生姓名" });
  await actor.type(input, "无匹配");
  await screen.findByText("没有匹配的结果");
  await actor.click(screen.getByText("清除搜索"));
  expect(input).toHaveValue("");
  expect(input).toHaveFocus();
  expect(await screen.findByText("小林")).toBeVisible();
});

it("成员搜索保留输入法组合文本，组合结束后可按 Escape 或点击清空并继续输入", async () => {
  c.detail.mockResolvedValue(room);
  c.members.mockResolvedValue({ items: [member], total: 1 });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await screen.findByText("小林");
  const input = screen.getByRole("searchbox", { name: "搜索学生姓名" });
  await actor.click(input);
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: "lin" } });
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input).toHaveValue("lin");
  fireEvent.compositionEnd(input, { data: "林" });
  fireEvent.change(input, { target: { value: "林" } });
  fireEvent.keyDown(input, { key: "Escape", isComposing: true });
  expect(input).toHaveValue("林");
  await actor.keyboard("{Escape}");
  expect(input).toHaveValue("");
  expect(input).toHaveFocus();

  await actor.type(input, "林");
  await actor.click(screen.getByRole("button", { name: "清除搜索" }));
  expect(input).toHaveValue("");
  expect(input).toHaveFocus();
});

it("搜索后移出最后一位成员时显示班级空状态", async () => {
  let removed = false;
  c.detail.mockImplementation(async () => ({
    ...room,
    member_count: removed ? 0 : 1
  }));
  c.members.mockImplementation(async () =>
    removed ? { items: [], total: 0 } : { items: [member], total: 1 }
  );
  c.removeMember.mockImplementation(async () => {
    removed = true;
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await actor.type(await screen.findByRole("searchbox"), member.student_name);
  await actor.click(await screen.findByRole("button", { name: "移出班级" }));
  const dialog = within(
    await screen.findByRole("dialog", { name: "移出班级" })
  );
  await actor.click(dialog.getByRole("button", { name: "移出班级" }));
  expect(await screen.findByText("还没有成员")).toBeVisible();
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.queryByText("没有匹配的结果")).toBeNull();
});

it("词表集合变空时清除旧分页", async () => {
  const list = (n: number) => ({
    id: `w${n}`,
    name: `课堂词表 ${n}`,
    available: true
  });
  c.detail.mockResolvedValue({ ...room, wordlist_count: 13 });
  c.members.mockResolvedValue({ items: [], total: 0 });
  c.sources
    .mockReset()
    .mockResolvedValueOnce({
      items: Array.from({ length: 13 }, (_, i) => list(i + 1)),
      revision: 1
    })
    .mockResolvedValueOnce({ items: [], revision: 2 })
    .mockResolvedValueOnce({ items: [list(1)], revision: 3 });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  await actor.click(await screen.findByRole("button", { name: "下一页" }));
  await screen.findByText("课堂词表 13");
  await actor.click(screen.getByRole("tab", { name: "成员 1" }));
  await screen.findByText("还没有成员");
  await actor.click(screen.getByRole("tab", { name: "词表 13" }));
  await screen.findByText("未添加班级词表");
  expect(screen.queryByRole("navigation", { name: "分页" })).toBeNull();
  await actor.click(screen.getByRole("tab", { name: "成员 1" }));
  await actor.click(screen.getByRole("tab", { name: "词表 13" }));
  expect(await screen.findByText("课堂词表 1", { exact: true })).toBeVisible();
});

it("教师从自建目录搜索文件夹并返回根目录时保留跨目录选中的词表", async () => {
  const folder = { id: "folder", name: "第一单元" };
  const nested = { id: "nested", name: "单元复习" };
  const folderItem = {
    ...nested,
    path: [folder],
    wordlist_id: null,
    wordlist: null
  };
  const listItem = (id: string, name: string) => ({
    id,
    name,
    wordlist_id: id,
    path: id === "review" ? [folder, nested] : [],
    wordlist: { id, name, owner_user_id: "u", item_count: 2, state: "draft" }
  });
  c.library.mockImplementation(async (_space, { parent_id, q }) => ({
    version: "v1",
    ancestors: parent_id === nested.id ? [folder, nested] : [],
    items: q
      ? [folderItem]
      : parent_id === nested.id
        ? [listItem("review", "复习词表")]
        : [listItem("root", "基础词表")],
    pagination: { total_pages: 1 }
  }));
  const confirm = vi.fn();
  const actor = userEvent.setup();
  renderWithProviders(
    <ChooseSources
      userId="u"
      existing={[]}
      limit={2}
      close={vi.fn()}
      confirm={confirm}
    />
  );
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.queryByRole("button", { name: "我收藏的" })).toBeNull();
  expect(dialog.queryByRole("button", { name: "公开词表" })).toBeNull();
  await actor.click(await dialog.findByRole("checkbox", { name: /基础词表/ }));
  const search = dialog.getByRole("searchbox");
  await actor.type(search, "复习");
  const result = await dialog.findByRole("button", { name: /单元复习/ });
  expect(result).toHaveTextContent("我创建的 / 第一单元");
  await actor.click(result);
  expect(search).toHaveValue("");
  const navigation = dialog.getByRole("navigation", { name: "词表目录" });
  expect(navigation).toHaveFocus();
  expect(within(navigation).getByText(nested.name)).toHaveAttribute(
    "aria-current",
    "location"
  );
  await actor.click(await dialog.findByRole("checkbox", { name: /复习词表/ }));
  await actor.click(
    within(navigation).getByRole("button", { name: "我创建的" })
  );
  expect(
    await dialog.findByRole("checkbox", { name: /基础词表/ })
  ).toBeChecked();
  await actor.click(dialog.getByRole("button", { name: "确认选择" }));
  expect(confirm).toHaveBeenCalledWith([
    { id: "root", name: "基础词表", is_private: true, item_count: 2 },
    { id: "review", name: "复习词表", is_private: true, item_count: 2 }
  ]);
  expect(c.library.mock.calls.every(([space]) => space === "owned")).toBe(true);
});

it("添加八份词表时排除已添加和他人私密来源，保留原版本，在确认私密授权后才保存", async () => {
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({
    revision: 3,
    items: [{ id: "added", name: "已选", available: true }]
  });
  const original = {
    name: "公园",
    owner_user_id: "u",
    owner_name: "李",
    item_count: 2,
    state: "draft"
  };
  const usable = Array.from({ length: 8 }, (_, i) => ({
    ...original,
    id: "s" + i,
    name: "课本" + i
  }));
  const books = [
    ...usable,
    { ...original, id: "added" },
    { ...original, id: "private", owner_user_id: "other", name: "花园" }
  ];
  c.library.mockResolvedValue({
    items: books.map((w) => ({
      id: w.id,
      wordlist_id: w.id,
      wordlist: w,
      name: w.name
    })),
    ancestors: [],
    pagination: { total_pages: 1 }
  });
  c.previewSources.mockResolvedValue({
    fingerprint: "add",
    member_count: 1,
    added: 16,
    removed: 0,
    private_count: 8,
    min_questions: 10,
    max_questions: 16
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  await actor.click(await screen.findByRole("button", { name: "添加词表" }));
  const modal = within(await screen.findByRole("dialog"));
  expect(await modal.findByRole("checkbox", { name: /公园/ })).toBeDisabled();
  expect(modal.getByRole("checkbox", { name: /花园/ })).toBeDisabled();
  for (const item of usable)
    await actor.click(
      modal.getByRole("checkbox", { name: new RegExp(item.name) })
    );
  await actor.click(modal.getByRole("button", { name: "确认选择" }));
  const save = await screen.findByRole("button", { name: "确认更新" });
  expect(save).toBeDisabled();
  await actor.click(screen.getByRole("checkbox", { name: /私密词表/ }));
  await actor.click(save);
  await waitFor(() =>
    expect(c.saveSources).toHaveBeenCalledWith("c", {
      revision: 3,
      wordlist_ids: ["added", ...usable.map((w) => w.id)],
      refresh_ids: [],
      fingerprint: "add",
      idempotency_key: expect.any(String)
    })
  );
});
it("审批后刷新全班成员和申请数，搜索姓名不进入 URL，移出失败可重试", async () => {
  c.detail
    .mockResolvedValueOnce({ ...room, member_count: 0 })
    .mockResolvedValue({ ...room, pending_count: 0 });
  c.applications
    .mockResolvedValueOnce({
      items: [{ id: "r", student_name: "小林", created_at: "2026-01-01" }],
      total: 1
    })
    .mockResolvedValue({ items: [], total: 0 });
  c.members
    .mockResolvedValueOnce({ items: [], total: 0 })
    .mockResolvedValue({ items: [member], total: 1 });
  c.removeMember.mockReset().mockRejectedValueOnce(new Error("offline"));
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await actor.click(
    await screen.findByRole("button", { name: /1 份入班申请/ })
  );
  await actor.click(await screen.findByRole("button", { name: "通过" }));
  expect(await screen.findByText("没有待处理的申请")).toBeVisible();
  await actor.click(screen.getByRole("button", { name: "关闭" }));
  expect(c.review).toHaveBeenCalledWith("c", "r", true);
  expect(screen.queryByRole("button", { name: /份入班申请/ })).toBeNull();
  expect(screen.getByRole("tab", { name: "成员 1" })).toBeVisible();
  await actor.type(screen.getByRole("searchbox"), "小林");
  await waitFor(() =>
    expect(c.members).toHaveBeenLastCalledWith(
      "c",
      { q: "小林", sort: "progress", page: 1, page_size: 20 },
      expect.anything()
    )
  );
  expect(decodeURI(window.location.href)).not.toContain("小林");
  await actor.click(await screen.findByRole("button", { name: "移出班级" }));
  const dialog = within(await screen.findByRole("dialog"));
  const remove = dialog.getByRole("button", { name: "移出班级" });
  await actor.click(remove);
  expect(await dialog.findByRole("alert")).toBeVisible();
  await actor.click(remove);
  await waitFor(() => expect(c.removeMember).toHaveBeenCalledTimes(2));
  expect(c.removeMember).toHaveBeenLastCalledWith("c", "m");
});
it("跨班汇总从所选成员关系下钻，仅查询该任务", async () => {
  c.task.mockResolvedValue({
    task: {
      id: "t",
      classes: [{ id: "c", name: "一班" }],
      name: "英语",
      kind: "daily",
      question_type: "mixed",
      completed: 0,
      participating: 1,
      started: 0,
      excluded: 0
    },
    members: [member],
    sources: []
  });
  c.study.mockResolvedValue({ member, wordlists: [] });
  const actor = userEvent.setup();
  renderWithProviders(<TeacherTaskDetail id="t" />);
  await actor.click(await screen.findByRole("button", { name: /小林/ }));
  await waitFor(() =>
    expect(c.study).toHaveBeenCalledWith("c", "m", "t", expect.anything())
  );
});
it("权限撤销后停止显示班级码及邀请入口", async () => {
  c.detail.mockResolvedValue(room);
  c.members.mockRejectedValue(new HttpError(403, "denied"));
  renderWithProviders(<ClassDetail id="c" />);
  await screen.findByRole("alert");
  expect(screen.queryByText("ABC123")).toBeNull();
  expect(screen.queryByRole("button", { name: "邀请学生" })).toBeNull();
});
it("班级单选发送所选文本，失权时清除题目与先前的词表信息，刷新读取最新状态", async () => {
  const work = {
    id: "daily",
    name: "作业",
    status: "ready",
    kind: "daily",
    class_names: ["一班"],
    wordlists: ["私密来源"],
    progress,
    today_answered: 0,
    today_total: 1
  };
  c.next
    .mockResolvedValueOnce({
      work,
      question: {
        id: "question",
        part_of_speech: "n.",
        definition: "苹果",
        options: ["apple", "pear"]
      }
    })
    .mockResolvedValueOnce({
      work: { ...work, status: "expired", wordlists: [] },
      question: null
    });
  c.answer.mockRejectedValueOnce(new HttpError(403, "lost"));
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="daily" />);
  await actor.click(await screen.findByRole("radio", { name: "apple" }));
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("alert");
  expect(c.answer).toHaveBeenLastCalledWith("daily", {
    question_id: "question",
    answer: "apple",
    idempotency_key: expect.any(String)
  });
  expect(screen.queryByText(/苹果/)).toBeNull();
  expect(screen.queryByText(/私密来源/)).toBeNull();
  await actor.click(screen.getByRole("button", { name: "刷新" }));
  expect(await screen.findByText("已失效")).toBeVisible();
  expect(screen.getByText("今日进度 0 / 1")).toBeVisible();
  expect(screen.queryByRole("button", { name: "提交答案" })).toBeNull();
});
it("班级每日任务优先显示今日进度，词表和总进度可原地展开", async () => {
  c.work.mockResolvedValue({
    total: 1,
    items: [
      {
        id: "daily",
        name: "课堂拼写",
        status: "ready",
        kind: "daily",
        class_names: ["一班"],
        wordlists: ["课堂词表"],
        end_date: "2026-12-19",
        progress: { ...progress, covered: 5, total: 20, answered: 2 },
        today_answered: 2,
        today_total: 5
      }
    ]
  });
  const actor = userEvent.setup();
  renderWithProviders(<StudentClasses userId="u" />);
  expect(
    await screen.findByRole("heading", { name: "课堂拼写" })
  ).toBeVisible();
  expect(screen.getByRole("progressbar", { name: "今日进度" })).toHaveAttribute(
    "aria-valuemax",
    "5"
  );
  expect(screen.getByText("截止日期 2026-12-19")).toBeVisible();
  expect(screen.getByText(/课堂词表/)).not.toBeVisible();
  await actor.click(screen.getByText("任务信息"));
  expect(screen.getByText(/课堂词表/)).toBeVisible();
  expect(screen.getByText("总进度 5 / 20")).toBeVisible();
  expect(screen.getByRole("link", { name: "继续学习" })).toHaveAttribute(
    "href",
    "/student/class-tasks/daily"
  );
});

it("学生端区分今日已完成、整轮完成和无可练目标，只有进行中的任务可进入", async () => {
  const items = [
    "ready",
    "completed",
    "today_completed",
    "empty",
    "paused"
  ].map((status) => ({
    id: status,
    name: "作业",
    status,
    kind: "daily",
    class_names: ["一班"],
    wordlists: [],
    progress,
    today_answered: 1,
    today_total: 1
  }));
  c.work.mockResolvedValue({ items, total: items.length });
  renderWithProviders(<StudentClasses userId="u" />);
  expect(await screen.findByText("已完成今日学习")).toBeVisible();
  expect(screen.getByText("已完成")).toBeVisible();
  expect(screen.getByText(/当前没有可练目标/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "加入班级" })).toBeNull();
  const launch = screen.getByRole("link");
  expect(launch).toHaveAttribute("href", "/student/class-tasks/ready");
});

it.each(["成员", "词表", "作业"])(
  "%s下钻失权立即隐藏父页面的班级或作业详情",
  async (kind) => {
    c.detail.mockResolvedValue(room);
    c.members.mockResolvedValue({ items: [member], total: 1 });
    c.sources.mockResolvedValue({
      items: [{ id: "w", name: "班级私密词表", available: true }],
      revision: 1
    });
    c.task.mockResolvedValue({
      task: {
        id: "t",
        name: "班级作业",
        kind: "daily",
        classes: [],
        participating: 1,
        completed: 0,
        started: 0,
        excluded: 0
      },
      members: [member],
      sources: []
    });
    c.study.mockRejectedValue(new HttpError(403, "forbidden"));
    c.source.mockRejectedValue(new HttpError(403, "forbidden"));
    const actor = userEvent.setup();
    renderWithProviders(
      kind === "作业" ? (
        <TeacherTaskDetail id="t" />
      ) : (
        <ClassDetail
          id="c"
          initialTab={kind === "词表" ? "sources" : "members"}
        />
      )
    );
    await actor.click(
      await screen.findByRole("button", {
        name: kind === "词表" ? "班级私密词表" : /小林/
      })
    );
    await screen.findByRole("alert");
    expect(screen.queryByText("ABC123")).toBeNull();
    expect(screen.queryByText(/班级私密词表|小林|班级作业/)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  }
);

it("单个成员已移除时重新请求班级及名单，保留仍可访问的班级", async () => {
  c.detail.mockReset().mockResolvedValue(room);
  c.members
    .mockReset()
    .mockResolvedValueOnce({ items: [member], total: 1 })
    .mockResolvedValue({ items: [], total: 0 });
  c.study.mockRejectedValue(new HttpError(404, "missing"));
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" />);
  await actor.click(await screen.findByRole("button", { name: /小林/ }));
  await waitFor(() => expect(c.detail).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(c.members).toHaveBeenCalledTimes(2));
  expect(await screen.findByText("还没有成员")).toBeVisible();
  expect(screen.getByText("ABC123")).toBeVisible();
  expect(screen.queryByText(/小林/)).toBeNull();
});

it("没有班级任务时展示空状态，不再引导从任务页加入班级", async () => {
  c.work.mockResolvedValue({ items: [], total: 0 });
  renderWithProviders(<StudentClasses userId="u" />);
  expect(await screen.findByText("还没有任务")).toBeVisible();
  expect(screen.queryByRole("button", { name: "加入班级" })).toBeNull();
});

it("学生班级任务和个人练习独立分页，每页请求八项", async () => {
  const work = {
    name: "第一页",
    id: "1",
    kind: "daily",
    status: "ready",
    class_names: ["一班"],
    wordlists: [],
    progress,
    today_answered: 0,
    today_total: 1
  };
  c.work
    .mockReset()
    .mockResolvedValueOnce({ items: [work], total: 9 })
    .mockResolvedValueOnce({
      items: [{ ...work, id: "9", name: "第二页", status: "today_completed" }],
      total: 9
    })
    .mockResolvedValueOnce({
      items: [{ ...work, id: "old", name: "旧班级任务", status: "expired" }],
      total: 1
    });
  const actor = userEvent.setup();
  renderWithProviders(<StudentClasses userId="u" />);
  await screen.findByText("第一页");
  expect(c.work).toHaveBeenCalledWith(
    { signal: expect.anything() },
    { page: 1, page_size: 8, history: false }
  );
  await actor.click(screen.getByRole("button", { name: "下一页" }));
  expect(await screen.findByText("第二页")).toBeVisible();
  expect(screen.getByText("已完成今日学习")).toBeVisible();
  expect(c.work).toHaveBeenLastCalledWith(
    { signal: expect.anything() },
    { page: 2, page_size: 8, history: false }
  );
  expect(screen.queryByText("第一页")).toBeNull();
  await actor.click(screen.getByRole("button", { name: "历史任务" }));
  expect(await screen.findByText("旧班级任务")).toBeVisible();
  expect(c.work).toHaveBeenLastCalledWith(
    { signal: expect.anything() },
    { page: 1, page_size: 8, history: true }
  );
  expect(screen.queryByText("第二页")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /学习/ })).not.toBeInTheDocument();
});

it("教师刷新后恢复当前班级词表，返回后清除词表参数", async () => {
  window.history.replaceState(
    null,
    "",
    "/teacher/classes/c?tab=sources&lang=zh-Hans"
  );
  const source = {
    id: "w",
    name: "课堂词汇",
    is_private: true,
    available: true,
    author_name: "老师",
    item_count: 1
  };
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({ items: [source], revision: 1 });
  c.source.mockResolvedValue({ source, progress, units: [] });
  c.sourceItems.mockResolvedValue({
    revision: 1,
    items: [],
    pagination: { page: 1, total_pages: 0 }
  });
  const actor = userEvent.setup();
  const first = renderWithProviders(
    <ClassDetail id="c" initialTab="sources" />
  );
  await actor.click(await screen.findByRole("button", { name: source.name }));
  await screen.findByText("返回班级词表");
  const params = new URLSearchParams(window.location.search);
  expect(params.get("source")).toBe(source.id);
  expect(params.get("lang")).toBe("zh-Hans");
  first.unmount();
  renderWithProviders(<ClassDetail id="c" initialTab={params.get("tab")!} />);
  await screen.findByRole("heading", { name: source.name });
  expect(c.source).toHaveBeenLastCalledWith("c", source.id, expect.anything());
  await actor.click(await screen.findByText("返回班级词表"));
  expect(
    await screen.findByRole("button", { name: source.name })
  ).toBeVisible();
  expect(window.location.search).toBe("?tab=sources&lang=zh-Hans");
});
it("已移除的班级词表地址不请求详情并退回列表", async () => {
  window.history.replaceState(
    null,
    "",
    "/teacher/classes/c?tab=sources&source=gone"
  );
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({ items: [], revision: 2 });
  c.source.mockClear();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  expect(await screen.findByText("未添加班级词表")).toBeVisible();
  await waitFor(() => expect(window.location.search).toBe("?tab=sources"));
  expect(c.source).not.toHaveBeenCalled();
});
it("班级词表卡片显示互动和题量，阅读与作答统计分开", async () => {
  const source = {
    id: "w",
    name: "课堂词汇",
    author_name: "作者",
    is_private: false,
    available: true,
    changed: false,
    item_count: 30,
    custom_count: 2,
    min_questions: 16,
    max_questions: 20,
    like_count: 8,
    favorite_count: 5,
    tip_amount: "3",
    other_task_count: 0
  };
  c.detail.mockResolvedValue(room);
  c.sources.mockResolvedValue({ items: [source], revision: 1 });
  c.sourceItems.mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "i",
        entry_id: null,
        entry: null,
        position: 0,
        custom_word: { word: "pear", definition: "梨" }
      }
    ],
    pagination: { page: 1, total_pages: 1 }
  });
  c.source.mockResolvedValue({
    source,
    progress,
    units: [
      {
        word: "apple",
        definition: "苹果",
        question_type: "dictation",
        answered: 1,
        correct: 1,
        graded: 1
      }
    ]
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  const card = within(await screen.findByRole("listitem"));
  expect(card.getByText(/词汇数 30/)).toBeVisible();
  expect(card.getByText(/可出题数 16/)).toBeVisible();
  expect(card.getByLabelText("点赞")).toBeVisible();
  await actor.click(card.getByRole("button", { name: "课堂词汇" }));
  expect(await screen.findByText("pear")).toBeVisible();
  expect(screen.getByText("梨")).toBeVisible();
  expect(screen.getByRole("table")).toBeVisible();
  await actor.click(screen.getByRole("button", { name: /作者顺序/ }));
  await actor.click(
    await screen.findByRole("menuitemradio", { name: "词面 A–Z" })
  );
  await waitFor(() =>
    expect(c.sourceItems).toHaveBeenCalledWith(
      "teacher",
      "c",
      "w",
      expect.objectContaining({ sort: "label_asc", view: "full" }),
      expect.anything()
    )
  );
  expect(screen.queryByText(/^听写.*100%/)).toBeNull();
  await actor.click(screen.getByText("作答统计"));
  expect(await screen.findByText(/^听写.*100%/)).toBeVisible();
  await actor.click(screen.getByText("返回班级词表"));
  expect(await screen.findByRole("button", { name: "课堂词汇" })).toBeVisible();
});

it.each([403, 404])(
  "教师阅读时词条请求返回 %i，收起旧词表和作答统计",
  async (status) => {
    const source = {
      id: "w",
      name: "班级专属词表",
      available: true,
      is_private: true,
      author_name: "老师",
      item_count: 1
    };
    c.detail.mockReset().mockResolvedValue(room);
    c.sources
      .mockReset()
      .mockResolvedValueOnce({ items: [source], revision: 1 })
      .mockResolvedValue({ items: [], revision: 2 });
    c.source.mockResolvedValueOnce({ source, progress, units: [] });
    c.sourceItems
      .mockResolvedValueOnce({
        revision: 1,
        items: [],
        pagination: { page: 1, total_pages: 0 }
      })
      .mockRejectedValueOnce(new HttpError(status, "denied"));
    const actor = userEvent.setup();
    renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
    await actor.click(await screen.findByRole("button", { name: source.name }));
    await screen.findByText("暂无词条");
    await actor.type(
      screen.getByRole("searchbox", { name: "搜索词条" }),
      "apple"
    );
    if (status === 404)
      expect(await screen.findByText("未添加班级词表")).toBeVisible();
    else {
      await screen.findByRole("alert");
      expect(screen.queryByText("ABC123")).toBeNull();
    }
    expect(screen.queryByText(source.name)).toBeNull();
    expect(screen.queryByText("作答统计")).toBeNull();
  }
);

it("词表下钻返回 404 时重读班级范围并清除已移除的名称", async () => {
  c.detail.mockReset().mockResolvedValue(room);
  c.sources
    .mockReset()
    .mockResolvedValueOnce({
      items: [{ id: "w", name: "已移除的词表", available: true }],
      revision: 1
    })
    .mockResolvedValue({ items: [], revision: 2 });
  c.source.mockRejectedValueOnce(new HttpError(404, "removed"));
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  await actor.click(
    await screen.findByRole("button", { name: "已移除的词表" })
  );
  expect(await screen.findByText("未添加班级词表")).toBeVisible();
  expect(c.detail).toHaveBeenCalledTimes(2);
  expect(c.sources).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("已移除的词表")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("作业成员消失后按原来选中的班级重新请求作业", async () => {
  const task = {
    id: "t",
    name: "生词听写",
    kind: "daily",
    classes: [{ id: "c", name: "一班" }],
    participating: 1,
    completed: 0,
    started: 0,
    excluded: 0
  };
  c.task
    .mockReset()
    .mockResolvedValueOnce({ task, members: [member], sources: [] })
    .mockResolvedValue({ task, members: [], sources: [] });
  c.study.mockRejectedValueOnce(new HttpError(404, "removed"));
  const actor = userEvent.setup();
  renderWithProviders(<TeacherTaskDetail id="t" classId="c" />);
  await actor.click(await screen.findByRole("button", { name: /小林/ }));
  expect(await screen.findByText("还没有成员")).toBeVisible();
  expect(c.task).toHaveBeenCalledTimes(2);
  expect(c.task).toHaveBeenLastCalledWith("t", "c", expect.anything());
  expect(screen.queryByText(/小林/)).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
});

const dailyWork = {
  id: "d",
  name: "班级作业",
  kind: "daily",
  status: "ready",
  progress: { ...progress, total: 3 },
  class_names: ["一班"],
  wordlists: ["课本"],
  today_answered: 0,
  today_total: 2
};
const question = {
  id: "word",
  definition: "苹果",
  options: [],
  part_of_speech: "n."
};
it("班级多选题提交选项 ID 而非选项文字", async () => {
  c.next.mockResolvedValue({
    work: dailyWork,
    question: {
      ...question,
      question_type: "multi_select",
      multi_select: {
        text: "This is fine.",
        highlight_start: 8,
        highlight_end: 12,
        options: [
          { option_id: "a", definition: "不错" },
          { option_id: "b", definition: "精细" },
          { option_id: "c", definition: "坏" }
        ]
      }
    }
  });
  c.answer
    .mockReset()
    .mockResolvedValue({ answer: "不错 / 精细", correct: true });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  await actor.click(await screen.findByRole("checkbox", { name: "不错" }));
  await actor.click(screen.getByRole("checkbox", { name: "精细" }));
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  expect(await screen.findByText("答对了")).toBeVisible();
  expect(c.answer).toHaveBeenLastCalledWith(
    "d",
    expect.objectContaining({
      answer: "",
      selected_option_ids: ["a", "b"]
    })
  );
});

it("班级跟读连续点同一位置只跳过当前题", async () => {
  c.next
    .mockReset()
    .mockResolvedValueOnce({
      work: dailyWork,
      question: { ...question, follow_along: { word: "apple" } }
    })
    .mockResolvedValue({
      work: dailyWork,
      question: { ...question, id: "second", follow_along: { word: "pear" } }
    });
  c.answer
    .mockReset()
    .mockResolvedValue({ answer: "", correct: false, graded: false });
  renderWithProviders(<StudentExercise id="d" />);
  fireEvent.click(await screen.findByRole("button", { name: "跳过 apple" }), {
    detail: 1,
    clientX: 20,
    clientY: 20
  });
  const second = await screen.findByRole("button", { name: "跳过 pear" });
  fireEvent.click(second, { detail: 2, clientX: 20, clientY: 20 });
  expect(c.answer).toHaveBeenCalledTimes(1);
  fireEvent.click(second, { detail: 0 });
  await waitFor(() => expect(c.answer).toHaveBeenCalledTimes(2));
});

it("班级翻译回执读取失败时重试本题而不是取下一题", async () => {
  const translation = {
    stage: "checking",
    clues: [{ text: "把书放到中央。", style: "balanced_fluency" }],
    can_retry: false
  };
  c.next.mockReset().mockResolvedValue({
    work: dailyWork,
    question: { ...question, question_type: "translation", translation }
  });
  c.translation
    .mockReset()
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({
      work: { ...dailyWork, today_answered: 1 },
      question: {
        ...translation,
        stage: "complete",
        reference: "Centre the book."
      }
    });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  await actor.click(
    await screen.findByRole("button", { name: "重试" }, { timeout: 3000 })
  );
  expect(await screen.findByText("Centre the book.")).toBeVisible();
  expect(
    screen.getByRole("progressbar", { name: "今日进度" })
  ).toHaveTextContent("1 / 2");
  expect(c.next).toHaveBeenCalledTimes(1);
});

it("班级翻译提交结果未知时用原请求键重试，并展示服务端评阅", async () => {
  const translation = {
    stage: "answer",
    clues: [{ text: "把书放到中央。", style: "balanced_fluency" }],
    can_retry: false
  };
  c.next.mockResolvedValue({
    work: dailyWork,
    question: { ...question, question_type: "translation", translation }
  });
  c.submitTranslation
    .mockReset()
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({
      work: dailyWork,
      question: {
        ...translation,
        stage: "complete",
        reference: "Centre the book."
      }
    });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  await actor.type(await screen.findByRole("textbox"), "Centre the book.");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  await actor.click(await screen.findByRole("button", { name: /重试原/ }));
  expect(await screen.findByText("Centre the book.")).toBeVisible();
  expect(c.submitTranslation.mock.calls[1]).toEqual(
    c.submitTranslation.mock.calls[0]
  );
});

it("服务器拒绝无效答案后允许修正重新提交，未成功前不计入进度", async () => {
  c.next.mockResolvedValue({ work: dailyWork, question });
  c.answer
    .mockReset()
    .mockRejectedValueOnce(new HttpError(400, "invalid"))
    .mockResolvedValue({ answer: "apple", correct: true });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  const input = await screen.findByLabelText("英文答案");
  await actor.type(input, "bad");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("alert");
  expect(input).toBeEnabled();
  expect(screen.getByRole("button", { name: "刷新" })).toBeEnabled();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await actor.clear(input);
  await actor.type(input, "apple");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  expect(await screen.findByText("答对了")).toBeVisible();
  expect(c.answer.mock.calls[1]![1].answer).toBe("apple");
  expect(c.answer.mock.calls[1]![1].idempotency_key).not.toBe(
    c.answer.mock.calls[0]![1].idempotency_key
  );
  expect(
    screen.getByRole("progressbar", { name: "今日进度" })
  ).toHaveTextContent("1 / 2");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  expect(screen.getByRole("button", { name: "下一题" })).toBeEnabled();
});
it("超时重放已接受的错误答案只推进一次，当天最后一题显示今日完成", async () => {
  c.next.mockResolvedValue({
    work: {
      ...dailyWork,
      today_answered: 1,
      progress: { ...dailyWork.progress, covered: 1, answered: 1 }
    },
    question
  });
  c.answer
    .mockReset()
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({ answer: "apple", correct: false });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  const input = await screen.findByLabelText("英文答案");
  await actor.type(input, "pear");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("alert");
  expect(input).toBeDisabled();
  expect(
    screen.getByRole("progressbar", { name: "今日进度" })
  ).toHaveTextContent("1 / 2");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  expect(await screen.findByText("apple")).toBeVisible();
  expect(c.answer.mock.calls[1]).toEqual(c.answer.mock.calls[0]);
  expect(
    screen.getByRole("progressbar", { name: "今日进度" })
  ).toHaveTextContent("2 / 2");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  expect(screen.getByText("总进度 2 / 3")).toBeVisible();
  expect(screen.getByText("已完成今日学习")).toBeVisible();
  expect(screen.queryByRole("button", { name: "下一题" })).toBeNull();
});
it("答错也完成整轮最后一题，保留正确答案并提供返回入口", async () => {
  c.next.mockResolvedValue({
    work: { ...dailyWork, progress, today_total: 1 },
    question
  });
  c.answer.mockReset().mockResolvedValue({ answer: "apple", correct: false });
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  await actor.type(await screen.findByLabelText("英文答案"), "pear");
  await actor.click(screen.getByRole("button", { name: "提交答案" }));
  expect(await screen.findByText("apple")).toBeVisible();
  expect(screen.getByText("已完成")).toBeVisible();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  expect(screen.queryByRole("button", { name: "下一题" })).toBeNull();
  expect(
    screen.getAllByRole("link", { name: "我的任务" }).at(-1)
  ).toHaveAttribute("href", "/student/practice");
});
it.each(["班级", "作业"])("关闭学情时刷新当前%s成员进度", async (kind) => {
  const fresh = {
    ...member,
    progress: { ...progress, covered: 1, answered: 1, correct: 0, graded: 1 }
  };
  const task = {
    id: "t",
    name: "听写",
    kind: "daily",
    classes: [{ id: "c", name: "一班" }],
    participating: 1,
    completed: 0,
    started: 0,
    excluded: 0
  };
  c.detail.mockResolvedValue(room);
  c.members
    .mockReset()
    .mockResolvedValueOnce({ items: [member], total: 1 })
    .mockResolvedValue({ items: [fresh], total: 1 });
  c.task
    .mockReset()
    .mockResolvedValueOnce({ task, members: [member], sources: [] })
    .mockResolvedValue({
      task: { ...task, completed: 1 },
      members: [fresh],
      sources: []
    });
  c.study.mockReset().mockResolvedValue({ member: fresh, wordlists: [] });
  const actor = userEvent.setup();
  renderWithProviders(
    kind === "作业" ? (
      <TeacherTaskDetail id="t" classId="c" />
    ) : (
      <ClassDetail id="c" />
    )
  );
  await actor.click(await screen.findByRole("button", { name: /小林/ }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(await dialog.findByText("100%")).toBeVisible();
  await actor.click(dialog.getByRole("button", { name: "关闭" }));
  await waitFor(() =>
    expect(kind === "作业" ? c.task : c.members).toHaveBeenCalledTimes(2)
  );
  expect(await screen.findByText("100%")).toBeVisible();
});

it("超过 200 字不发请求，缩短到上限可提交，服务端拒绝后也可刷新取题", async () => {
  c.next
    .mockReset()
    .mockResolvedValueOnce({ work: dailyWork, question })
    .mockResolvedValue({
      work: dailyWork,
      question: { ...question, id: "new", definition: "香蕉" }
    });
  c.answer.mockReset().mockRejectedValueOnce(new HttpError(400, "bad request"));
  const actor = userEvent.setup();
  renderWithProviders(<StudentExercise id="d" />);
  const input = await screen.findByLabelText("英文答案");
  await actor.click(input);
  await actor.paste("x".repeat(201));
  const submit = screen.getByRole("button", { name: "提交答案" });
  expect(submit).toBeDisabled();
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(c.answer).not.toHaveBeenCalled();
  await actor.keyboard("{Backspace}");
  expect(submit).toBeEnabled();
  await actor.click(submit);
  await actor.click(await screen.findByRole("button", { name: "刷新" }));
  expect(await screen.findByText(/香蕉/)).toBeVisible();
  expect(c.answer).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("英文答案")).toHaveValue("");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
});

it("只移除一份词表时无需再次授权未改动的私密词表", async () => {
  c.detail.mockResolvedValue({ ...room, wordlist_count: 2 });
  c.sources.mockResolvedValue({
    revision: 3,
    items: [
      {
        id: "a",
        name: "颜色",
        available: true,
        is_private: true,
        other_task_count: 1
      },
      {
        id: "b",
        name: "动物",
        available: true,
        is_private: true,
        other_task_count: 0
      }
    ]
  });
  c.previewSources.mockResolvedValue({
    fingerprint: "keep",
    private_count: 1,
    member_count: 1,
    added: 0,
    removed: 2,
    min_questions: 2,
    max_questions: 2
  });
  const actor = userEvent.setup();
  renderWithProviders(<ClassDetail id="c" initialTab="sources" />);
  await actor.click(
    (await screen.findAllByRole("button", { name: "词表操作" }))[0]!
  );
  await actor.click(await screen.findByRole("menuitem", { name: "移除词表" }));
  const modal = within(await screen.findByRole("dialog"));
  expect(await modal.findByRole("button", { name: "确认移除" })).toBeEnabled();
  expect(modal.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(modal.getByText(/1 项作业/)).toBeVisible();
});

it("跨同名班作业显示班级数，同名不重复排列", async () => {
  c.work.mockResolvedValue({
    items: [
      {
        id: "one",
        name: "共同复习",
        status: "ready",
        kind: "longterm",
        class_names: ["一班", "一班"],
        wordlists: [],
        progress
      }
    ],
    total: 1
  });
  renderWithProviders(<StudentClasses userId="u" />);
  await screen.findByText("共同复习");
  expect(screen.getByText(/一班.*2 个班级/)).toBeVisible();
  expect(screen.queryByText(/一班 · 一班/)).toBeNull();
});

it("勾选整目录排除班级已有项，取消其中一份后半选且一次确认", async () => {
  const words = ["已在班级", "词表甲", "词表乙"].map((name) => ({
    name,
    id: name,
    owner_user_id: "u",
    state: "draft",
    item_count: 1
  }));
  c.library.mockResolvedValueOnce({
    version: "v",
    ancestors: [],
    items: [
      {
        id: "f",
        name: "单元",
        wordlist_id: null,
        path: [],
        descendant_wordlist_ids: words.map((w) => w.id)
      },
      {
        id: "b",
        wordlist_id: "词表乙",
        wordlist: words[2],
        name: "词表乙",
        path: []
      }
    ],
    pagination: { total_pages: 1 }
  });
  c.wordlistSelection.mockResolvedValueOnce({
    version: "v",
    wordlists: words,
    unshareable_wordlist_ids: ["已在班级"]
  });
  const actor = userEvent.setup();
  const confirm = vi.fn();
  renderWithProviders(
    <ChooseSources
      userId="u"
      existing={["已在班级"]}
      limit={2}
      close={vi.fn()}
      confirm={confirm}
    />
  );
  const folder = await screen.findByRole("checkbox", {
    name: /选择文件夹 单元/
  });
  await actor.click(folder);
  await waitFor(() => expect(folder).toBeChecked());
  await actor.click(screen.getByRole("checkbox", { name: /词表乙/ }));
  expect(folder).toBePartiallyChecked();
  await actor.click(screen.getByRole("button", { name: "确认选择" }));
  expect(confirm).toHaveBeenCalledWith([
    { id: "词表甲", name: "词表甲", is_private: true, item_count: 1 }
  ]);
});

it("教师目录含历史拒审草稿时整批不勾选，保留原有选择", async () => {
  const [before, valid, blocked] = ["先选", "可用", "改名后的草稿"].map(
    (id) => ({
      id,
      name: id,
      owner_user_id: "u",
      state: "draft",
      item_count: 1
    })
  );
  c.library.mockResolvedValueOnce({
    version: "v",
    ancestors: [],
    pagination: { total_pages: 1 },
    items: [
      {
        id: "node",
        wordlist_id: before!.id,
        name: before!.name,
        wordlist: before,
        path: []
      },
      {
        id: "folder",
        name: "复习",
        wordlist_id: null,
        path: [],
        descendant_wordlist_ids: [valid!.id, blocked!.id]
      }
    ]
  });
  c.wordlistSelection.mockResolvedValueOnce({
    version: "v",
    wordlists: [valid, blocked],
    unshareable_wordlist_ids: [blocked!.id]
  });
  const actor = userEvent.setup();
  const confirm = vi.fn();
  renderWithProviders(
    <ChooseSources
      userId="u"
      existing={[]}
      limit={5}
      close={vi.fn()}
      confirm={confirm}
    />
  );
  await actor.click(await screen.findByRole("checkbox", { name: /先选/ }));
  await actor.click(screen.getByRole("checkbox", { name: /选择文件夹 复习/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/不可用/);
  await actor.click(screen.getByRole("button", { name: "确认选择" }));
  expect(confirm).toHaveBeenCalledWith([
    { id: "先选", name: "先选", is_private: true, item_count: 1 }
  ]);
});

it("班级每日任务详情以任务名为标题，区分今日答题和总覆盖", async () => {
  c.next.mockResolvedValue({
    work: {
      ...dailyWork,
      today_answered: 1,
      progress: { ...progress, total: 20, covered: 7 }
    },
    question
  });
  renderWithProviders(<StudentExercise id="d" />);
  const bar = await screen.findByRole("progressbar", { name: "今日进度" });
  expect(bar).toHaveAttribute("aria-valuenow", "1");
  expect(bar).toHaveAttribute("aria-valuemax", "2");
  expect(screen.getByText("总进度 7 / 20")).toBeVisible();
  expect(
    screen.getByRole("heading", { level: 1, name: dailyWork.name })
  ).toBeVisible();
});

it("重开已完成的班级练习仍可进入下一项", async () => {
  c.next.mockResolvedValue({
    work: { ...dailyWork, status: "completed" },
    question: null
  });
  c.overview.mockResolvedValueOnce({
    today: { total: 2, completed: 1 },
    featured: {
      id: "next",
      name: "下一项",
      source: "personal",
      status: "ready",
      action: "resume",
      run_id: "saved"
    },
    upcoming: []
  });
  renderWithProviders(<StudentExercise id="d" />);
  expect(
    await screen.findByRole("link", { name: "开始下一项" })
  ).toHaveAttribute("href", "/student/practice/saved?from=tasks");
});

it("教师查看分题型首答，结束时按整份作业影响人数确认并刷新报告", async () => {
  const task = {
    id: "t",
    name: "班级听写",
    classes: [
      { id: "a", name: "一班" },
      { id: "b", name: "二班" }
    ],
    kind: "longterm",
    status: "ready",
    assignment_version: 2,
    question_types: ["dictation"],
    report: {
      revision: 4,
      can_end: true,
      active: 1,
      published: 2,
      unstarted: 1,
      partial: 0,
      blocked_count: 0,
      shortfall: 0,
      exclusions: {},
      end_affected: 3,
      end_unfinished: 2,
      ended_at: null,
      by_type: [
        {
          question_type: "dictation",
          total: 12,
          answered: 10,
          correct: 7,
          graded: 8,
          ungraded: 2,
          skipped: 0
        }
      ]
    }
  };
  const detail = { task, sources: [], members: [] };
  c.task
    .mockReset()
    .mockResolvedValueOnce(detail)
    .mockResolvedValue({
      ...detail,
      task: {
        ...task,
        status: "ended",
        report: { ...task.report, can_end: false }
      }
    });
  c.endTask.mockResolvedValue({ ...task, status: "ended" });
  renderWithProviders(<TeacherTaskDetail id="t" classId="a" />);
  const actor = userEvent.setup();
  const row = await screen.findByRole("row", { name: /听写/ });
  expect(
    within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent)
  ).toEqual(["12", "10", "8", "7", "2", "0"]);
  await actor.click(screen.getByRole("button", { name: "提前结束" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/3 人.*2 人/)).toBeVisible();
  await actor.click(dialog.getByRole("button", { name: "确认结束" }));
  await waitFor(() =>
    expect(c.endTask).toHaveBeenCalledWith("t", {
      expected_revision: 4,
      idempotency_key: expect.any(String)
    })
  );
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "提前结束" })).toBeNull()
  );
});

it("补练使用独立题号和回执，不再累计主练覆盖", async () => {
  const work = {
    id: "t",
    name: "期末",
    kind: "longterm",
    class_names: ["一班"],
    wordlists: [],
    status: "completed",
    assignment_version: 2,
    progress: { ...progress, total: 21, covered: 21, answered: 21 },
    can_remedy: true,
    remedy_days_left: 7
  };
  c.next.mockReset().mockResolvedValue({ work, question: null });
  c.nextRemedy.mockResolvedValue({
    status: "ready",
    remedy_id: "r",
    question: {
      id: "r",
      question_type: "spelling",
      definition: "苹果",
      part_of_speech: "n.",
      options: []
    }
  });
  c.answerRemedy.mockResolvedValue({ correct: true, answer: "apple" });
  c.answer.mockClear();
  renderWithProviders(<StudentExercise id="t" />);
  const actor = userEvent.setup();
  await actor.click(await screen.findByRole("button", { name: "开始补练" }));
  await actor.type(await screen.findByRole("textbox"), "apple");
  await actor.click(screen.getByRole("button", { name: /提交/ }));
  await waitFor(() =>
    expect(c.answerRemedy).toHaveBeenCalledWith(
      "t",
      "r",
      expect.objectContaining({ question_id: "r", answer: "apple" })
    )
  );
  expect(c.answer).not.toHaveBeenCalled();
  expect(screen.getByText(/21 \/ 21/)).toBeInTheDocument();
});

it("新版跟读最低数不足时不可跳过，不提交空录音", async () => {
  c.next.mockReset().mockResolvedValue({
    work: { ...dailyWork, assignment_version: 2 },
    question: {
      ...question,
      can_skip: false,
      follow_along: { word: "apple" }
    }
  });
  c.answer.mockClear();
  renderWithProviders(<StudentExercise id="d" />);
  await userEvent.click(
    await screen.findByRole("button", { name: "跳过 apple" })
  );
  expect(c.answer).not.toHaveBeenCalled();
  expect(screen.getByText(/本题需要提交有效录音/)).toBeVisible();
});

it("班级听写成功取音前不可提交，20 题批次完成后继续第 21 题", async () => {
  const work = {
    ...dailyWork,
    assignment_version: 2,
    today_total: 21,
    today_answered: 19,
    progress: { ...progress, total: 21, covered: 19, answered: 19 },
    batch_answered: 19,
    batch_total: 20
  };
  c.next
    .mockReset()
    .mockResolvedValueOnce({
      work,
      question: {
        ...question,
        definition: "____ the dog.",
        question_type: "dictation"
      }
    })
    .mockResolvedValue({
      work: {
        ...work,
        today_answered: 20,
        batch_answered: 0,
        batch_total: 1,
        can_remedy: true
      },
      question: { ...question, id: "last" }
    });
  c.answer.mockResolvedValue({ correct: false, answer: "walk" });
  c.dictationAudio
    .mockRejectedValueOnce(new HttpError(403, "denied"))
    .mockResolvedValue({
      policy_version: "dictation_v1",
      audio: {
        url: "/audio",
        accent_group: "uk",
        expires_at: new Date(Date.now() + 60000).toISOString()
      }
    });
  vi.stubGlobal(
    "Audio",
    class {
      play = vi.fn().mockResolvedValue(undefined);
      pause() {}
    }
  );
  try {
    renderWithProviders(<StudentExercise id="d" />);
    const actor = userEvent.setup();
    await actor.type(await screen.findByRole("textbox"), "run");
    const submit = screen.getByRole("button", { name: /提交/ });
    expect(submit).toBeDisabled();
    await screen.findByText("播放失败，请重试");
    await actor.click(screen.getByRole("button", { name: "播放听写录音" }));
    await waitFor(() => expect(submit).toBeEnabled());
    await actor.click(submit);
    await actor.click(await screen.findByRole("button", { name: "下一题" }));
    expect(await screen.findByText("本批已完成")).toBeVisible();
    await actor.click(screen.getByRole("button", { name: "继续下一批" }));
    expect(await screen.findByText(/本批进度.*0.*1/)).toBeVisible();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("成员行区分尚未首答和当天还未开始的老进度", () => {
  const report = {
    status: "ready",
    today_answered: 0,
    today_total: 3,
    shortfall: 0,
    invalid_count: 0,
    by_type: [
      {
        question_type: "spelling" as const,
        total: 5,
        answered: 0,
        correct: 0,
        graded: 0,
        ungraded: 0,
        skipped: 0
      }
    ]
  };
  const { rerender } = renderWithProviders(<StudentResult report={report} />);
  expect(screen.getByText(/未开始 · 今日进度 0 \/ 3/)).toBeVisible();
  rerender(
    <StudentResult
      report={{
        ...report,
        by_type: [{ ...report.by_type[0]!, answered: 1, graded: 1 }]
      }}
    />
  );
  expect(screen.getByText(/进行中 · 今日进度 0 \/ 3/)).toBeVisible();
});

it.each(["无后续题目", "服务暂时不可用"])(
  "详情回读%s时，最后一题答案保留到学生主动继续",
  async (state) => {
    const work = {
      ...dailyWork,
      assignment_version: 2,
      status: "completed",
      can_remedy: true
    };
    c.workDetail.mockReset().mockResolvedValueOnce(work);
    if (state === "服务暂时不可用")
      c.workDetail.mockRejectedValueOnce(new HttpError(503, "unavailable"));
    c.workDetail.mockResolvedValue({ ...work, can_remedy: false });
    c.nextRemedy
      .mockReset()
      .mockResolvedValueOnce({
        status: "ready",
        remedy_id: "r",
        question: { ...question, id: "r", question_type: "spelling" }
      })
      .mockResolvedValue({
        status: "completed",
        remedy_id: null,
        question: null
      });
    c.answerRemedy
      .mockReset()
      .mockResolvedValue({ correct: false, answer: "apple" });
    const actor = userEvent.setup();
    renderWithProviders(<StudentWorkDetails id="d" />);
    await actor.click(await screen.findByRole("button", { name: "开始补练" }));
    await actor.type(await screen.findByRole("textbox"), "pear");
    await actor.click(screen.getByRole("button", { name: "提交答案" }));
    await waitFor(() => expect(c.workDetail).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("apple")).toBeVisible();
    await actor.click(screen.getByRole("button", { name: "下一题" }));
    expect(await screen.findByText(/暂无待补练/)).toBeVisible();
    await actor.click(screen.getByRole("button", { name: "返回主练" }));
    expect(
      await screen.findByRole("heading", { name: "班级作业" })
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "开始补练" })).toBeNull();
  }
);

it.each([
  ["main", 403],
  ["remedy", 409]
] as const)(
  "班级听写 %s 重播必须重新授权，拒绝后不复用已签名的 URL",
  async (classMode, status) => {
    const play = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal(
      "Audio",
      class {
        play = play;
        pause() {}
      }
    );
    c.dictationAudio
      .mockReset()
      .mockResolvedValueOnce({
        policy_version: "dictation_v1",
        audio: {
          url: "/signed",
          expires_at: new Date(Date.now() + 60000).toISOString(),
          accent_group: "uk"
        }
      })
      .mockRejectedValueOnce(new HttpError(status, "unavailable"));
    try {
      const actor = userEvent.setup();
      renderWithProviders(
        <DictationAudio
          runId="work"
          questionId="question"
          classMode={classMode}
          autoplay={false}
        />
      );
      await actor.click(screen.getByRole("button", { name: "播放听写录音" }));
      await actor.click(
        await screen.findByRole("button", { name: "重播听写录音" })
      );
      expect(c.dictationAudio).toHaveBeenCalledTimes(2);
      expect(c.dictationAudio).toHaveBeenLastCalledWith(
        "work",
        "question",
        expect.objectContaining({ remedy: classMode === "remedy" })
      );
      expect(await screen.findByText("播放失败，请重试")).toBeVisible();
      expect(play).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  }
);

it("完成后推荐常规学习保留班名且不沿用旧任务标题", async () => {
  c.next.mockResolvedValue({
    work: { ...dailyWork, status: "completed" },
    question: null
  });
  c.overview.mockResolvedValueOnce({
    today: { total: 2, completed: 1 },
    featured: {
      id: "regular",
      source: "class",
      kind: "fixed",
      name: "一班 · 班级长期任务",
      class_names: ["一班"],
      status: "ready",
      action: "start"
    },
    upcoming: []
  });
  renderWithProviders(<StudentExercise id="d" />);
  expect(
    await screen.findByRole("heading", { name: /一班.*班级常规学习/ })
  ).toBeVisible();
  expect(screen.queryByText(/班级长期任务/)).toBeNull();
});

it("班级任务末页越界时重新读取最后有效页", async () => {
  const item = {
    id: "daily",
    name: "课堂拼写",
    status: "ready",
    kind: "daily",
    class_names: ["一班"],
    wordlists: [],
    progress,
    today_answered: 0,
    today_total: 5
  };
  c.work
    .mockClear()
    .mockResolvedValueOnce({ items: [item], total: 9 })
    .mockResolvedValueOnce({ items: [], total: 8 })
    .mockResolvedValue({ items: [{ ...item, name: "剩余任务" }], total: 8 });
  const actor = userEvent.setup();
  renderWithProviders(<StudentClasses userId="u" />);
  await actor.click(await screen.findByRole("button", { name: "下一页" }));
  expect(
    await screen.findByRole("heading", { name: "剩余任务" })
  ).toBeVisible();
  expect(c.work.mock.calls.map(([, q]) => q.page)).toEqual([1, 2, 1]);
  expect(screen.queryByText("2 / 1")).toBeNull();
});
