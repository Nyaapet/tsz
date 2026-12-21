import { browserQueryDefaults } from "@tsz/shared";
import { InterfaceI18nProvider } from "@tsz/shared/i18n/react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider
} from "@tanstack/react-query";
import { beforeEach, it, expect, onTestFinished, vi } from "vitest";
import { getReloadProtection } from "@tsz/shared/recovery";
import { site } from "@/lib/site";
import { HttpError } from "@tsz/api-client";
import { renderWithProviders } from "@/test/render";
const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  capabilities: vi.fn(),
  create: vi.fn(),
  start: vi.fn(),
  detail: vi.fn(),
  list: vi.fn(),
  selection: vi.fn(),
  get: vi.fn(),
  myDetail: vi.fn(),
  push: vi.fn(),
  user: { id: "learner", roles: ["student"] }
}));
vi.mock("@/lib/request", () => ({
  api: {
    learning: { capabilities: mocks.capabilities },
    learningPlans: {
      preview: mocks.preview,
      create: mocks.create,
      start: mocks.start,
      detail: mocks.detail
    },
    wordList: {
      get: mocks.get,
      myDetail: mocks.myDetail,
      library: { list: mocks.list, selection: mocks.selection }
    }
  }
}));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (f: (s: unknown) => unknown) => f({ user: mocks.user }),
    { getState: () => ({ user: mocks.user }) }
  )
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
import { LearningPlanCreator } from "./LearningPlanCreator";
import { LearningTaskCreator } from "./LearningTasks";
const wordlist = {
  id: "list",
  name: "原词表",
  owner_name: "作者",
  state: "published",
  item_count: 35
};
const preview = {
  entry_count: 35,
  eligible_count: 35,
  custom_word_count: 0,
  exclusions: {
    unavailable_entries: 0,
    context_dependent: 0,
    no_chinese_definition: 0,
    no_base_form: 0,
    answer_in_prompt: 0
  },
  settings: { cefr_level: "A1", english_variant: "BrE" },
  estimated_learning_days: 4,
  can_create: true,
  reasons: [],
  preview_fingerprint: "fingerprint"
};
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  localStorage.removeItem("wordlist-practice-types:learner:list");
  vi.spyOn(Date, "now").mockReturnValue(
    new Date("2026-11-02T04:00:00Z").getTime()
  );
  mocks.user = { id: "learner", roles: ["student"] };
  mocks.get.mockResolvedValue(wordlist);
  mocks.myDetail.mockResolvedValue({ ...wordlist, state: "draft" });
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
    practice_features: ["mixed_types_v1", "resume_wordlist_v1"]
  });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  mocks.preview.mockResolvedValue(preview);
  mocks.create.mockResolvedValue({ task: { id: "created", revision: 1 } });
  mocks.start.mockResolvedValue({ id: "run" });
  mocks.detail.mockResolvedValue({ task: { id: "created", revision: 2 } });
  mocks.list.mockResolvedValue({
    version: "v1",
    ancestors: [],
    items: [{ id: "node", wordlist_id: "list", name: "我的备注", wordlist }],
    pagination: { total_pages: 1 }
  });
});
it("区分空目录和搜索无匹配，不把尚在读取的词表当作空结果", async () => {
  let finish!: (value: unknown) => void;
  const empty = {
    version: "v1",
    ancestors: [],
    items: [],
    pagination: { total_pages: 1 }
  };
  mocks.list
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    )
    .mockResolvedValue(empty);
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  fireEvent.click(screen.getByRole("button", { name: /选择词表/ }));
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByText("正在读取词表…");
  expect(dialog.queryByText("这里还没有可选词表")).not.toBeInTheDocument();
  await act(async () => finish(empty));
  await dialog.findByText("这里还没有可选词表");
  const search = dialog.getByLabelText("搜索词表或文件夹");
  fireEvent.change(search, { target: { value: "a".repeat(101) } });
  expect(search).toHaveValue("a".repeat(100));
  const prefix = "A".repeat(98) + "İ";
  fireEvent.change(search, { target: { value: prefix + "z" } });
  expect(search).toHaveValue(prefix);
  expect(mocks.list).toHaveBeenLastCalledWith(
    "owned",
    expect.objectContaining({ q: prefix }),
    expect.anything()
  );
  await dialog.findByText("没有匹配的词表或文件夹");
});

it("第二页缩为空页后可返回，再次进入失效缓存时能取回新增项目", async () => {
  let secondPageReads = 0;
  mocks.list.mockImplementation(async (_space, query) => {
    const secondPage = query.page === 2;
    const empty = secondPage && ++secondPageReads === 1;
    return {
      version: "v1",
      ancestors: [],
      pagination: { total_pages: empty ? 1 : 2 },
      items: empty
        ? []
        : [
            {
              id: "folder",
              wordlist_id: null,
              name: secondPage ? "新增目录" : "已有目录"
            }
          ]
    };
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } }
  });
  render(
    <QueryClientProvider client={client}>
      <LearningPlanCreator userId="learner" />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: /选择词表/ }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(await dialog.findByRole("button", { name: "下一页" }));
  await dialog.findByText("此页已无条目，可返回上一页。");
  fireEvent.click(dialog.getByRole("button", { name: "上一页" }));
  await dialog.findByRole("button", { name: /已有目录/ });
  await act(async () => {
    await client.invalidateQueries({
      queryKey: ["plan-sources", "learner", "owned", undefined, "", 2],
      refetchType: "none"
    });
  });
  fireEvent.click(dialog.getByRole("button", { name: "下一页" }));
  expect(await dialog.findByRole("button", { name: /新增目录/ })).toBeVisible();
  expect(secondPageReads).toBe(2);
});

async function choose() {
  fireEvent.click(screen.getByRole("button", { name: /选择词表/ }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(await within(dialog).findByRole("checkbox"));
  fireEvent.click(within(dialog).getByRole("button", { name: "确认选择" }));
  await screen.findByText("可练习 35 项内容");
}
function openDates() {
  fireEvent.click(
    screen.getByRole("button", {
      name: /选择起止日期|[0-9]{4}\/.*更改/
    })
  );
  return screen.getByRole("dialog", { name: "选择起止日期" });
}
function selectDates(start: string, end: string) {
  const dialog = openDates();
  const month = (day: string) =>
    `${day.slice(0, 4)}年${Number(day.slice(5, 7))}月`;
  const label = (day: string) => `${month(day)}${Number(day.slice(8))}日`;
  function go(day: string) {
    // Tests use dates close to the controlled 2026-11 fixture month.
    for (
      let i = 0;
      !within(dialog).queryByRole("button", { name: label(day) }) && i < 3;
      i++
    ) {
      fireEvent.click(
        within(dialog).getByRole("button", {
          name: day < "2026-11-01" ? "上个月" : "下个月"
        })
      );
    }
    fireEvent.click(within(dialog).getByRole("button", { name: label(day) }));
  }
  go(start);
  go(end);
  fireEvent.click(within(dialog).getByRole("button", { name: "应用日期" }));
}
const defaultSchedule = { start_date: "2026-11-02", end_date: "2026-11-05" };
async function waitForDates() {
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "选择起止日期" })).toBeEnabled()
  );
}
async function applySchedule() {
  await waitForDates();
  selectDates(defaultSchedule.start_date, defaultSchedule.end_date);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /2026\/11\/02 .*更改/ })
    ).toBeEnabled()
  );
}
it("每日任务依赖有效预览，未选日期不能提交，无预计天数也可安排日期", async () => {
  mocks.preview.mockResolvedValue({
    ...preview,
    estimated_learning_days: null
  });
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  const dates = screen.getByRole("button", { name: "选择起止日期" });
  expect(dates).toBeDisabled();
  await choose();
  expect(dates).toBeEnabled();
  const count = screen.getByLabelText("每日题量");
  fireEvent.submit(count.closest("form")!);
  expect(mocks.create).not.toHaveBeenCalled();
  fireEvent.change(count, { target: { value: "0" } });
  expect(dates).toBeDisabled();
  fireEvent.change(count, { target: { value: "10" } });
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() =>
    expect(mocks.create.mock.lastCall?.[0]).toMatchObject({
      schedule: defaultSchedule
    })
  );
});
it("预计天数增加后保留原日期，要求重新选择足够长的时间", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  await applySchedule();
  mocks.preview.mockResolvedValue({
    ...preview,
    estimated_learning_days: 8,
    can_create: false
  });
  fireEvent.change(screen.getByLabelText("每日题量"), {
    target: { value: "5" }
  });
  await screen.findByText(/预计 8 个学习日/);
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  const dialog = openDates();
  expect(
    within(dialog).getByRole("button", { name: "应用日期" })
  ).toBeDisabled();
  expect(
    within(dialog).getByRole("button", { name: "未来 7 天" })
  ).toBeDisabled();
  expect(
    within(dialog).getByRole("button", { name: "2026年11月1日" })
  ).toBeDisabled();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "2026年11月2日" })
  );
  expect(
    within(dialog).getByRole("button", { name: "2026年11月8日" })
  ).toBeDisabled();
  expect(
    within(dialog).getByRole("button", { name: "2026年11月9日" })
  ).toBeEnabled();
  mocks.preview.mockResolvedValue({ ...preview, estimated_learning_days: 8 });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "2026年11月9日" })
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "应用日期" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  expect(mocks.preview.mock.lastCall?.[0].schedule).toEqual({
    start_date: "2026-11-02",
    end_date: "2026-11-09"
  });
});
it("fills a task name from the first selected source without replacing a learner's draft", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  expect(screen.getByLabelText("任务名称")).toHaveValue("原词表练习");
  fireEvent.click(screen.getByRole("button", { name: "编辑" }));
  expect(screen.getByLabelText("任务名称")).not.toHaveAttribute("readonly");
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "我的复习" }
  });
  fireEvent.click(screen.getByRole("button", { name: "完成" }));
  fireEvent.click(screen.getByRole("button", { name: "移除 原词表" }));
  await choose();
  expect(screen.getByLabelText("任务名称")).toHaveValue("我的复习");
});
it("restores selected practice types on reload before requesting a preview", async () => {
  sessionStorage.setItem(
    "wordlist-practice-types:learner:list",
    JSON.stringify(["spelling_zh_to_en", "choice_zh_to_en"])
  );
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  expect(
    screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
  ).toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  ).toBeChecked();
  expect(mocks.preview).toHaveBeenCalledOnce();
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
    "choice_policy",
    "mixed_tiered_v1"
  );
});
it.each([false, true])(
  "录音权限分区下直接加载练习文档，跳转前只解除已保存的表单保护（续练=%s）",
  async (resume) => {
    const previous = site.url;
    Object.assign(site, { url: "https://test.tianshengzhi.com" });
    const protection = getReloadProtection(window);
    const other = Symbol("another draft");
    onTestFinished(() => {
      Object.assign(site, { url: previous });
      protection.setState(other, "clean");
      vi.unstubAllGlobals();
    });
    const id = "01a24a5e-f11d-7256-aa2f-85f821109b4e";
    const assign = vi.fn(() => protection.getState());
    vi.stubGlobal("location", { ...location, assign });
    protection.setState(other, "dirty");
    if (resume) {
      mocks.create.mockResolvedValueOnce({
        task: { id: "existing", revision: 1 },
        current_run: { id, state: "active" }
      });
    } else {
      mocks.start.mockResolvedValueOnce({ id });
    }
    renderWithProviders(
      <LearningTaskCreator wordlistId="list" owned directPractice />
    );
    await screen.findByText("可练习 35 项内容");
    fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
    expect(protection.getState()).toBe("saving");
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith(`/student/practice/${id}`)
    );
    expect(assign).toHaveReturnedWith("dirty");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.start).toHaveBeenCalledTimes(resume ? 0 : 1);
    if (!resume)
      expect(mocks.start.mock.calls[0]![2].includeInitialQuestions).toBe(false);
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    const again = await screen.findByRole("button", { name: "开始练习" });
    expect(again).toBeEnabled();
    expect(mocks.create).toHaveBeenCalledOnce();
    fireEvent.click(again);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
    expect(mocks.create.mock.calls[1]![0].idempotency_key).not.toBe(
      mocks.create.mock.calls[0]![0].idempotency_key
    );
  }
);

it("opens the reused active run and keeps its saved progress without starting a new batch", async () => {
  mocks.create.mockResolvedValue({
    task: { id: "existing", revision: 3 },
    current_run: { id: "saved-run", state: "active", answered_count: 1 },
    can_start: true
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/saved-run")
  );
  expect(mocks.create.mock.lastCall![0]).toHaveProperty("reuse_active", true);
  expect(mocks.start).not.toHaveBeenCalled();
});
it("opens the saved task's next review schedule when no new batch is due", async () => {
  mocks.create.mockResolvedValue({
    task: { id: "existing", revision: 3 },
    current_run: { id: "completed", state: "completed" },
    can_start: false,
    status: "review_waiting"
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/tasks/existing")
  );
  expect(mocks.start).not.toHaveBeenCalled();
});
it("does not silently create a new direct practice against an old backend without reuse support", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
    choice_policies: ["strict_tiered_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByRole("alert");
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "我的任务" })).toHaveAttribute(
    "href",
    "/student/practice"
  );
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
});
it("an old backend keeps single-type tasks available but does not accept an unsupported combination", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
    choice_policies: ["strict_tiered_v1"]
  });
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  );
  await screen.findByRole("alert");
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
  );
  await applySchedule();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
    "choice_policy",
    "strict_tiered_v1"
  );
});
it("explains missing question sources separately from first-batch selection", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "form_spelling_zh_to_en",
      "multi_select_en_to_zh",
      "follow_along"
    ],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
    practice_modes: ["mastery_v1"]
  });
  mocks.preview.mockImplementation(async (input) => ({
    ...preview,
    practice_readiness:
      input.question_type === "multi_select_en_to_zh" && input.follow_along_mode
        ? [
            {
              question_type: "multi_select",
              source_count: 0,
              first_batch_count: 0,
              reasons: ["missing_structure"]
            },
            {
              question_type: "spelling",
              source_count: 4,
              first_batch_count: 0,
              reasons: ["not_in_first_batch"]
            },
            {
              question_type: "follow_along",
              source_count: 3,
              first_batch_count: 3,
              reasons: []
            }
          ]
        : undefined
  }));
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  fireEvent.click(screen.getByRole("checkbox", { name: /^多选 / }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^跟读 / }));

  const breakdown = within(
    await screen.findByRole("list", { name: "分题型预览" })
  );
  expect(breakdown.getByText(/缺少合适的语法结构/)).toBeInTheDocument();
  expect(breakdown.getByText(/有题源，本批未排入/)).toBeInTheDocument();
  expect(breakdown.getByText(/4 项题源 · 首批 0 题/)).toBeInTheDocument();
  expect(breakdown.getByText(/3 项题源 · 首批 3 题/)).toBeInTheDocument();
});

it("keeps direct practice and plan readiness separate for the same preview input", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  mocks.preview.mockImplementation(async (_input, options) => ({
    ...preview,
    practice_readiness:
      options.includeReadiness === false
        ? undefined
        : [
            {
              question_type: "spelling",
              source_count: 35,
              first_batch_count: 20,
              reasons: []
            }
          ]
  }));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } }
  });
  const show = (directPractice: boolean) =>
    render(
      <QueryClientProvider client={client}>
        <LearningTaskCreator
          wordlistId="list"
          owned
          directPractice={directPractice}
        />
      </QueryClientProvider>
    );
  const direct = show(true);
  await screen.findByText("可练习 35 项内容");
  const [directInput, options] = mocks.preview.mock.lastCall!;
  expect(options).toMatchObject({ includeReadiness: false });
  expect(
    screen.queryByRole("list", { name: "分题型预览" })
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled();
  direct.unmount();

  show(false);
  fireEvent.click(await screen.findByRole("button", { name: "长期任务" }));
  const breakdown = await screen.findByRole("list", { name: "分题型预览" });
  expect(within(breakdown).getByText(/35 项题源 · 首批 20 题/)).toBeVisible();
  expect(mocks.preview.mock.lastCall![0]).toEqual(directInput);
});

it("词表只选跟读时直接显示口音和麦克风要求，不承诺当轮错题重练", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "follow_along"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  fireEvent.click(await screen.findByRole("checkbox", { name: /^跟读 / }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^拼写 / }));
  expect(await screen.findByText(/英音.*麦克风/)).toBeVisible();
  expect(screen.queryByText(/错题重练/)).not.toBeInTheDocument();
  expect(mocks.preview).toHaveBeenLastCalledWith(
    expect.objectContaining({ follow_along_mode: "only_v1" }),
    expect.anything()
  );
});

it("offers all five question types in direct practice and preserves the selection", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "spelling_zh_to_en",
      "form_spelling_zh_to_en",
      "choice_en_to_zh",
      "multi_select_en_to_zh",
      "follow_along",
      "translation_zh_to_en"
    ],
    choice_policies: [
      "strict_tiered_v1",
      "mixed_tiered_v1",
      "multi_single_v1",
      "multi_single_spelling_v1"
    ],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  const view = renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  for (const label of [/^单选 /, /^多选 /, /^跟读 /, /^翻译 /]) {
    fireEvent.click(screen.getByRole("checkbox", { name: label }));
  }
  const selection = {
    question_type: "multi_select_en_to_zh",
    choice_policy: "multi_single_spelling_v1",
    follow_along_mode: "mixed_v1",
    translation_mode: "mixed_v1"
  };
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject(selection)
  );
  const submit = screen.getByRole("button", { name: "开始练习" });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
  );
  expect(mocks.create.mock.lastCall?.[0]).toMatchObject({
    ...selection,
    reuse_active: true
  });
  view.unmount();
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  for (const label of [/^单选 /, /^多选 /, /^拼写 /, /^跟读 /, /^翻译 /]) {
    expect(await screen.findByRole("checkbox", { name: label })).toBeChecked();
  }
});

it("previews and starts spelling with translation in direct practice", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "spelling_zh_to_en",
      "form_spelling_zh_to_en",
      "translation_zh_to_en"
    ],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  fireEvent.click(await screen.findByRole("checkbox", { name: /^翻译 / }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject({
      question_type: "form_spelling_zh_to_en",
      translation_mode: "mixed_v1"
    })
  );
  expect(mocks.preview.mock.lastCall?.[0]).toHaveProperty("reuse_active", true);
  const submit = screen.getByRole("button", { name: "开始练习" });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
  );
  expect(mocks.create.mock.lastCall?.[0]).toHaveProperty("reuse_active", true);
});

it("creates a task with choice, spelling and read-aloud selected together", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_en_to_zh", "follow_along"],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"]
  });
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("checkbox", { name: /^单选 看英文/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^跟读 / }));
  expect(screen.getByRole("checkbox", { name: /^拼写 / })).toBeChecked();
  await applySchedule();
  const submit = screen.getByRole("button", { name: "创建任务" });
  await waitFor(() => expect(submit).toBeEnabled());
  const selection = {
    question_type: "choice_en_to_zh",
    choice_policy: "mixed_tiered_v1",
    follow_along_mode: "mixed_v1"
  };
  expect(mocks.preview).toHaveBeenLastCalledWith(
    expect.objectContaining(selection),
    expect.anything()
  );
  fireEvent.click(submit);
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining(selection),
      expect.anything()
    )
  );
});
it("previews translation alone and with another selected question type", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "spelling_zh_to_en",
      "follow_along",
      "translation_zh_to_en"
    ]
  });
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  const translation = await screen.findByRole("checkbox", { name: /^翻译 / });
  fireEvent.click(translation);
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({ translation_mode: "mixed_v1" }),
      expect.anything()
    )
  );
  fireEvent.click(screen.getByRole("checkbox", { name: /^拼写 / }));
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({ translation_mode: "only_v1" }),
      expect.anything()
    )
  );
  fireEvent.click(screen.getByRole("checkbox", { name: /^跟读 / }));
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        follow_along_mode: "only_v1",
        translation_mode: "mixed_v1"
      }),
      expect.anything()
    )
  );
});
it("preserves the multi-select fallback policy when read-aloud is also selected", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "form_spelling_zh_to_en",
      "choice_en_to_zh",
      "multi_select_en_to_zh",
      "follow_along"
    ],
    choice_policies: [
      "strict_tiered_v1",
      "mixed_tiered_v1",
      "multi_single_v1",
      "multi_single_spelling_v1"
    ]
  });
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("checkbox", { name: /^拼写 / }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^多选 / }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^跟读 / }));

  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject({
      question_type: "multi_select_en_to_zh",
      choice_policy: "strict_tiered_v1",
      follow_along_mode: "mixed_v1"
    })
  );

  fireEvent.click(screen.getByRole("checkbox", { name: /^单选 / }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^拼写 / }));
  const selection = {
    question_type: "multi_select_en_to_zh",
    choice_policy: "multi_single_spelling_v1",
    follow_along_mode: "mixed_v1"
  };
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject(selection)
  );
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() =>
    expect(mocks.create.mock.lastCall?.[0]).toMatchObject(selection)
  );
});
it("clears cached capabilities on a legacy 404 and lets the learner remove an unsupported selected type", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <LearningTaskCreator wordlistId="list" owned />
    </QueryClientProvider>
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  );
  await applySchedule();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  mocks.capabilities.mockRejectedValueOnce(new HttpError(404, "old API"));
  await act(async () => {
    await client.refetchQueries({
      queryKey: ["learning", "learner", "capabilities"]
    });
  });
  await screen.findByRole("alert");
  const choice = screen.getByRole("checkbox", {
    name: "单选 看中文，选英文"
  });
  expect(choice).toBeChecked();
  expect(choice).toBeEnabled();
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  fireEvent.click(choice);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  expect(mocks.preview.mock.lastCall![0]).not.toHaveProperty("question_type");
  expect(mocks.preview.mock.lastCall![0]).not.toHaveProperty("practice_mode");
});
it.each([false, true])(
  "blocks task creation after a capability request failure with directPractice=%s",
  async (directPractice) => {
    mocks.capabilities.mockRejectedValueOnce(
      new HttpError(503, "temporarily unavailable")
    );
    renderWithProviders(
      <LearningTaskCreator
        wordlistId="list"
        owned
        directPractice={directPractice}
      />
    );
    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", {
        name: directPractice ? "开始练习" : "创建任务"
      })
    ).toBeDisabled();
    expect(mocks.preview).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "重新加载练习选项" }));
    await screen.findByText("可练习 35 项内容");
    if (!directPractice) await applySchedule();
    expect(
      screen.getByRole("button", {
        name: directPractice ? "开始练习" : "创建任务"
      })
    ).toBeEnabled();
  }
);
it("refreshes the saved task revision after a definite start conflict", async () => {
  mocks.start.mockImplementation(async (_id, input) => {
    if (input.expected_revision !== 2)
      throw new HttpError(409, "任务版本已变化");
    return { id: "run" };
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "重试开始练习" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
  );
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.detail).toHaveBeenCalledWith("created", {
    signal: expect.any(AbortSignal)
  });
  expect(mocks.start.mock.calls[1]![1]).toMatchObject({ expected_revision: 2 });
  expect(mocks.start.mock.calls[1]![1].idempotency_key).not.toBe(
    mocks.start.mock.calls[0]![1].idempotency_key
  );
});
it.each([
  [false, "spelling_zh_to_en"],
  [true, "spelling_zh_to_en"],
  [false, "choice_zh_to_en"],
  [true, "choice_zh_to_en"]
] as const)(
  "starts direct wordlist practice with owned=%s and question type %s",
  async (owned, questionType) => {
    mocks.capabilities.mockResolvedValue({
      question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
      choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
      practice_features: ["mixed_types_v1", "resume_wordlist_v1"],
      practice_modes: ["mastery_v1"]
    });
    renderWithProviders(
      <LearningTaskCreator wordlistId="list" owned={owned} directPractice />
    );
    await screen.findByText("可练习 35 项内容");
    expect(owned ? mocks.myDetail : mocks.get).toHaveBeenCalledWith("list", {
      signal: expect.any(AbortSignal)
    });
    expect(screen.getByRole("heading", { name: "原词表" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "返回词表" })).toHaveAttribute(
      "href",
      `${owned ? "/account" : ""}/wordlists/list`
    );
    expect(screen.queryByLabelText("任务名称")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("每日题量")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /选择词表/ })
    ).not.toBeInTheDocument();
    if (questionType === "choice_zh_to_en") {
      const choice = screen.getByRole("checkbox", {
        name: "单选 看中文，选英文"
      });
      await waitFor(() => expect(choice).toBeEnabled());
      fireEvent.click(choice);
      fireEvent.click(
        screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
      );
    }
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
    );
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.create.mock.calls[0]![0]).toMatchObject({
      wordlist_ids: ["list"],
      task_type: "longterm",
      daily_question_count: null,
      schedule: null,
      name: "原词表练习",
      preview_fingerprint: "fingerprint"
    });
    expect(mocks.create.mock.calls[0]![0]).toHaveProperty(
      "practice_mode",
      "mastery_v1"
    );
    if (questionType === "choice_zh_to_en") {
      expect(mocks.create.mock.calls[0]![0]).toMatchObject({
        question_type: questionType,
        choice_policy: "strict_tiered_v1"
      });
    } else {
      expect(mocks.create.mock.calls[0]![0]).not.toHaveProperty(
        "question_type"
      );
    }
    expect(mocks.start).toHaveBeenCalledWith(
      "created",
      {
        expected_revision: 1,
        after_run_id: null,
        idempotency_key: expect.any(String)
      },
      {
        signal: expect.any(AbortSignal),
        includeInitialQuestions: true,
        preferFirstWindow: true
      }
    );
    expect(mocks.list).not.toHaveBeenCalled();
  }
);
it("does not request another direct-practice preview on window focus", async () => {
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  try {
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(mocks.preview).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled();
  } finally {
    focusManager.setFocused(undefined);
  }
});

it("keeps the direct-practice preview usable when reopening while it refreshes", async () => {
  const client = new QueryClient();
  const practice = (
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  const view = render(
    <QueryClientProvider client={client}>{practice}</QueryClientProvider>
  );
  await screen.findByText("可练习 35 项内容");
  view.rerender(<QueryClientProvider client={client} />);

  let finish!: (value: typeof preview) => void;
  mocks.preview.mockImplementationOnce(
    () => new Promise((resolve) => (finish = resolve))
  );
  view.rerender(
    <QueryClientProvider client={client}>{practice}</QueryClientProvider>
  );
  await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(2));
  expect(screen.getByText("可练习 35 项内容")).toBeVisible();
  expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled();

  await act(async () => finish({ ...preview, eligible_count: 30 }));
  await screen.findByText("可练习 30 项内容");
});

it.each(["online", "offline"])(
  "waits for a fresh preview when switching back to a cached practice type (%s)",
  async (network) => {
    mocks.preview.mockImplementation(async (input) =>
      input.question_type === "choice_zh_to_en"
        ? { ...preview, eligible_count: 24, preview_fingerprint: "old-choice" }
        : preview
    );
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <LearningTaskCreator wordlistId="list" owned directPractice />
      </QueryClientProvider>
    );
    await screen.findByText("可练习 35 项内容");
    const choice = screen.getByRole("checkbox", { name: /^单选/ });
    const spelling = screen.getByRole("checkbox", { name: /^拼写/ });
    fireEvent.click(choice);
    fireEvent.click(spelling);
    await screen.findByText("24 个释义可练");
    fireEvent.click(spelling);
    fireEvent.click(choice);
    await screen.findByText("可练习 35 项内容");

    let finish!: (value: typeof preview) => void;
    mocks.preview.mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve))
    );
    const start = screen.getByRole("button", { name: "开始练习" });
    try {
      if (network === "offline") onlineManager.setOnline(false);
      fireEvent.click(choice);
      fireEvent.click(spelling);
      if (network === "offline") {
        await waitFor(() =>
          expect(
            client.getQueryCache().find({
              queryKey: ["learning-plans", "learner", "v1", "preview"],
              exact: false,
              type: "active"
            })?.state.fetchStatus
          ).toBe("paused")
        );
        expect(start).toBeDisabled();
        await act(async () => onlineManager.setOnline(true));
      }
      await waitFor(() => expect(finish).toBeDefined());
      expect(start).toBeDisabled();
      fireEvent.submit(start.closest("form")!);
      expect(mocks.create).not.toHaveBeenCalled();

      await act(async () =>
        finish({
          ...preview,
          eligible_count: 23,
          preview_fingerprint: "new-choice"
        })
      );
      await screen.findByText("23 个释义可练");
      fireEvent.click(start);
      await waitFor(() => expect(mocks.start).toHaveBeenCalledOnce());
      expect(mocks.create.mock.lastCall![0]).toMatchObject({
        preview_fingerprint: "new-choice"
      });
    } finally {
      onlineManager.setOnline(true);
    }
  }
);

it("rechecks an expired empty direct-practice preview on window focus", async () => {
  mocks.preview
    .mockResolvedValueOnce({ ...preview, eligible_count: 0, can_create: false })
    .mockResolvedValue(preview);
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 0 项内容");
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  try {
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await screen.findByText("可练习 35 项内容");
    expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled();
  } finally {
    focusManager.setFocused(undefined);
  }
});

it("retries an uncertain direct-practice creation with the same request", async () => {
  mocks.create.mockRejectedValueOnce(new Error("network interrupted"));
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await screen.findByRole("alert");
  expect(mocks.start).not.toHaveBeenCalled();
  expect(screen.getByRole("checkbox", { name: /拼写/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "重试开始练习" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
  );
  expect(mocks.create).toHaveBeenCalledTimes(2);
  expect(mocks.create.mock.calls[1]![0]).toEqual(
    mocks.create.mock.calls[0]![0]
  );
});
it.each([new Error("network interrupted"), new HttpError(409, "词表已变化")])(
  "retries a saved direct practice without recreating it after %s",
  async (error) => {
    mocks.start.mockRejectedValueOnce(error);
    renderWithProviders(
      <LearningTaskCreator wordlistId="list" owned directPractice />
    );
    await screen.findByText("可练习 35 项内容");
    fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
    await screen.findByRole("alert");
    expect(
      screen.getByRole("link", { name: "查看已保存的练习" })
    ).toHaveAttribute("href", "/student/tasks/created");
    expect(screen.getByRole("checkbox", { name: /单选/ })).toBeDisabled();
    expect(mocks.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "重试开始练习" }));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
    );
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.start).toHaveBeenCalledTimes(2);
    if (error instanceof HttpError) {
      expect(mocks.start.mock.calls[1]![1].expected_revision).toBe(2);
      expect(mocks.start.mock.calls[1]![1].idempotency_key).not.toBe(
        mocks.start.mock.calls[0]![1].idempotency_key
      );
    } else {
      expect(mocks.start.mock.calls[1]![1]).toEqual(
        mocks.start.mock.calls[0]![1]
      );
    }
  }
);
it("does not start or navigate after the account changes during direct-practice creation", async () => {
  let finish!: (value: unknown) => void;
  mocks.create.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  mocks.user = { id: "other", roles: ["student"] };
  await act(async () => finish({ task: { id: "created", revision: 1 } }));
  expect(mocks.start).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
});
it("keeps both practice types selected and uses the existing mixed mastery algorithm", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
    practice_features: ["mixed_types_v1", "resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  mocks.preview.mockImplementation(async (input) =>
    input.choice_policy === "strict_tiered_v1"
      ? {
          ...preview,
          eligible_count: 0,
          can_create: false,
          reasons: ["没有可用单选题"]
        }
      : preview
  );
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  const spelling = screen.getByRole("checkbox", {
    name: "拼写 看中文，写英文"
  });
  const choice = screen.getByRole("checkbox", {
    name: "单选 看中文，选英文"
  });
  await waitFor(() => expect(choice).toBeEnabled());
  fireEvent.click(choice);
  expect(spelling).toBeChecked();
  expect(choice).toBeChecked();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled()
  );
  expect(mocks.preview.mock.lastCall![0]).toMatchObject({
    wordlist_ids: ["list"],
    question_type: "choice_zh_to_en",
    practice_mode: "mastery_v1"
  });
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
    "choice_policy",
    "mixed_tiered_v1"
  );
  fireEvent.click(spelling);
  await screen.findByText("没有可用单选题");
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
    "choice_policy",
    "strict_tiered_v1"
  );
  fireEvent.click(spelling);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled()
  );
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
  );
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.create.mock.lastCall![0]).toMatchObject({
    wordlist_ids: ["list"],
    question_type: "choice_zh_to_en",
    practice_mode: "mastery_v1"
  });
  expect(mocks.create.mock.lastCall![0]).toHaveProperty(
    "choice_policy",
    "mixed_tiered_v1"
  );
});
it("uses English-to-Chinese choices for a new practice when advertised", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en", "choice_en_to_zh"],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
    practice_features: ["mixed_types_v1", "resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.click(screen.getByRole("checkbox", { name: /^单选/ }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall![0]).toMatchObject({
      question_type: "choice_en_to_zh",
      choice_policy: "mixed_tiered_v1"
    })
  );
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await waitFor(() =>
    expect(mocks.create.mock.lastCall![0]).toMatchObject({
      question_type: "choice_en_to_zh"
    })
  );
});

it("keeps a saved multi-select selection visible and blocks unsupported requests on older services", async () => {
  sessionStorage.setItem(
    "wordlist-practice-types:learner:list",
    JSON.stringify(["multi_select_en_to_zh", "spelling_zh_to_en"])
  );
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  const selected = await screen.findByRole("checkbox", { name: /^多选/ });
  expect(selected).toBeChecked();
  await screen.findByRole("alert");
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  fireEvent.click(selected);
  await screen.findByText("可练习 35 项内容");
  expect(mocks.preview.mock.lastCall![0]).not.toHaveProperty("question_type");
});

it("previews and creates the selected multi-select fallback policy in direct practice", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "multi_select_en_to_zh",
      "form_spelling_zh_to_en",
      "choice_en_to_zh",
      "spelling_zh_to_en"
    ],
    choice_policies: [
      "strict_tiered_v1",
      "mixed_tiered_v1",
      "multi_single_v1",
      "multi_single_spelling_v1"
    ],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText("可练习 35 项内容");
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
    "question_type",
    "form_spelling_zh_to_en"
  );
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty("reuse_active", true);
  fireEvent.click(screen.getByRole("checkbox", { name: /^多选/ }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall![0]).toMatchObject({
      question_type: "multi_select_en_to_zh",
      choice_policy: "mixed_tiered_v1"
    })
  );
  fireEvent.click(screen.getByRole("checkbox", { name: /^单选/ }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
      "choice_policy",
      "multi_single_spelling_v1"
    )
  );
  fireEvent.click(screen.getByRole("checkbox", { name: /^拼写/ }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
      "choice_policy",
      "multi_single_v1"
    )
  );
  fireEvent.click(screen.getByRole("checkbox", { name: /^单选/ }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
      "choice_policy",
      "strict_tiered_v1"
    )
  );
  fireEvent.click(screen.getByRole("button", { name: "开始练习" }));
  await waitFor(() =>
    expect(mocks.create.mock.lastCall![0]).toMatchObject({
      question_type: "multi_select_en_to_zh",
      choice_policy: "strict_tiered_v1",
      reuse_active: true
    })
  );
});

it("waits for practice capabilities before previewing so a slow response cannot bypass mastery", async () => {
  let finish!: (value: unknown) => void;
  mocks.capabilities.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByRole("heading", { name: "原词表" });
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  expect(mocks.preview).not.toHaveBeenCalled();
  await act(async () =>
    finish({
      question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
      choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
      practice_features: ["mixed_types_v1", "resume_wordlist_v1"],
      practice_modes: ["mastery_v1"]
    })
  );
  await screen.findByText("可练习 35 项内容");
  expect(mocks.preview).toHaveBeenCalledOnce();
  expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
    "practice_mode",
    "mastery_v1"
  );
});
it.each(["direct", "daily", "longterm"] as const)(
  "requires at least one question type for %s practice",
  async (kind) => {
    renderWithProviders(
      <LearningTaskCreator
        wordlistId="list"
        owned
        directPractice={kind === "direct"}
      />
    );
    await screen.findByText("可练习 35 项内容");
    if (kind === "longterm") {
      fireEvent.click(screen.getByRole("button", { name: "长期任务" }));
    }
    const submitLabel = kind === "direct" ? "开始练习" : "创建任务";
    fireEvent.click(
      screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
    );
    expect(screen.getByText("请至少选择一种练习题型。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: submitLabel })).toBeDisabled();
    fireEvent.submit(
      screen.getByRole("button", { name: submitLabel }).closest("form")!
    );
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
    );
    if (kind === "daily") await applySchedule();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: submitLabel })).toBeEnabled()
    );
    expect(
      screen.queryByText("请至少选择一种练习题型。")
    ).not.toBeInTheDocument();
  }
);
it.each(["daily", "longterm"] as const)(
  "preserves both question types through task type changes, preview and creation for %s tasks",
  async (kind) => {
    renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
    await screen.findByText("可练习 35 项内容");
    const spelling = screen.getByRole("checkbox", {
      name: "拼写 看中文，写英文"
    });
    const choice = screen.getByRole("checkbox", {
      name: "单选 看中文，选英文"
    });
    await waitFor(() => expect(choice).toBeEnabled());
    fireEvent.click(choice);
    fireEvent.change(screen.getByLabelText("每日题量"), {
      target: { value: "15" }
    });
    fireEvent.click(screen.getByRole("button", { name: "长期任务" }));
    fireEvent.click(screen.getByRole("button", { name: "每日任务" }));
    if (kind === "longterm")
      fireEvent.click(screen.getByRole("button", { name: "长期任务" }));
    expect(spelling).toBeChecked();
    expect(choice).toBeChecked();
    if (kind === "daily") await applySchedule();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
    );
    const expected = {
      task_type: kind,
      wordlist_ids: ["list"],
      daily_question_count: kind === "daily" ? 15 : null,
      schedule: kind === "daily" ? defaultSchedule : null,
      question_type: "choice_zh_to_en"
    };
    expect(mocks.preview.mock.lastCall![0]).toMatchObject(expected);
    expect(mocks.preview.mock.lastCall![0]).toHaveProperty(
      "choice_policy",
      "mixed_tiered_v1"
    );
    fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
    expect(mocks.create.mock.lastCall![0]).toMatchObject(expected);
    expect(mocks.create.mock.lastCall![0]).toHaveProperty(
      "choice_policy",
      "mixed_tiered_v1"
    );
    expect(mocks.push).toHaveBeenCalledWith("/student/tasks/created");
    expect(mocks.start).not.toHaveBeenCalled();
  }
);
it.each([false, true])(
  "preselects the current wordlist with owned=%s and creates without opening the picker",
  async (owned) => {
    renderWithProviders(
      <LearningTaskCreator wordlistId="list" owned={owned} />
    );
    await screen.findByText("可练习 35 项内容");
    expect(owned ? mocks.myDetail : mocks.get).toHaveBeenCalledWith("list", {
      signal: expect.any(AbortSignal)
    });
    expect(owned ? mocks.get : mocks.myDetail).not.toHaveBeenCalled();
    expect(screen.getByLabelText("任务名称")).toHaveValue("原词表练习");
    expect(
      screen.getByRole("button", { name: "更换词表（1/5）" })
    ).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({ wordlist_ids: ["list"] }),
      { signal: expect.any(AbortSignal), includeReadiness: true }
    );
    await applySchedule();
    fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
    expect(mocks.create.mock.calls[0]![0]).toMatchObject({
      wordlist_ids: ["list"],
      name: "原词表练习"
    });
  }
);
it("does not restore a preselected source after the learner removes it", async () => {
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  await screen.findByText("可练习 35 项内容");
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "我的计划" }
  });
  fireEvent.click(screen.getByRole("button", { name: "移除 原词表" }));
  expect(screen.getByRole("button", { name: "选择词表" })).toBeInTheDocument();
  expect(screen.getByLabelText("任务名称")).toHaveValue("我的计划");
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  expect(mocks.create).not.toHaveBeenCalled();
});
it("preserves the draft through a failed source refresh and retry, blocking creation until recovery", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <LearningTaskCreator wordlistId="list" owned />
    </QueryClientProvider>
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "用户已编辑的任务名" }
  });
  fireEvent.change(screen.getByLabelText("每日题量"), {
    target: { value: "15" }
  });
  fireEvent.click(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  );
  await waitForDates();
  selectDates("2026-11-02", "2026-11-10");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  mocks.myDetail.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await client.refetchQueries({ queryKey: ["learning-plan-source"] });
  });
  await screen.findByRole("alert");
  expect(screen.getByLabelText("任务名称")).toHaveValue("用户已编辑的任务名");
  expect(screen.getByLabelText("每日题量")).toHaveValue(15);
  expect(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  ).toBeChecked();
  expect(
    screen.getByRole("button", { name: /2026\/11\/02 — 2026\/11\/10 更改/ })
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "更换词表（1/5）" })
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  fireEvent.submit(screen.getByLabelText("任务名称").closest("form")!);
  expect(mocks.create).not.toHaveBeenCalled();

  let finish!: (value: unknown) => void;
  mocks.myDetail.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await waitFor(() => expect(mocks.myDetail).toHaveBeenCalledTimes(3));
  expect(screen.getByLabelText("任务名称")).toHaveValue("用户已编辑的任务名");
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  await act(async () =>
    finish({ ...wordlist, name: "刷新后的词表名", state: "draft" })
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  expect(screen.getByLabelText("任务名称")).toHaveValue("用户已编辑的任务名");
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  expect(mocks.create.mock.calls[0]![0]).toMatchObject({
    name: "用户已编辑的任务名",
    wordlist_ids: ["list"],
    daily_question_count: 15,
    question_type: "choice_zh_to_en",
    schedule: { start_date: "2026-11-02", end_date: "2026-11-10" }
  });
});
it("blocks an inaccessible preselected wordlist and allows retry without creating a task", async () => {
  mocks.myDetail.mockRejectedValueOnce(new HttpError(404, "不存在"));
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "词表不存在、不可访问或暂时无法加载。"
  );
  expect(screen.getByRole("link", { name: "重新选择词表" })).toHaveAttribute(
    "href",
    "/student/tasks/new"
  );
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByText("可练习 35 项内容");
  expect(screen.getByLabelText("任务名称")).toHaveValue("原词表练习");
});
it("allows replacing an unavailable source without discarding the draft", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <LearningTaskCreator wordlistId="list" owned />
    </QueryClientProvider>
  );
  await screen.findByText("可练习 35 项内容");
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "更换来源的计划" }
  });
  mocks.myDetail.mockRejectedValueOnce(new HttpError(404, "不可访问"));
  await act(async () => {
    await client.refetchQueries({ queryKey: ["learning-plan-source"] });
  });
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "移除 原词表" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByLabelText("任务名称")).toHaveValue("更换来源的计划");
  mocks.list.mockResolvedValue({
    version: "v1",
    ancestors: [],
    items: [
      {
        id: "replacement-node",
        wordlist_id: "replacement",
        name: "替代词表",
        wordlist: { ...wordlist, id: "replacement", name: "替代词表" }
      }
    ],
    pagination: { total_pages: 1 }
  });
  await choose();
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  expect(mocks.create.mock.calls[0]![0]).toMatchObject({
    name: "更换来源的计划",
    wordlist_ids: ["replacement"]
  });
});
it("retains an uncertain creation request through a source refresh failure", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  mocks.create.mockRejectedValueOnce(new Error("offline"));
  render(
    <QueryClientProvider client={client}>
      <LearningTaskCreator wordlistId="list" owned />
    </QueryClientProvider>
  );
  await screen.findByText("可练习 35 项内容");
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await screen.findByRole("button", { name: "重试原创建请求" });
  const original = mocks.create.mock.calls[0]![0];
  mocks.myDetail.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await client.refetchQueries({ queryKey: ["learning-plan-source"] });
  });
  await screen.findByText(/暂时无法确认词表是否可用/);
  expect(screen.getByLabelText("任务名称")).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "重试原创建请求" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
  expect(mocks.create.mock.calls[1]![0]).toEqual(original);
});
it("rechecks the current account before reusing a private source", async () => {
  const view = renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned />
  );
  await screen.findByText("可练习 35 项内容");
  mocks.myDetail.mockRejectedValue(new HttpError(404, "不可访问"));
  mocks.user = { id: "another-learner", roles: ["student"] };
  view.rerender(<LearningTaskCreator wordlistId="list" owned />);
  await screen.findByRole("alert");
  expect(mocks.myDetail).toHaveBeenCalledTimes(2);
  expect(screen.queryByLabelText("任务名称")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "移除 原词表" })
  ).not.toBeInTheDocument();
  expect(mocks.create).not.toHaveBeenCalled();
  mocks.myDetail.mockResolvedValue({ ...wordlist, state: "draft" });
});
it.each(["201", "0", "1.5", ""])(
  "daily quota %s links its error to the input and clears it after correction",
  (value) => {
    renderWithProviders(<LearningPlanCreator userId="learner" />);
    const count = screen.getByLabelText("每日题量");
    fireEvent.change(count, { target: { value } });
    expect(count).toHaveAttribute("aria-invalid", "true");
    expect(count).toHaveAccessibleDescription("每日题量须为 1–200 的整数。");
    fireEvent.submit(count.closest("form")!);
    fireEvent.change(count, { target: { value: "200" } });
    expect(count).toHaveAttribute("aria-invalid", "false");
    expect(count).toHaveAccessibleDescription(
      "每天 1–200 题；本轮不足一天时只做剩余题量。"
    );
    expect(
      screen.queryByText("每日题量须为 1–200 的整数。")
    ).not.toBeInTheDocument();
  }
);
it("submitted name and source errors clear as corrected and focus the next invalid field", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  const name = screen.getByLabelText("任务名称");
  const sources = screen.getByRole("button", { name: /选择词表/ });
  expect(name).toHaveAttribute("aria-invalid", "false");
  expect(sources).toHaveAttribute("aria-invalid", "false");
  fireEvent.submit(name.closest("form")!);
  expect(name).toHaveAccessibleDescription("请输入 1–50 字的任务名称。");
  expect(sources).toHaveAccessibleDescription("请选择 1–5 份词表。");
  await waitFor(() => expect(sources).toHaveFocus());
  fireEvent.change(name, { target: { value: "  每日拼写  " } });
  expect(name).toHaveAttribute("aria-invalid", "false");
  expect(
    screen.queryByText("请输入 1–50 字的任务名称。")
  ).not.toBeInTheDocument();
  fireEvent.submit(name.closest("form")!);
  await waitFor(() => expect(sources).toHaveFocus());
  await choose();
  expect(sources).toHaveAttribute("aria-invalid", "false");
  expect(sources).not.toHaveAttribute("aria-describedby");
  expect(screen.queryByText("请选择 1–5 份词表。")).not.toBeInTheDocument();
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/tasks/created")
  );
  expect(mocks.create.mock.calls[0]![0]).toMatchObject({ name: "每日拼写" });
});
it("keeps date drafts local until a complete range is applied and preserves the old range on cancel", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  mocks.preview.mockClear();
  let dialog = openDates();
  expect(
    within(dialog).getByRole("button", { name: "应用日期" })
  ).toBeDisabled();
  expect(dialog.querySelector('[aria-invalid="true"]')).toBeNull();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "2026年11月2日" })
  );
  expect(
    within(dialog).getByRole("button", { name: "应用日期" })
  ).toBeDisabled();
  fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));
  expect(mocks.preview).not.toHaveBeenCalled();
  selectDates("2026-11-02", "2026-11-05");
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        schedule: { start_date: "2026-11-02", end_date: "2026-11-05" }
      }),
      expect.anything()
    )
  );
  dialog = openDates();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "2026年11月10日" })
  );
  fireEvent.keyDown(dialog, { key: "Escape" });
  fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
  expect(
    screen.getByRole("button", { name: /2026\/11\/02 — 2026\/11\/05 更改/ })
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
  );
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  expect(mocks.create.mock.calls[0]![0]).toMatchObject({
    daily_question_count: 10,
    schedule: { start_date: "2026-11-02", end_date: "2026-11-05" }
  });
});
it.each(["clear dates", "longterm"])(
  "%s omits the schedule without discarding other settings",
  async (action) => {
    renderWithProviders(<LearningPlanCreator userId="learner" />);
    await choose();
    selectDates("2026-11-02", "2026-11-05");
    if (action === "clear dates")
      fireEvent.click(screen.getByRole("button", { name: "清除日期" }));
    else {
      fireEvent.change(screen.getByLabelText("每日题量"), {
        target: { value: "201" }
      });
      fireEvent.click(screen.getByRole("button", { name: "长期任务" }));
    }
    await waitFor(() =>
      expect(mocks.preview).toHaveBeenLastCalledWith(
        expect.objectContaining({
          schedule: null,
          task_type: action === "longterm" ? "longterm" : "daily"
        }),
        expect.anything()
      )
    );
    if (action === "clear dates") {
      expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
      fireEvent.submit(screen.getByLabelText("每日题量").closest("form")!);
      expect(mocks.create).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "创建任务" })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
    expect(mocks.create.mock.calls[0]![0]).toMatchObject({
      schedule: null,
      daily_question_count: null
    });
  }
);
it("unknown creation freezes the original intent and retains its key on retry", async () => {
  mocks.create.mockRejectedValue(new Error("offline"));
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "每日拼写" }
  });
  await choose();
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await screen.findByRole("button", { name: "重试原创建请求" });
  expect(screen.getByLabelText("任务名称")).toBeDisabled();
  const first = mocks.create.mock.calls[0]![0];
  fireEvent.click(screen.getByRole("button", { name: "重试原创建请求" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
  expect(mocks.create.mock.calls[1]![0]).toEqual(first);
});
it("switching to longterm omits daily quota and scheduled draft dates", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  selectDates("2026-11-03", "2026-11-20");
  fireEvent.click(screen.getByRole("button", { name: "长期任务" }));
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      {
        task_type: "longterm",
        wordlist_ids: ["list"],
        daily_question_count: null,
        schedule: null
      },
      expect.anything()
    )
  );
  expect(screen.queryByLabelText("每日题量")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "每日任务" }));
  expect(screen.getByLabelText("每日题量")).toHaveValue(10);
  expect(
    screen.getByRole("button", { name: /2026\/11\/03 — 2026\/11\/20 更改/ })
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        task_type: "daily",
        daily_question_count: 10,
        schedule: { start_date: "2026-11-03", end_date: "2026-11-20" }
      }),
      expect.anything()
    )
  );
});
it("late preview cannot replace the latest quota calculation and missing name focuses its field", async () => {
  let finish!: (v: unknown) => void;
  mocks.preview.mockImplementationOnce(
    () =>
      new Promise((r) => {
        finish = r;
      })
  );
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  fireEvent.click(screen.getByRole("button", { name: /选择词表/ }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(await within(dialog).findByRole("checkbox"));
  fireEvent.click(within(dialog).getByRole("button", { name: "确认选择" }));
  await waitFor(() => expect(mocks.preview).toHaveBeenCalledOnce());
  mocks.preview.mockResolvedValue({ ...preview, eligible_count: 22 });
  fireEvent.change(screen.getByLabelText("每日题量"), {
    target: { value: "11" }
  });
  await screen.findByText("可练习 22 项内容");
  finish(preview);
  await waitFor(() =>
    expect(screen.queryByText("可练习 35 项内容")).not.toBeInTheDocument()
  );
  fireEvent.click(screen.getByRole("button", { name: "编辑" }));
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "" }
  });
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await screen.findByText("请输入 1–50 字的任务名称。");
  await waitFor(() => expect(screen.getByLabelText("任务名称")).toHaveFocus());
  expect(mocks.create).not.toHaveBeenCalled();
});

it("choice creation previews the selected type and preserves it through the create request", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  const choice = await screen.findByRole("checkbox", {
    name: "单选 看中文，选英文"
  });
  await waitFor(() => expect(choice).toBeEnabled());
  fireEvent.click(choice);
  fireEvent.click(
    screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
  );
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "中文单选" }
  });
  await choose();
  expect(mocks.preview.mock.calls.at(-1)![0]).toMatchObject({
    question_type: "choice_zh_to_en"
  });
  await applySchedule();
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  expect(mocks.create.mock.calls[0]![0]).toMatchObject({
    question_type: "choice_zh_to_en",
    choice_policy: "strict_tiered_v1"
  });
});

const partialChoicePreview = {
  ...preview,
  eligible_count: 1,
  choice: {
    total_count: 2,
    unavailable_count: 1,
    unavailable_truncated: false,
    unavailable_items: [
      {
        unit_key: "custom-item",
        source_wordlist_id: "list",
        entry_id: null,
        item_id: "custom-item",
        spelling: "myword",
        definition: "自定义释义",
        reason: "custom_source_unsupported"
      }
    ]
  }
};
it.each([24, 0])(
  "starts only available single-choice meanings directly from the wordlist dialog (%i eligible)",
  async (eligibleCount) => {
    sessionStorage.setItem(
      "wordlist-practice-types:learner:list",
      JSON.stringify(["choice_zh_to_en"])
    );
    mocks.capabilities.mockResolvedValue({
      question_types: [
        "choice_en_to_zh",
        "choice_zh_to_en",
        "spelling_zh_to_en"
      ],
      choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
      practice_features: ["mixed_types_v1", "resume_wordlist_v1"],
      practice_modes: ["mastery_v1"]
    });
    mocks.preview.mockResolvedValue({
      ...partialChoicePreview,
      eligible_count: eligibleCount,
      can_create: eligibleCount > 0,
      choice: { ...partialChoicePreview.choice, total_count: eligibleCount + 1 }
    });
    renderWithProviders(
      <LearningPlanCreator
        userId="learner"
        directPractice
        dialog={{
          list: {
            ...wordlist,
            owner_user_id: null,
            state: "published",
            revision: 1,
            created_at: "",
            updated_at: ""
          },
          onClose: vi.fn()
        }}
      />
    );
    const panel = within(
      await screen.findByRole("dialog", { name: "选择题型" })
    );
    const enter = panel.getByRole("button", { name: "进入练习" });
    if (!eligibleCount) {
      await panel.findByText(/没有能出单选题的释义/);
      expect(enter).toBeDisabled();
      fireEvent.submit(enter.closest("form")!);
      expect(mocks.create).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(enter).toBeEnabled());
    expect(panel.queryByRole("checkbox", { name: /仅使用这/ })).toBeNull();
    expect(panel.getByText(/24 个释义可练，首批最多 20 题/)).toBeVisible();
    expect(panel.getByText(/会跳过，不会改成拼写题/)).toBeVisible();
    fireEvent.click(panel.getByText("查看跳过的释义"));
    expect(panel.getByText(/myword · 自定义释义/)).toBeVisible();
    fireEvent.click(enter);
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
    );
    expect(mocks.create.mock.lastCall![0]).toMatchObject({
      question_type: "choice_en_to_zh",
      choice_policy: "strict_tiered_v1",
      accept_partial_choice: true,
      preview_fingerprint: "fingerprint"
    });
  }
);
it("requires explicit confirmation of the unavailable scope before creating a strict choice task", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  mocks.preview.mockResolvedValue(partialChoicePreview);
  fireEvent.click(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  );
  fireEvent.click(
    screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
  );
  await screen.findByText("可练习 1 项内容");
  await applySchedule();
  fireEvent.change(screen.getByLabelText("任务名称"), {
    target: { value: "单选范围确认" }
  });
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  fireEvent.submit(screen.getByLabelText("任务名称").closest("form")!);
  expect(mocks.create).not.toHaveBeenCalled();
  await screen.findByText("请先核对暂不可用内容，并确认仅使用可用内容创建。");
  fireEvent.click(
    screen.getByRole("checkbox", { name: /仅使用这 1 项可出单选的内容/ })
  );
  fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  expect(mocks.create.mock.calls[0]![0]).toMatchObject({
    choice_policy: "strict_tiered_v1",
    accept_partial_choice: true,
    preview_fingerprint: "fingerprint"
  });
});
it("invalidates scope confirmation when the server preview changes", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  mocks.preview.mockResolvedValue(partialChoicePreview);
  fireEvent.click(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  );
  fireEvent.click(
    screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
  );
  const checkbox = await screen.findByRole("checkbox", {
    name: /仅使用这 1 项可出单选的内容/
  });
  fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();
  mocks.preview.mockResolvedValue({
    ...partialChoicePreview,
    preview_fingerprint: "new-scope"
  });
  fireEvent.change(screen.getByLabelText("每日题量"), {
    target: { value: "11" }
  });
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({ daily_question_count: 11 }),
      expect.anything()
    )
  );
  await waitFor(() =>
    expect(
      screen.getByRole("checkbox", { name: /仅使用这 1 项可出单选的内容/ })
    ).not.toBeChecked()
  );
});
it("requires strict choice support even when an older server advertises mixed choice tasks", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"]
  });
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await screen.findByText("当前单选题功能尚未就绪，可先创建拼写任务。");
  expect(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  ).toBeDisabled();
});

it("an old server disables choice without adding a new field to spelling requests", async () => {
  const { HttpError } = await import("@tsz/api-client");
  mocks.capabilities.mockRejectedValue(new HttpError(404, "not found"));
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await screen.findByText("当前单选题功能尚未就绪，可先创建拼写任务。");
  expect(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  ).toBeDisabled();
  await choose();
  expect(mocks.preview.mock.calls.at(-1)![0]).not.toHaveProperty(
    "question_type"
  );
});

it("a choice preview without approved questions explains the exclusion and cannot create", async () => {
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await choose();
  mocks.preview.mockResolvedValue({
    ...preview,
    eligible_count: 0,
    can_create: false,
    reasons: ["所选词表暂无足够的无释义重叠选项，暂不可出单选题。"]
  });
  fireEvent.click(
    screen.getByRole("checkbox", { name: "单选 看中文，选英文" })
  );
  fireEvent.click(
    screen.getByRole("checkbox", { name: "拼写 看中文，写英文" })
  );
  await screen.findByText("所选词表暂无足够的无释义重叠选项，暂不可出单选题。");
  expect(screen.getByRole("button", { name: "创建任务" })).toBeDisabled();
  expect(mocks.create).not.toHaveBeenCalled();
});

it("opts into mastery only when supported and caps the initial queue at twenty", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
    practice_features: ["mixed_types_v1", "resume_wordlist_v1"],
    practice_modes: ["mastery_v1"]
  });
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  await screen.findByText("错题重练另计");
  const count = screen.getByLabelText("每日题量");
  fireEvent.change(count, { target: { value: "21" } });
  expect(count).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(count, { target: { value: "20" } });
  expect(screen.getByRole("button", { name: "增加每日题量" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "减少每日题量" }));
  expect(count).toHaveValue(19);
  fireEvent.change(count, { target: { value: "1" } });
  expect(screen.getByRole("button", { name: "减少每日题量" })).toBeDisabled();
  fireEvent.change(count, { target: { value: "20" } });
  await choose();
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        practice_mode: "mastery_v1",
        daily_question_count: 20
      }),
      expect.anything()
    )
  );
});

it("localized suggested names stay within 50 code points and become a stable draft", async () => {
  mocks.myDetail.mockResolvedValue({
    ...wordlist,
    state: "draft",
    name: "🙂".repeat(48)
  });
  const tree = (locale: "en-GB" | "zh-Hant") => (
    <InterfaceI18nProvider locale={locale}>
      <LearningPlanCreator
        userId={mocks.user.id}
        wordlistId="list"
        owned
        directPractice
      />
    </InterfaceI18nProvider>
  );
  const view = renderWithProviders(tree("en-GB"));
  await screen.findByText("Available for practice: 35");
  const reads = mocks.preview.mock.calls.length;
  view.rerender(tree("zh-Hant"));
  expect(mocks.preview).toHaveBeenCalledTimes(reads);
  expect(mocks.create).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "開始練習" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
  const draft = mocks.create.mock.calls[0]![0].name;
  expect([...draft]).toHaveLength(50);
  expect(draft).toBe("🙂".repeat(41) + " practice");
});

it("restores legacy handwriting as spelling and creates a mixed practice without a third question type", async () => {
  sessionStorage.setItem(
    `wordlist-practice-types:${mocks.user.id}:list`,
    JSON.stringify(["handwriting_zh_to_en"])
  );
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "spelling_zh_to_en",
      "choice_zh_to_en",
      "choice_en_to_zh",
      "handwriting_zh_to_en"
    ],
    choice_policies: ["strict_tiered_v1", "mixed_tiered_v1"],
    practice_features: [
      "mixed_types_v1",
      "resume_wordlist_v1",
      "spelling_handwriting_v1"
    ],
    practice_modes: ["mastery_v1"]
  });
  renderWithProviders(<LearningTaskCreator wordlistId="list" directPractice />);
  const spelling = await screen.findByRole("checkbox", { name: /^拼写 / });
  expect(spelling).toBeChecked();
  expect(
    screen.queryByRole("checkbox", { name: /手写拼写/ })
  ).not.toBeInTheDocument();
  const choice = await screen.findByRole("checkbox", { name: /^单选 看英文/ });
  fireEvent.click(choice);
  expect(spelling).toBeChecked();
  await waitFor(() =>
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        question_type: "choice_en_to_zh",
        choice_policy: "mixed_tiered_v1"
      }),
      expect.anything()
    )
  );
  const start = screen.getByRole("button", { name: "开始练习" });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        question_type: "choice_en_to_zh",
        choice_policy: "mixed_tiered_v1",
        reuse_active: true
      }),
      expect.anything()
    )
  );
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/run")
  );
});

it("平板选词表时弹窗跟随键盘与旋转，收起后保留待确认的勾选", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 950,
    offsetTop: 0,
    scale: 1
  });
  vi.stubGlobal("innerWidth", 1366);
  vi.stubGlobal("innerHeight", 950);
  vi.stubGlobal("visualViewport", viewport);
  const view = renderWithProviders(<LearningPlanCreator userId="learner" />);
  try {
    fireEvent.click(screen.getByRole("button", { name: /选择词表/ }));
    const dialog = await screen.findByRole("dialog");
    const modal = within(dialog);
    const input = modal.getByLabelText("搜索词表或文件夹");
    input.focus();
    viewport.height = 380;
    viewport.offsetTop = 60;
    viewport.dispatchEvent(new Event("resize"));
    await waitFor(() => expect(dialog.style.top).toBe("250px"));
    expect(parseFloat(dialog.style.maxHeight)).toBeLessThan(380);
    fireEvent.click(await modal.findByRole("checkbox"));
    viewport.offsetTop = 100;
    viewport.dispatchEvent(new Event("scroll"));
    await waitFor(() => expect(dialog.style.top).toBe("290px"));
    vi.stubGlobal("innerWidth", 1024);
    vi.stubGlobal("innerHeight", 1300);
    viewport.height = 770;
    viewport.offsetTop = 0;
    window.dispatchEvent(new Event("resize"));
    await waitFor(() => expect(dialog.style.top).toBe("385px"));
    viewport.height = 1300;
    viewport.dispatchEvent(new Event("resize"));
    await waitFor(() => expect(dialog.style.top).toBe(""));
    expect(modal.getByRole("checkbox")).toBeChecked();
    fireEvent.click(modal.getByRole("button", { name: "确认选择" }));
    await screen.findByText("可练习 35 项内容");
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
});

it("词表内选题沿用直练预览，取消后保留原页面且不创建练习", async () => {
  const onClose = vi.fn();
  renderWithProviders(
    <LearningPlanCreator
      userId="learner"
      directPractice
      dialog={{
        list: {
          ...wordlist,
          owner_user_id: null,
          state: "published",
          revision: 1,
          created_at: "",
          updated_at: ""
        },
        onClose
      }}
    />
  );
  const panel = within(await screen.findByRole("dialog", { name: "选择题型" }));
  expect(await panel.findByText("可练习 35 项内容")).toBeVisible();
  const spelling = panel.getByRole("checkbox", { name: /拼写/ });
  expect(spelling).toBeChecked();
  const scrollBody = spelling.closest("[data-dialog-scroll]");
  const start = panel.getByRole("button", { name: "进入练习" });
  expect(scrollBody).not.toBeNull();
  expect(scrollBody).not.toContainElement(start);
  expect(start.closest("form")).toBe(spelling.closest("form"));
  fireEvent.click(panel.getByRole("button", { name: "取消" }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
});

it("个人任务文件夹立即展开，超额不丢选择且一次确认回填", async () => {
  const folder = {
    id: "f",
    name: "单元",
    path: [],
    wordlist_id: null,
    descendant_wordlist_ids: ["list"]
  };
  mocks.list.mockResolvedValue({
    version: "v",
    ancestors: [],
    pagination: { total_pages: 1 },
    items: [
      folder,
      {
        ...folder,
        id: "big",
        name: "大目录",
        descendant_wordlist_ids: ["a", "b", "c", "d", "e"]
      }
    ]
  });
  mocks.selection.mockResolvedValueOnce({
    version: "v",
    wordlists: [wordlist]
  });
  renderWithProviders(<LearningPlanCreator userId="learner" />);
  fireEvent.click(screen.getByRole("button", { name: /选择词表/ }));
  const d = within(await screen.findByRole("dialog"));
  fireEvent.click(await d.findByLabelText("选择文件夹 单元"));
  await d.findByText("已选 1 份词表");
  fireEvent.click(d.getByLabelText("选择文件夹 大目录"));
  expect(await d.findByRole("alert")).toHaveTextContent(/5/);
  expect(d.getByLabelText("选择文件夹 单元")).toBeChecked();
  fireEvent.click(d.getByRole("button", { name: "确认选择" }));
  await screen.findByText("可练习 35 项内容");
  expect(mocks.preview.mock.calls[0]![0].wordlist_ids).toEqual(["list"]);
});

it("词表直练协商按词完成，跨天恢复原批次", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "form_spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1"]
  });
  mocks.create.mockResolvedValue({
    task: { id: "direct", revision: 1 },
    current_run: { id: "saved", state: "active" }
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  const start = await screen.findByRole("button", { name: "开始练习" });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  await waitFor(() =>
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        practice_mode: "adaptive_v1",
        reuse_active: true
      }),
      expect.anything()
    )
  );
  expect(mocks.start).not.toHaveBeenCalled();
});

it("再次打开词表显示跨天剩余词数，薄弱词重练携带来源", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "form_spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1"]
  });
  mocks.preview.mockResolvedValue({
    ...preview,
    adaptive: { total: 20, remaining: 5, round: 3, round_size: 5 }
  });
  renderWithProviders(
    <LearningTaskCreator
      wordlistId="list"
      owned
      directPractice
      weakFrom="completed"
    />
  );
  expect(
    await screen.findByText("已完成 15 / 20 个词，剩余 5 个词")
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "继续练习" })).toBeEnabled();
  expect(mocks.preview.mock.lastCall![0]).toMatchObject({
    weak_from_run_id: "completed",
    practice_mode: "adaptive_v1"
  });
});

it("整表结束后仍能从词表进入上一次的薄弱词", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1"]
  });
  mocks.preview.mockResolvedValue({
    ...preview,
    previous_practice: { run_id: "previous", weak_count: 5 }
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  expect(
    await screen.findByRole("link", { name: /再练薄弱词.*5/ })
  ).toHaveAttribute(
    "href",
    "/student/practice/new?wordlist=list&source=owned&weakFrom=previous"
  );
});

it("续练回执重放时已在另一端完成，打开原练习结果", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "form_spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1"]
  });
  mocks.preview.mockResolvedValue({
    ...preview,
    adaptive: { total: 20, remaining: 5, round: 3, round_size: 5 }
  });
  mocks.create
    .mockRejectedValueOnce(new TypeError("network disconnected"))
    .mockResolvedValue({
      mode: "adaptive_v1",
      task: { id: "existing", revision: 2 },
      current_run: { id: "saved", state: "completed" },
      can_start: false
    });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  fireEvent.click(await screen.findByRole("button", { name: "继续练习" }));
  fireEvent.click(await screen.findByRole("button", { name: "重试开始练习" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/practice/saved")
  );
  expect(mocks.create.mock.calls[0]![0]).toEqual(
    mocks.create.mock.calls[1]![0]
  );
  expect(mocks.start).not.toHaveBeenCalled();
});

it("重新回到续练页时读取另一台设备提交的剩余词数", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1"]
  });
  const saved = { total: 20, remaining: 5, round: 3, round_size: 5 };
  mocks.preview
    .mockResolvedValueOnce({ ...preview, adaptive: saved })
    .mockResolvedValue({
      ...preview,
      adaptive: { ...saved, remaining: 4 }
    });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await screen.findByText(/剩余 5 个词/);
  try {
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(await screen.findByText(/剩余 4 个词/)).toBeVisible();
    expect(mocks.create).not.toHaveBeenCalled();
  } finally {
    focusManager.setFocused(undefined);
  }
});

it("一分钟内重新打开直练时，等待最新续练进度和指纹", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1"]
  });
  const client = new QueryClient({ defaultOptions: browserQueryDefaults });
  const form = (
    <QueryClientProvider client={client}>
      <LearningTaskCreator wordlistId="list" owned directPractice />
    </QueryClientProvider>
  );
  const view = render(form);
  await screen.findByText(/可练 35 个词/);
  view.rerender(<QueryClientProvider client={client} />);
  let finish!: (value: unknown) => void;
  mocks.preview.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  view.rerender(form);
  await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(2));
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  await act(async () =>
    finish({
      ...preview,
      preview_fingerprint: "resume-token",
      adaptive: { total: 35, remaining: 5, round: 3, round_size: 5 }
    })
  );
  fireEvent.click(await screen.findByRole("button", { name: "继续练习" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
  expect(mocks.create.mock.lastCall![0].preview_fingerprint).toBe(
    "resume-token"
  );
});

it("uses the skill plan only when the server advertises it and all kinds are supported", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: [
      "spelling_zh_to_en",
      "form_spelling_zh_to_en",
      "translation_zh_to_en"
    ],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1", "skill_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject({
      practice_mode: "skill_v1",
      skill_config: { entry: "wordlist", question_types: ["spelling"] }
    })
  );
  expect(mocks.preview.mock.lastCall?.[0]).not.toHaveProperty("question_type");
  fireEvent.click(await screen.findByRole("checkbox", { name: /^翻译 / }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject({
      practice_mode: "adaptive_v1",
      translation_mode: "mixed_v1"
    })
  );
  expect(mocks.preview.mock.lastCall?.[0]).not.toHaveProperty("skill_config");
});

it("新模式没有到期题时仍可回看补练，也能续做未完成的旧练习", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "form_spelling_zh_to_en"],
    practice_features: ["resume_wordlist_v1"],
    practice_modes: ["mastery_v1", "adaptive_v1", "skill_v1"]
  });
  mocks.preview.mockResolvedValue({
    ...preview,
    eligible_count: 0,
    can_create: false,
    previous_practice: { run_id: "recent", weak_count: 1 },
    skill_preview: {
      main_count: 0,
      goal_count: 1,
      groups: [],
      exclusions: [],
      legacy_resume_run_id: "prior"
    }
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  expect(
    await screen.findByRole("link", { name: /继续上次练习/ })
  ).toHaveAttribute("href", "/student/practice/prior");
  expect(screen.getByRole("link", { name: /再练薄弱词/ })).toHaveAttribute(
    "href",
    "/student/practice/new?wordlist=list&source=owned&weakFrom=skill.recent"
  );
  expect(
    document.querySelector('a[href="/student/practice/recent"]')
  ).toBeVisible();
});

it.each([true, false])(
  "协商文字题后，预览与创建共用技能配置，不夹带旧模式参数（直练=%s）",
  async (directPractice) => {
    mocks.capabilities.mockResolvedValue({
      question_types: [
        "choice_en_to_zh",
        "multi_select_en_to_zh",
        "spelling_zh_to_en",
        "translation_zh_to_en"
      ],
      practice_features: ["resume_wordlist_v1", "skill_text_v1"],
      practice_modes: ["mastery_v1", "skill_v1"]
    });
    mocks.preview.mockResolvedValue({
      ...preview,
      translation_count: 2,
      skill_preview: {
        main_count: 6,
        goal_count: 7,
        exclusions: [],
        groups: [
          { kind: "single_choice", size: 1 },
          { kind: "multi_select", size: 2 },
          { kind: "spelling", size: 1 },
          { kind: "translation", size: 2 }
        ]
      }
    });
    renderWithProviders(
      <LearningTaskCreator
        wordlistId="list"
        owned
        directPractice={directPractice}
      />
    );
    for (const label of [/^翻译 /, /^多选 /, /^单选 /]) {
      fireEvent.click(await screen.findByRole("checkbox", { name: label }));
    }
    const selection = {
      practice_mode: "skill_v1",
      skill_config: {
        entry: directPractice ? "wordlist" : "plan",
        question_types: [
          "single_choice",
          "multi_select",
          "spelling",
          "translation"
        ]
      }
    };
    await waitFor(() =>
      expect(mocks.preview.mock.lastCall?.[0]).toMatchObject(selection)
    );
    expect(await screen.findByText(/多选 × 2/)).toBeVisible();
    expect(screen.getByText(/翻译 × 2/)).toBeVisible();
    expect(screen.queryByText(/其中翻译题/)).toBeNull();
    if (!directPractice) await applySchedule();
    const submit = screen.getByRole("button", {
      name: directPractice ? /开始练习/ : "创建任务"
    });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() =>
      expect(mocks.create.mock.lastCall?.[0]).toMatchObject(selection)
    );
    for (const request of [
      mocks.preview.mock.lastCall?.[0],
      mocks.create.mock.lastCall?.[0]
    ]) {
      for (const field of [
        "question_type",
        "choice_policy",
        "translation_mode",
        "reuse_active"
      ]) {
        expect(request).not.toHaveProperty(field);
      }
    }
  }
);

it("无旧版翻译服务时仍可单练技能翻译，混入跟读后禁止发送旧版翻译组合", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "follow_along"],
    practice_modes: ["skill_v1", "adaptive_v1"],
    practice_features: ["resume_wordlist_v1", "skill_text_v1"]
  });
  mocks.preview.mockResolvedValue({
    ...preview,
    skill_preview: {
      main_count: 1,
      goal_count: 1,
      groups: [{ kind: "translation", size: 1 }],
      exclusions: [{ reason: "insufficient_distractors", count: 3 }]
    }
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  fireEvent.click(await screen.findByRole("checkbox", { name: /^翻译 / }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^拼写 / }));
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject({
      practice_mode: "skill_v1",
      skill_config: { entry: "wordlist", question_types: ["translation"] }
    })
  );
  expect(await screen.findByText(/缺少安全的干扰项.*3/)).toBeVisible();
  fireEvent.click(screen.getByRole("checkbox", { name: /^跟读 / }));
  expect(screen.getByRole("button", { name: "开始练习" })).toBeDisabled();
  expect(screen.getByText(/取消勾选.*跟读|取消勾选.*翻译/)).toBeVisible();
});

it("听写仅在能力协商后显示，并与其他题型互斥", async () => {
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en"],
    practice_modes: ["skill_v1"],
    practice_features: ["resume_wordlist_v1", "skill_text_v1", "dictation_v1"]
  });
  renderWithProviders(
    <LearningTaskCreator wordlistId="list" owned directPractice />
  );
  const dictation = await screen.findByRole("checkbox", { name: /^听写 / });
  fireEvent.click(dictation);
  const spelling = screen.getByRole("checkbox", { name: /^拼写 / });
  expect(spelling).not.toBeChecked();
  await waitFor(() =>
    expect(mocks.preview.mock.lastCall?.[0]).toMatchObject({
      practice_mode: "skill_v1",
      skill_config: { entry: "wordlist", question_types: ["dictation"] }
    })
  );
  fireEvent.click(spelling);
  expect(dictation).not.toBeChecked();
});

it("创建已成功且详情导航尚未完成时，重新聚焦不再预览", async () => {
  renderWithProviders(<LearningTaskCreator wordlistId="list" owned />);
  await screen.findByText("可练习 35 项内容");
  await applySchedule();
  const submit = screen.getByRole("button", { name: "创建任务" });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/student/tasks/created")
  );
  const calls = mocks.preview.mock.calls.length;
  onTestFinished(() => focusManager.setFocused(undefined));
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  expect(mocks.preview).toHaveBeenCalledTimes(calls);
});

it("创建响应丢失后，重新打开同一表单沿用未确认的请求键", async () => {
  mocks.create.mockRejectedValueOnce(new Error("offline"));
  async function send() {
    const form = renderWithProviders(<LearningPlanCreator userId="learner" />);
    fireEvent.change(screen.getByLabelText("任务名称"), {
      target: { value: "刷新恢复任务" }
    });
    await choose();
    await applySchedule();
    fireEvent.click(screen.getByRole("button", { name: "创建任务" }));
    return form;
  }
  const first = await send();
  await screen.findByRole("button", { name: "重试原创建请求" });
  first.unmount();
  await send();
  await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
  expect(mocks.create.mock.calls[1]![0]).toEqual(
    mocks.create.mock.calls[0]![0]
  );
});
