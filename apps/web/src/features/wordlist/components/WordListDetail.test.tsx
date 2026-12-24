import { HttpError } from "@tsz/api-client";
import { InterfaceI18nProvider } from "@tsz/shared/i18n/react";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { MeResponse, WordlistEntry, Wordlist } from "@tsz/types";
import { useUserStore } from "@/stores/user";
import { WordProgressPage } from "./WordProgressPage";
import { WordListDetail } from "./WordListDetail";
const identity = vi.hoisted(() => ({
  identity: "student",
  verified: true,
  ready: true,
  error: null
}));
vi.mock("@/features/teacher-certification/TeacherIdentityProvider", () => ({
  useTeacherIdentity: () => identity
}));
vi.mock("./WordlistInteractions", () => ({ DetailInteractions: () => null }));
vi.mock("@/lib/request", () => ({
  api: {
    wordList: {
      learningProgress: vi.fn(),
      get: vi.fn(),
      myDetail: vi.fn(),
      availability: vi.fn(),
      myAvailability: vi.fn(),
      items: vi.fn(),
      myItems: vi.fn(),
      reviews: vi.fn(),
      publish: vi.fn(),
      withdraw: vi.fn(),
      customAudio: vi.fn().mockResolvedValue({ items: [] }),
      myCustomAudio: vi.fn().mockResolvedValue({ items: [] }),
      customAudioUrl: vi.fn(),
      myCustomAudioUrl: vi.fn()
    },
    followAlong: { entry: vi.fn(), availability: vi.fn() },
    auth: { me: vi.fn() }
  }
}));
import { api } from "@/lib/request";
const list: Wordlist = {
  id: "list",
  name: "阅读测试",
  owner_name: "作者",
  owner_user_id: "owner",
  state: "published",
  revision: 1,
  item_count: 51,
  created_at: "",
  updated_at: ""
};
const rich = (text: string) => ({
  version: 1 as const,
  text,
  spans: [],
  liaisons: []
});
const entry: WordlistEntry = {
  entry_id: "entry",
  publication_id: "publication",
  kind: "word",
  label: "apple",
  pos: [
    {
      pos_id: "pos",
      pos: "noun",
      forms: [],
      grammar_structures: [],
      meanings: [
        {
          id: "meaning",
          sub_pos: "countable",
          level: "C2",
          definitions: ["A1", "C2"].map((level) => ({
            id: level,
            level,
            definition_mode: "en_definition",
            grammar_structure_id: null,
            texts: [
              { dialect: "uk", content: rich(`${level}-UK`) },
              { dialect: "us", content: rich(`${level}-US`) }
            ]
          }))
        }
      ]
    }
  ]
};
const profile = (settings: MeResponse["learning_settings"]) =>
  ({ learning_settings: settings }) as MeResponse;
const settings = {
  cefr_level: "A1",
  english_variant: "BrE"
} as MeResponse["learning_settings"];
const user = (id: string) => ({
  id,
  display_name: id,
  avatar_url: "",
  roles: ["student" as const],
  active_role: "student" as const
});
const observers: TestObserver[] = [];
class TestObserver {
  connected = false;
  target: Element | null = null;
  constructor(readonly callback: IntersectionObserverCallback) {
    observers.push(this);
  }
  observe(target: Element) {
    this.target = target;
    this.connected = true;
  }
  disconnect() {
    this.connected = false;
  }
}
function reachBottom() {
  const observer = observers
    .filter((observer) => observer.connected && observer.target?.isConnected)
    .pop();
  expect(observer).toBeDefined();
  act(() =>
    observer!.callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      observer as unknown as IntersectionObserver
    )
  );
}
const pageResult = (page: number, revision = 1) => ({
  items: [
    {
      entry_id: page === 1 ? "entry" : "second-entry",
      position: page === 1 ? 0 : 50,
      entry: {
        ...entry,
        entry_id: page === 1 ? "entry" : "second-entry",
        label: page === 1 ? "apple" : "banana"
      },
      author_note: "作者给读者的补充说明"
    }
  ],
  revision,
  pagination: { page, page_size: 50, total: 51, total_pages: 2 }
});
const myPageResult = (page: number) => {
  const result = pageResult(page);
  return {
    ...result,
    items: result.items.map((item) => ({
      ...item,
      private_note: "作者秘密",
      note_revision: 1
    }))
  };
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.followAlong.entry).mockResolvedValue({
    available: false
  });
  vi.mocked(api.wordList.customAudio).mockResolvedValue({ items: [] });
  vi.mocked(api.wordList.myCustomAudio).mockResolvedValue({ items: [] });
  observers.length = 0;
  vi.stubGlobal("IntersectionObserver", TestObserver);
  identity.identity = "student";
  useUserStore.setState({ hydrated: true, user: user("owner") });
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: []
  });
  vi.mocked(api.wordList.get).mockResolvedValue(list);
  vi.mocked(api.wordList.myDetail).mockResolvedValue(list);
  vi.mocked(api.wordList.availability).mockResolvedValue({
    revision: 1,
    available_count: 51,
    unavailable_count: 0
  });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 51,
    unavailable_count: 0
  });
  vi.mocked(api.wordList.items).mockImplementation(async (_id, query) =>
    pageResult(query?.page ?? 1)
  );
  vi.mocked(api.wordList.myItems).mockImplementation(async (_id, query) =>
    myPageResult(query?.page ?? 1)
  );
  vi.mocked(api.wordList.reviews).mockResolvedValue({
    items: [],
    withdraw_reason: null
  });
  vi.mocked(api.auth.me).mockResolvedValue(profile(settings));
});
afterEach(() => vi.unstubAllGlobals());
function openMobileMenu(button: HTMLElement) {
  fireEvent.pointerDown(button, { button: 0, ctrlKey: false });
}
function mobileViewport() {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
}

it.each([false, true])(
  "限时练习词表仅显示练习操作和截止时间，窄屏 %s",
  async (compact) => {
    if (compact) mobileViewport();
    vi.mocked(api.wordList.myDetail).mockResolvedValue({
      ...list,
      state: "draft",
      practice_expires_at: "2026-12-24T08:00:00Z"
    });
    open(true);
    expect(await screen.findByRole("link", { name: "开始做题" })).toBeVisible();
    expect(screen.getByText(/仅限本人练习.*2026/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "词表操作" })).toBeNull();
    expect(screen.queryByRole("button", { name: "申请公开" })).toBeNull();
    expect(screen.queryByRole("link", { name: "编辑词表" })).toBeNull();
  }
);

it("手机上合并重复可用数，展开管理菜单后才能编辑和提交公开", async () => {
  mobileViewport();
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  open(true);
  await screen.findByRole("button", { name: "全文播放" });
  expect(screen.getByText(/作者 · 私密草稿 · 51 个词条/)).toBeVisible();
  expect(screen.queryByRole("link", { name: "编辑词表" })).toBeNull();
  expect(screen.queryByRole("button", { name: "申请公开" })).toBeNull();
  openMobileMenu(screen.getByRole("button", { name: "词表操作" }));
  expect(
    await screen.findByRole("menuitem", { name: "编辑词表" })
  ).toHaveAttribute("href", "/account/wordlists/list/edit");
  const submit = await screen.findByRole("menuitem", { name: "申请公开" });
  await waitFor(() =>
    expect(submit).not.toHaveAttribute("aria-disabled", "true")
  );
  expect(screen.queryByText(/整张词表：/)).toBeNull();
  expect(screen.getByText(/公开后可被其他用户搜索和使用/)).toBeVisible();
  expect(api.wordList.publish).not.toHaveBeenCalled();
  fireEvent.click(submit);
  await waitFor(() => expect(api.wordList.publish).toHaveBeenCalledOnce());
});

it("手机上不可用词条仍提示原因并禁止从菜单申请公开", async () => {
  mobileViewport();
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 50,
    unavailable_count: 1
  });
  open(true);
  await screen.findByText(/50 个可读词条，1 个暂不可用/);
  openMobileMenu(screen.getByRole("button", { name: "词表操作" }));
  const submit = await screen.findByRole("menuitem", { name: "申请公开" });
  expect(submit).toHaveAttribute("aria-disabled", "true");
  expect(submit).toHaveAccessibleDescription(/移除或替换/);
});

it("手机上访客可切换阅读模式和排序，没有词表管理入口", async () => {
  mobileViewport();
  useUserStore.setState({ user: user("reader") });
  open();
  await screen.findByRole("heading", { name: "apple" });
  expect(screen.queryByRole("button", { name: "词表操作" })).toBeNull();
  openMobileMenu(screen.getByRole("button", { name: "阅读与排序" }));
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "完整模式" })
  );
  await screen.findByText("细分词性");
  openMobileMenu(screen.getByRole("button", { name: "阅读与排序" }));
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "词面 Z–A" })
  );
  await waitFor(() =>
    expect(api.wordList.items).toHaveBeenLastCalledWith(
      "list",
      expect.objectContaining({ sort: "label_desc" }),
      expect.anything()
    )
  );
});

it.each([false, true])(
  "links practice to the current wordlist with mine=%s without publishing",
  async (mine) => {
    if (mine)
      vi.mocked(api.wordList.myDetail).mockResolvedValue({
        ...list,
        state: "draft"
      });
    open(mine);
    expect(
      await screen.findByRole("link", { name: "开始做题" })
    ).toHaveAttribute(
      "href",
      `/student/practice/new?wordlist=list&source=${mine ? "owned" : "public"}`
    );
    expect(api.wordList.publish).not.toHaveBeenCalled();
  }
);
it("offers reading and questions without opening an independent recording session", async () => {
  open();
  await screen.findByRole("heading", { name: "apple" });
  expect(screen.getByRole("button", { name: "全文播放" })).toBeVisible();
  expect(screen.getByRole("link", { name: "开始做题" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "跟读练习" })).toBeNull();
  expect(api.followAlong.entry).not.toHaveBeenCalled();
  expect(api.wordList.learningProgress).not.toHaveBeenCalled();
  expect(await screen.findByRole("link", { name: "学习数据" })).toHaveAttribute(
    "href",
    "/account/wordlists/list/progress"
  );
  expect(screen.queryByText("单词进度")).toBeNull();
  act(() =>
    useUserStore.setState({
      user: { ...user("owner"), roles: ["teacher"], active_role: "teacher" }
    })
  );
  expect(screen.queryByRole("link", { name: "学习数据" })).toBeNull();
  expect(screen.getByRole("button", { name: "全文播放" })).toBeVisible();
});
function openStats(
  space?: "owned" | "favorites",
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  return render(
    <QueryClientProvider client={client}>
      <InterfaceI18nProvider locale="zh-Hans">
        <WordProgressPage
          id="list"
          space={space}
          folder={space ? "folder" : undefined}
        />
      </InterfaceI18nProvider>
    </QueryClientProvider>
  );
}
it.each(["owned", "favorites"] as const)(
  "学习数据保留 %s 目录，返回原词表",
  async (space) => {
    const reader = open(space === "owned", 0, "zh-Hans", true);
    expect(
      await screen.findByRole("link", { name: "学习数据" })
    ).toHaveAttribute(
      "href",
      `/account/wordlists/list/progress?space=${space}&folder=folder`
    );
    reader.unmount();
    openStats(space);
    expect(
      await screen.findByRole("heading", { name: "学习数据" })
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "返回词表" })).toHaveAttribute(
      "href",
      `/account/wordlists?space=${space}&folder=folder&wordlist=list`
    );
    expect(screen.queryByRole("button", { name: "全文播放" })).toBeNull();
  }
);
it("教师直接打开学习数据不会请求个人进度", async () => {
  identity.identity = "teacher";
  openStats();
  expect(await screen.findByText("当前无法查看此词表的学习数据")).toBeVisible();
  expect(api.wordList.learningProgress).not.toHaveBeenCalled();
});
it("学习数据加载更多后可独立搜索", async () => {
  vi.mocked(api.wordList.items).mockImplementation(async (_, query) => {
    const page = query?.page ?? 1;
    const data = pageResult(page);
    return {
      ...data,
      items:
        page === 2 || query?.q
          ? data.items
          : Array.from({ length: 4 }, (_, i) => ({
              ...data.items[0]!,
              entry_id: "a" + i,
              position: i
            }))
    };
  });
  openStats();
  fireEvent.click(await screen.findByRole("button", { name: "加载更多单词" }));
  await waitFor(() =>
    expect(
      within(screen.getByRole("region", { name: "词表内容" })).getByText(
        "banana"
      )
    ).toBeVisible()
  );
  fireEvent.change(screen.getByLabelText("搜索词条"), {
    target: { value: "apple" }
  });
  await waitFor(() =>
    expect(
      within(screen.getByRole("region", { name: "词表内容" })).getByText(
        "apple"
      )
    ).toBeVisible()
  );
  expect(screen.getByLabelText("搜索词条")).toHaveValue("apple");
  expect(screen.queryByText("banana")).toBeNull();
  expect(screen.getByRole("link", { name: "返回词表" })).toHaveAttribute(
    "href",
    "/wordlists/list"
  );
});
function open(
  mine = false,
  staleTime = 0,
  locale: "zh-Hans" | "en-GB" | "en-US" = "zh-Hans",
  embedded = false
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime } }
  });
  const element = () => (
    <QueryClientProvider client={client}>
      <InterfaceI18nProvider locale={locale}>
        <WordListDetail
          id="list"
          mine={mine}
          embedded={embedded}
          folder={embedded ? "folder" : undefined}
        />
      </InterfaceI18nProvider>
    </QueryClientProvider>
  );
  const result = render(element());
  return {
    client,
    ...result,
    reopen: () => render(element()),
    refresh: () => result.rerender(element())
  };
}

it.each(["en-GB", "en-US"] as const)(
  "pluralizes the whole-list available count in %s",
  async (locale) => {
    for (const count of [0, 1, 2]) {
      vi.mocked(api.wordList.get).mockResolvedValue({
        ...list,
        item_count: count
      });
      vi.mocked(api.wordList.availability).mockResolvedValue({
        revision: 1,
        available_count: count,
        unavailable_count: 0
      });
      vi.mocked(api.wordList.items).mockResolvedValue({
        ...pageResult(1),
        items: Array.from({ length: count }, (_, index) => ({
          ...pageResult(1).items[0]!,
          entry_id: `entry-${index}`,
          position: index,
          entry: { ...entry, entry_id: `entry-${index}` }
        })),
        pagination: {
          page: 1,
          page_size: 50,
          total: count,
          total_pages: count === 0 ? 0 : 1
        }
      });
      const view = open(false, 0, locale);
      expect(
        await screen.findByText(
          `Entire word list: ${count} readable ${count === 1 ? "entry" : "entries"}`
        )
      ).toBeVisible();
      view.unmount();
    }
  }
);

it("清空详情搜索后恢复全部词条且保留输入焦点", async () => {
  open();
  await screen.findByRole("heading", { name: "apple" });
  const input = screen.getByRole("searchbox", { name: "搜索词条" });
  fireEvent.change(input, { target: { value: "apple" } });
  await waitFor(() =>
    expect(api.wordList.items).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "apple", view: "full" },
      expect.anything()
    )
  );
  fireEvent.click(screen.getByRole("button", { name: "清除搜索" }));
  expect(input).toHaveValue("");
  expect(input).toHaveFocus();
  await waitFor(() =>
    expect(api.wordList.items).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "", view: "full" },
      expect.anything()
    )
  );
});

it("详情搜索等待组合输入结束，读取期间保留旧词条且不续载旧搜索", async () => {
  open();
  await screen.findByRole("heading", { name: "apple" });
  const input = screen.getByLabelText("搜索词条");
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: "ping" } });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
  expect(api.wordList.items).toHaveBeenCalledTimes(1);
  let resolve!: (value: ReturnType<typeof pageResult>) => void;
  vi.mocked(api.wordList.items).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  fireEvent.change(input, { target: { value: "苹果" } });
  fireEvent.compositionEnd(input);
  await waitFor(() => expect(api.wordList.items).toHaveBeenCalledTimes(2));
  expect(api.wordList.items).toHaveBeenLastCalledWith(
    "list",
    { page: 1, q: "苹果", view: "full" },
    expect.anything()
  );
  expect(screen.getByRole("heading", { name: "apple" })).toBeVisible();
  expect(screen.getByText("正在搜索…")).toBeVisible();
  expect(observers.every((observer) => !observer.connected)).toBe(true);
  await act(async () => resolve(pageResult(2)));
  expect(await screen.findByRole("heading", { name: "banana" })).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "apple" })
  ).not.toBeInTheDocument();
});
it("collapses unavailable references, keeps notes and positions, and loads later usable entries", async () => {
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 49,
    unavailable_count: 2
  });
  vi.mocked(api.wordList.myItems).mockResolvedValueOnce({
    ...myPageResult(1),
    items: [
      {
        ...myPageResult(1).items[0]!,
        entry: null,
        entry_label: "apple",
        unavailable_reason: "archived"
      }
    ]
  });
  open(true);
  await screen.findByText(/整张词表：49 个可读词条，2 个暂不可用/);
  const summary = await screen.findByText(/查看暂不可用的词条/);
  expect(summary.closest("details")).not.toHaveAttribute("open");
  const details = summary.closest("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  expect(screen.getByText(/原位置 1/)).toHaveTextContent(
    "apple · 原位置 1 · 词条暂不可用"
  );
  expect(screen.getByText("原因：已移入垃圾桶")).toBeVisible();
  expect(screen.getByText("私密备注：作者秘密")).toHaveClass("border-dashed");
  expect(screen.getByRole("link", { name: "移除或替换" })).toHaveAttribute(
    "href",
    "/account/wordlists/list/edit"
  );
  expect(
    screen.queryByRole("heading", { name: "apple" })
  ).not.toBeInTheDocument();
  expect(screen.getByText("当前已加载的词条均不可用。")).toBeVisible();
  reachBottom();
  await screen.findByRole("heading", { name: "banana" });
  expect(
    screen.queryByText("当前已加载的词条均不可用。")
  ).not.toBeInTheDocument();
});

it("reloads metadata, entries and counts after an availability revision mismatch", async () => {
  vi.mocked(api.wordList.myDetail)
    .mockResolvedValueOnce(list)
    .mockResolvedValue({ ...list, revision: 2 });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 2,
    available_count: 51,
    unavailable_count: 0
  });
  vi.mocked(api.wordList.myItems).mockImplementation(async (_id, query) => ({
    ...myPageResult(query?.page ?? 1),
    revision: 2
  }));
  open(true);
  await screen.findByText(/可用数量暂时无法读取|词表内容已变化/);
  fireEvent.click(screen.getByRole("button", { name: "重新加载词表" }));
  await screen.findByText("整张词表：51 个可读词条");
  expect(api.wordList.myDetail).toHaveBeenCalledTimes(2);
  expect(api.wordList.myItems).toHaveBeenCalledTimes(2);
  expect(api.wordList.myAvailability).toHaveBeenCalledTimes(2);
  expect(api.wordList.availability).not.toHaveBeenCalled();
});

it("元数据版本未变时，重新加载仍刷新同版本的词条与可用数量", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.myAvailability).mockResolvedValueOnce({
    revision: 2,
    available_count: 51,
    unavailable_count: 0
  });
  open(true, 60_000);
  fireEvent.click(await screen.findByRole("button", { name: "重新加载词表" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "申请公开" })).toBeEnabled()
  );
  expect(screen.getByText("整张词表：51 个可读词条")).toBeVisible();
  expect(api.wordList.myDetail).toHaveBeenCalledTimes(2);
  expect(api.wordList.myItems).toHaveBeenCalledTimes(2);
  expect(api.wordList.myAvailability).toHaveBeenCalledTimes(2);
});

it("does not automatically page an entirely unavailable list and loads hidden references on demand", async () => {
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 0,
    unavailable_count: 51
  });
  vi.mocked(api.wordList.myItems).mockImplementation(async (_id, query) => {
    const result = myPageResult(query?.page ?? 1);
    return {
      ...result,
      items: result.items.map((item) => ({ ...item, entry: null }))
    };
  });
  open(true);
  const summary = await screen.findByText(/查看暂不可用的词条/);
  await screen.findByText(/整张词表：0 个可读词条/);
  expect(observers.every((observer) => !observer.connected)).toBe(true);
  expect(api.wordList.myItems).toHaveBeenCalledOnce();
  expect(screen.queryByText("私密备注：作者秘密")).not.toBeInTheDocument();
  const details = summary.closest("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  expect(await screen.findByText("私密备注：作者秘密")).toHaveClass(
    "border-dashed"
  );
  fireEvent.click(screen.getByRole("button", { name: "加载更多不可用词条" }));
  await screen.findByText(/原位置 51/);
  expect(api.wordList.myItems).toHaveBeenCalledTimes(2);
  expect(observers.every((observer) => !observer.connected)).toBe(true);
});

it("rejects counts below loaded unavailable references and refreshes once without a retry loop", async () => {
  vi.mocked(api.wordList.myItems).mockResolvedValue({
    ...myPageResult(1),
    items: [{ ...myPageResult(1).items[0]!, entry: null }]
  });
  open(true);
  await screen.findByText(/查看暂不可用的词条.*已加载 1 个/);
  await waitFor(() =>
    expect(api.wordList.myAvailability).toHaveBeenCalledTimes(2)
  );
  await act(async () => {});
  expect(api.wordList.myAvailability).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(/整张词表共 0 个/)).not.toBeInTheDocument();
  expect(screen.queryByText("整张词表：51 个可读词条")).not.toBeInTheDocument();
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 50,
    unavailable_count: 1
  });
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByText(/查看暂不可用的词条.*整张词表共 1 个/);
  expect(api.wordList.myAvailability).toHaveBeenCalledTimes(3);
});

it("old backend availability 404 never invents zero counts or blocks reading, and can retry", async () => {
  const { HttpError } = await import("@tsz/api-client");
  vi.mocked(api.wordList.availability).mockRejectedValueOnce(
    new HttpError(404, "not found")
  );
  open();
  await screen.findByRole("heading", { name: "apple" });
  await screen.findByText(/可用数量暂时无法读取/);
  expect(screen.queryByText(/整张词表：/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByText("整张词表：51 个可读词条");
  expect(api.wordList.myAvailability).not.toHaveBeenCalled();
});

it("简洁与标准模式共用已加载分页，切换后保留备注与搜索", async () => {
  open(true);
  await screen.findByRole("heading", { name: "apple" });
  reachBottom();
  await screen.findByRole("heading", { name: "banana" });
  const calls = vi.mocked(api.wordList.myItems).mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "简洁模式" }));
  expect(screen.getByRole("table", { name: "简洁模式词条列表" })).toBeVisible();
  expect(screen.getAllByRole("columnheader")).toHaveLength(3);
  expect(screen.getByRole("heading", { name: "banana" })).toBeVisible();
  expect(screen.getAllByText("私密备注：作者秘密")[0]).toBeVisible();
  expect(
    screen.getAllByText("注：作者给读者的补充说明")[0]!.closest("td")
  ).toHaveAttribute("colspan", "3");
  expect(api.wordList.myItems).toHaveBeenCalledTimes(calls);
  fireEvent.change(screen.getByLabelText("搜索词条"), {
    target: { value: "apple" }
  });
  await waitFor(() =>
    expect(api.wordList.myItems).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "apple", view: "full" },
      expect.anything()
    )
  );
  fireEvent.click(screen.getByRole("button", { name: "标准模式" }));
  expect(screen.getAllByRole("columnheader")).toHaveLength(4);
  expect(screen.getByLabelText("搜索词条")).toHaveValue("apple");
  fireEvent.click(screen.getByRole("button", { name: "完整模式" }));
  await waitFor(() =>
    expect(api.wordList.myItems).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "apple", view: "full" },
      expect.anything()
    )
  );
  await screen.findByRole("columnheader", { name: "词形变化" });
  fireEvent.click(screen.getByRole("button", { name: "简洁模式" }));
  await screen.findByRole("table", { name: "简洁模式词条列表" });
  expect(screen.getAllByRole("columnheader")).toHaveLength(3);
});

it("switches real modes and reading context without writing preferences or leaking private responses", async () => {
  const view = open(true);
  await screen.findByText("A1-UK");
  expect(screen.getByText("私密备注：作者秘密")).toBeVisible();
  expect(screen.getByText("注：作者给读者的补充说明")).toBeVisible();
  expect(screen.getByRole("button", { name: "标准模式" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  fireEvent.click(screen.getByRole("button", { name: "完整模式" }));
  await waitFor(() =>
    expect(api.wordList.myItems).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "", view: "full" },
      expect.anything()
    )
  );
  await screen.findByText("细分词性");
  identity.identity = "teacher";
  view.refresh();
  await screen.findByText("C2-UK");
  expect(screen.queryByText("A1-UK")).not.toBeInTheDocument();
  identity.identity = "student";
  await act(async () => {
    view.client.setQueryData(
      ["wordlists", "user", "owner", "reading-settings"],
      profile({
        ...settings,
        english_variant: "AmE"
      } as MeResponse["learning_settings"])
    );
  });
  view.refresh();
  await screen.findByText("A1-US");
  vi.mocked(api.auth.me).mockResolvedValue(profile(null));
  await act(async () => {
    useUserStore.setState({ user: user("other") });
  });
  await screen.findByText("C2-US");
  expect(screen.queryByText(/释义等级/)).not.toBeInTheDocument();
  view.unmount();
  useUserStore.setState({ user: null });
  open();
  await screen.findByText("C2-UK");
  expect(screen.queryByText(/作者秘密/)).not.toBeInTheDocument();
  expect(screen.getByText("注：作者给读者的补充说明")).toBeVisible();
  expect(api.wordList.items).toHaveBeenCalled();
});
it("search resets pagination and a failed full-mode fetch can return to cached standard content", async () => {
  open();
  await screen.findByText("A1-UK");
  reachBottom();
  await waitFor(() =>
    expect(api.wordList.items).toHaveBeenLastCalledWith(
      "list",
      { page: 2, q: "", view: "full" },
      expect.anything()
    )
  );
  expect(screen.getByRole("heading", { name: "apple" })).toBeVisible();
  await screen.findByRole("heading", { name: "banana" });
  fireEvent.change(screen.getByLabelText("搜索词条"), {
    target: { value: "app" }
  });
  await waitFor(() =>
    expect(api.wordList.items).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "app", view: "full" },
      expect.anything()
    )
  );
  expect(
    screen.queryByRole("heading", { name: "banana" })
  ).not.toBeInTheDocument();
  vi.mocked(api.wordList.items).mockRejectedValueOnce(
    new Error("unsupported view")
  );
  fireEvent.click(screen.getByRole("button", { name: "完整模式" }));
  await screen.findByText(/完整内容暂不可用，可切回标准模式/);
  fireEvent.click(screen.getByRole("button", { name: "标准模式" }));
  await screen.findByText("A1-UK");
});

it("词表信息重试恢复后，新鲜缓存仍能触底加载下一页", async () => {
  const { client } = open(false, 60_000);
  await screen.findByRole("heading", { name: "apple" });
  const oldTarget =
    screen.getByText("继续向下滚动，自动加载更多词条").parentElement;
  await waitFor(() =>
    expect(
      observers.some(
        (observer) => observer.connected && observer.target === oldTarget
      )
    ).toBe(true)
  );
  vi.mocked(api.wordList.get).mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await client.refetchQueries({
      queryKey: ["wordlists", "public", "detail", "list"],
      exact: true
    });
  });
  await screen.findByText("词表不存在、不可访问或暂时无法加载。");
  expect(oldTarget).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByRole("heading", { name: "apple" });
  expect(api.wordList.items).toHaveBeenCalledTimes(1);
  const newTarget =
    screen.getByText("继续向下滚动，自动加载更多词条").parentElement;
  expect(newTarget).not.toBe(oldTarget);
  await waitFor(() =>
    expect(
      observers.some(
        (observer) =>
          observer.connected &&
          observer.target === newTarget &&
          observer.target?.isConnected
      )
    ).toBe(true)
  );
  reachBottom();
  await screen.findByRole("heading", { name: "banana" });
  expect(screen.getByRole("heading", { name: "apple" })).toBeVisible();
  expect(
    vi.mocked(api.wordList.items).mock.calls.map((call) => call[1]?.page)
  ).toEqual([1, 2]);
});

it("空结果后台刷新失败时显示错误，并可重试恢复词条", async () => {
  vi.mocked(api.wordList.items).mockResolvedValueOnce({
    ...pageResult(1),
    items: [],
    pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
  });
  const { client } = open();
  await screen.findByText("暂无词条");
  vi.mocked(api.wordList.items).mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await client.refetchQueries({
      queryKey: [
        "wordlists",
        "public",
        "items",
        "infinite",
        "list",
        1,
        "",
        "standard",
        "author"
      ],
      exact: true
    });
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("条目加载失败");
  expect(screen.queryByText("暂无词条")).not.toBeInTheDocument();
  let finish!: (value: ReturnType<typeof pageResult>) => void;
  let retrySignal: AbortSignal | undefined;
  vi.mocked(api.wordList.items).mockImplementationOnce(
    (_id, _query, options) => {
      retrySignal = options?.signal;
      return new Promise((resolve) => {
        finish = resolve;
      });
    }
  );
  const retry = screen.getByRole("button", { name: "重试" });
  fireEvent.click(retry);
  await waitFor(() => expect(retry).toBeDisabled());
  fireEvent.click(retry);
  expect(api.wordList.items).toHaveBeenCalledTimes(3);
  expect(retrySignal?.aborted).toBe(false);
  await act(async () => finish(pageResult(1)));
  await screen.findByRole("heading", { name: "apple" });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(
    vi.mocked(api.wordList.items).mock.calls.map((call) => call[1]?.page)
  ).toEqual([1, 1, 1]);
});

it("元数据恢复到新版本时清除旧分页，并从第一页重新读取", async () => {
  const { client } = open(false, 60_000);
  await screen.findByRole("heading", { name: "apple" });
  reachBottom();
  await screen.findByRole("heading", { name: "banana" });
  await screen.findByText("已加载全部 2 个词条");
  vi.mocked(api.wordList.get).mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    await client.refetchQueries({
      queryKey: ["wordlists", "public", "detail", "list"],
      exact: true
    });
  });
  await screen.findByText("词表不存在、不可访问或暂时无法加载。");
  vi.mocked(api.wordList.get).mockResolvedValue({
    ...list,
    name: "新版词表",
    revision: 2,
    item_count: 1
  });
  vi.mocked(api.wordList.availability).mockResolvedValue({
    revision: 2,
    available_count: 1,
    unavailable_count: 0
  });
  let finish!: (value: ReturnType<typeof pageResult>) => void;
  vi.mocked(api.wordList.items).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByRole("heading", { name: "新版词表" });
  await waitFor(() => expect(api.wordList.items).toHaveBeenCalledTimes(3));
  expect(
    screen.queryByRole("heading", { name: "apple" })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "banana" })
  ).not.toBeInTheDocument();
  expect(screen.getByText("正在读取条目…")).toBeVisible();
  const next = pageResult(1, 2);
  next.items[0]!.entry.label = "pear";
  next.pagination = { page: 1, page_size: 50, total: 1, total_pages: 1 };
  await act(async () => finish(next));
  await screen.findByRole("heading", { name: "pear" });
  expect(
    screen.queryByRole("heading", { name: "apple" })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "banana" })
  ).not.toBeInTheDocument();
  expect(screen.getByText("已加载全部 1 个词条")).toBeVisible();
  expect(
    vi.mocked(api.wordList.items).mock.calls.map((call) => call[1]?.page)
  ).toEqual([1, 2, 1]);
});

it("可用性缓存刷新失败保留数量并提供重试，成功后恢复申请公开", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  const { client } = open(true, 60_000);
  const apply = await screen.findByRole("button", { name: "申请公开" });
  await waitFor(() => expect(apply).toBeEnabled());
  vi.mocked(api.wordList.myAvailability).mockRejectedValueOnce(
    new Error("offline")
  );
  await act(async () => {
    await client.refetchQueries({
      queryKey: ["wordlists", "user", "owner", "availability", "list", 1],
      exact: true
    });
  });
  await waitFor(() => expect(apply).toBeDisabled());
  expect(screen.getByText("整张词表：51 个可读词条")).toBeVisible();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "可用数量暂时无法读取"
  );
  let finish!: (value: {
    revision: number;
    available_count: number;
    unavailable_count: number;
  }) => void;
  vi.mocked(api.wordList.myAvailability).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  const retry = screen.getByRole("button", { name: "重试" });
  fireEvent.click(retry);
  await waitFor(() => expect(retry).toBeDisabled());
  fireEvent.click(retry);
  expect(api.wordList.myAvailability).toHaveBeenCalledTimes(3);
  await act(async () =>
    finish({ revision: 1, available_count: 51, unavailable_count: 0 })
  );
  await waitFor(() => expect(apply).toBeEnabled());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("appends on reaching the bottom, coalesces repeated intersections and stops at the last page", async () => {
  open(true);
  await screen.findByRole("heading", { name: "apple" });
  expect(
    screen.queryByRole("button", { name: /上一页|下一页|加载更多/ })
  ).not.toBeInTheDocument();
  let resolve!: (value: ReturnType<typeof myPageResult>) => void;
  vi.mocked(api.wordList.myItems).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  reachBottom();
  reachBottom();
  expect(api.wordList.myItems).toHaveBeenCalledTimes(2);
  await screen.findByText("正在加载更多词条…");
  expect(screen.getByRole("heading", { name: "apple" })).toBeVisible();
  await act(async () => resolve(myPageResult(2)));
  await screen.findByRole("heading", { name: "banana" });
  expect(screen.getByRole("heading", { name: "apple" })).toBeVisible();
  expect(screen.getAllByText("私密备注：作者秘密")).toHaveLength(2);
  expect(screen.getByText("已加载全部 2 个词条")).toBeVisible();
  expect(observers.every((observer) => !observer.connected)).toBe(true);
  expect(api.wordList.myItems).toHaveBeenCalledTimes(2);
});

it("keeps loaded entries on next-page failure and retries the same page without automatic loops", async () => {
  open();
  await screen.findByRole("heading", { name: "apple" });
  vi.mocked(api.wordList.items).mockRejectedValueOnce(new Error("offline"));
  reachBottom();
  await screen.findByText(/后续词条加载失败/);
  expect(screen.getByRole("heading", { name: "apple" })).toBeVisible();
  expect(observers.every((observer) => !observer.connected)).toBe(true);
  expect(api.wordList.items).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByRole("heading", { name: "banana" });
  expect(
    vi.mocked(api.wordList.items).mock.calls.map((call) => call[1]?.page)
  ).toEqual([1, 2, 2]);
});

it("does not append a late page from the previous search and starts new reading modes at page one", async () => {
  open();
  await screen.findByRole("heading", { name: "apple" });
  let resolve!: (value: ReturnType<typeof pageResult>) => void;
  let oldSignal: AbortSignal | undefined;
  vi.mocked(api.wordList.items).mockImplementationOnce(
    (_id, _query, options) => {
      oldSignal = options?.signal;
      return new Promise((done) => {
        resolve = done;
      });
    }
  );
  reachBottom();
  await screen.findByText("正在加载更多词条…");
  fireEvent.change(screen.getByLabelText("搜索词条"), {
    target: { value: "app" }
  });
  await screen.findByRole("heading", { name: "apple" });
  await waitFor(() => expect(oldSignal?.aborted).toBe(true));
  await act(async () => resolve(pageResult(2)));
  expect(
    screen.queryByRole("heading", { name: "banana" })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "完整模式" }));
  await screen.findByText("细分词性");
  expect(api.wordList.items).toHaveBeenLastCalledWith(
    "list",
    { page: 1, q: "app", view: "full" },
    expect.anything()
  );
  fireEvent.pointerDown(
    screen.getByRole("button", { name: "排序：作者顺序" }),
    {
      button: 0,
      ctrlKey: false
    }
  );
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "词面 Z–A" })
  );
  await waitFor(() =>
    expect(api.wordList.items).toHaveBeenLastCalledWith(
      "list",
      { page: 1, q: "app", view: "full", sort: "label_desc" },
      expect.anything()
    )
  );
});

it.each(["zh-Hans", "en-GB"] as const)(
  "rejects changed content versions and reloads before appending the new version in %s",
  async (locale) => {
    const english = locale === "en-GB";
    open(false, 0, locale);
    expect(
      await screen.findByRole("link", {
        name: english ? "Back to word list" : "返回词表"
      })
    ).toHaveAttribute("href", "/wordlists");
    await screen.findByRole("heading", { name: "apple" });
    vi.mocked(api.wordList.items).mockImplementation(async (_id, query) =>
      pageResult(query?.page ?? 1, 2)
    );
    vi.mocked(api.wordList.get).mockResolvedValue({ ...list, revision: 2 });
    vi.mocked(api.wordList.availability).mockResolvedValue({
      revision: 2,
      available_count: 51,
      unavailable_count: 0
    });
    reachBottom();
    await screen.findByText(
      english
        ? "The word list changed. Reload its entries."
        : "词表内容已变化，请重新加载词条。"
    );
    expect(
      screen.queryByRole("heading", { name: "banana" })
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: english ? "Reload" : "重新加载" })
    );
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    );
    await screen.findByRole("heading", { name: "apple" });
    await waitFor(() =>
      expect(observers.some((o) => o.connected && o.target?.isConnected)).toBe(
        true
      )
    );
    reachBottom();
    await screen.findByRole("heading", { name: "banana" });
    expect(api.wordList.get).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("button", {
        name: english ? "Play full list" : "全文播放"
      })
    ).toBeEnabled();
    expect(
      screen.getByText(english ? "All 2 entries loaded" : "已加载全部 2 个词条")
    ).toBeVisible();
  }
);

it("keeps a publication application private until manual approval", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValueOnce({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.publish).mockImplementation(async () => {
    vi.mocked(api.wordList.myDetail).mockResolvedValue({
      ...list,
      state: "pending",
      revision: 2
    });
    return {
      id: "request",
      wordlist_id: list.id,
      submitted_revision: 2,
      name: list.name,
      state: "pending",
      reason: null,
      created_at: "",
      decided_at: null
    };
  });
  open(true);
  const applyButton = await screen.findByRole("button", { name: "申请公开" });
  await waitFor(() => expect(applyButton).toBeEnabled());
  fireEvent.click(applyButton);
  expect(
    await screen.findByText("公开申请正在审核中，审核通过前仅你可见。")
  ).toBeVisible();
  expect(api.wordList.publish).toHaveBeenCalledWith("list", {
    expected_revision: 1,
    idempotency_key: expect.any(String)
  });
  expect(
    screen.queryByRole("link", { name: "查看公开页面" })
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "撤回为私密" })).toBeEnabled();
});

it("handles entries becoming unavailable after precheck and allows a new attempt after recovery", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.publish).mockImplementation(async () => {
    vi.mocked(api.wordList.myAvailability).mockResolvedValue({
      revision: 1,
      available_count: 50,
      unavailable_count: 1
    });
    vi.mocked(api.wordList.myItems).mockResolvedValue({
      ...myPageResult(1),
      items: [
        {
          ...myPageResult(1).items[0]!,
          entry: null,
          entry_label: "tea",
          unavailable_reason: "archived"
        }
      ]
    });
    throw new HttpError(400, "unavailable entries", [], "validation_failed");
  });
  const { client } = open(true);
  const button = await screen.findByRole("button", { name: "申请公开" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await screen.findByText(
    "申请公开失败：词表中有暂不可用的词条。请在下方查看原因，移除或替换后再申请。"
  );
  expect(await screen.findByText("原因：已移入垃圾桶")).toBeVisible();
  expect(
    screen.getByText(/查看暂不可用的词条/).closest("details")
  ).toHaveAttribute("open");
  expect(button).toBeDisabled();
  const first = vi.mocked(api.wordList.publish).mock.calls[0]![1];
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 51,
    unavailable_count: 0
  });
  vi.mocked(api.wordList.myItems).mockResolvedValue(myPageResult(1));
  await act(async () => {
    await client.invalidateQueries();
  });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(api.wordList.publish).toHaveBeenCalledTimes(2));
  expect(
    vi.mocked(api.wordList.publish).mock.calls[1]![1].idempotency_key
  ).not.toBe(first.idempotency_key);
});

it.each([
  new Error("response lost"),
  new HttpError(503, "unavailable"),
  new HttpError(408, "request timeout")
])(
  "keeps uncertain applications safe to retry without exposing internal terms (%s)",
  async (error) => {
    vi.mocked(api.wordList.myDetail).mockResolvedValue({
      ...list,
      state: "draft"
    });
    vi.mocked(api.wordList.publish).mockRejectedValue(error);
    open(true);
    const applyButton = await screen.findByRole("button", { name: "申请公开" });
    await waitFor(() => expect(applyButton).toBeEnabled());
    fireEvent.click(applyButton);
    const notice = await screen.findByText(
      "暂时无法确认申请是否成功，请刷新页面查看词表状态后再试。"
    );
    expect(notice).not.toHaveTextContent("请求键");
    const first = vi.mocked(api.wordList.publish).mock.calls[0]![1];
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "申请公开" })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole("button", { name: "申请公开" }));
    await waitFor(() => expect(api.wordList.publish).toHaveBeenCalledTimes(2));
    expect(vi.mocked(api.wordList.publish).mock.calls[1]![1]).toEqual(first);
  }
);

it("explains a rejected withdrawal as a changed wordlist instead of an uncertain result", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  try {
    vi.mocked(api.wordList.withdraw).mockRejectedValue(
      new HttpError(409, "conflict", [], "word_list_conflict")
    );
    open(true);
    fireEvent.click(await screen.findByRole("button", { name: "撤回为私密" }));
    expect(
      await screen.findByText("词表已发生变化，请刷新页面后再操作。")
    ).toBeVisible();
    expect(api.wordList.withdraw).toHaveBeenCalledWith("list", {
      expected_revision: 1
    });
  } finally {
    confirm.mockRestore();
  }
});

it("explains unavailable entries before publication and prevents submission", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 50,
    unavailable_count: 1
  });
  vi.mocked(api.wordList.myItems).mockResolvedValue({
    ...myPageResult(1),
    items: [
      {
        ...myPageResult(1).items[0]!,
        entry: null,
        entry_label: "tea",
        unavailable_reason: "archived"
      }
    ]
  });
  open(true);
  await screen.findByText("有不可用词条，移除或替换后可申请公开。");
  expect(screen.getByText("原因：已移入垃圾桶")).toBeVisible();
  expect(
    screen.getByText(/查看暂不可用的词条/).closest("details")
  ).toHaveAttribute("open");
  const button = screen.getByRole("button", { name: "申请公开" });
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(api.wordList.publish).not.toHaveBeenCalled();
});

it("waits for whole-list availability before enabling publication", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  let finish!: (value: {
    revision: number;
    available_count: number;
    unavailable_count: number;
  }) => void;
  vi.mocked(api.wordList.myAvailability).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  open(true);
  const button = await screen.findByRole("button", { name: "申请公开" });
  expect(button).toBeDisabled();
  expect(screen.getByText("正在检查词条可用性，请稍候。")).toBeVisible();
  await act(async () =>
    finish({ revision: 1, available_count: 51, unavailable_count: 0 })
  );
  await waitFor(() => expect(button).toBeEnabled());
});

it("keeps publication disabled when counts cannot be verified and enables it after retry", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.myAvailability)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({
      revision: 1,
      available_count: 51,
      unavailable_count: 0
    });
  open(true);
  await screen.findByText(
    "暂时无法确认词条是否全部可用，请在下方重试后再申请。"
  );
  expect(screen.getByRole("button", { name: "申请公开" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "申请公开" })).toBeEnabled()
  );
});

it("uses whole-list counts when unavailable entries are on another page or hidden by search", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 1,
    available_count: 50,
    unavailable_count: 1
  });
  vi.mocked(api.wordList.myItems).mockImplementation(async (_id, query) => {
    const result = myPageResult(query?.page ?? 1);
    return query?.page === 2
      ? {
          ...result,
          items: [
            {
              ...result.items[0]!,
              entry: null,
              entry_label: "tea",
              unavailable_reason: "archived"
            }
          ]
        }
      : result;
  });
  open(true);
  await screen.findByText(/有不可用词条/);
  expect(screen.getByRole("button", { name: "申请公开" })).toBeDisabled();
  expect(screen.queryByText("原因：已移入垃圾桶")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "加载更多词条以查看原因" })
  );
  expect(await screen.findByText("原因：已移入垃圾桶")).toBeVisible();
  fireEvent.change(screen.getByRole("searchbox", { name: "搜索词条" }), {
    target: { value: "apple" }
  });
  await waitFor(() =>
    expect(
      vi
        .mocked(api.wordList.myItems)
        .mock.calls.some(([, query]) => query?.q === "apple")
    ).toBe(true)
  );
  expect(screen.getByRole("button", { name: "申请公开" })).toBeDisabled();
  fireEvent.click(
    await screen.findByRole("button", { name: "清空搜索查看原因" })
  );
  expect(screen.getByRole("searchbox", { name: "搜索词条" })).toHaveValue("");
  expect(await screen.findByText("原因：已移入垃圾桶")).toBeVisible();
  expect(api.wordList.publish).not.toHaveBeenCalled();
});

it("blocks publication when availability belongs to a different wordlist revision", async () => {
  vi.mocked(api.wordList.myDetail).mockResolvedValue({
    ...list,
    state: "draft"
  });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 2,
    available_count: 51,
    unavailable_count: 0
  });
  open(true);
  await screen.findByRole("button", { name: "重新加载词表" });
  expect(screen.getByRole("button", { name: "申请公开" })).toBeDisabled();
});

it.each([false, true])(
  "自定义语音按阅读权限签名且英美都可播放 mine=%s",
  async (mine) => {
    const custom = {
      item_id: "custom",
      entry_id: null,
      custom_word: { word: " custom phrase ", definition: "释义" },
      entry: null,
      position: 0,
      private_note: "",
      note_revision: 1
    };
    const result = {
      revision: 1,
      pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 },
      items: [custom]
    };
    vi.mocked(api.wordList.items).mockResolvedValue(result);
    vi.mocked(api.wordList.myItems).mockResolvedValue(result);
    const status = {
      items: [
        {
          item_id: "custom",
          job_id: "job",
          word: "custom phrase",
          status: "ready" as const,
          locales: ["en-GB", "en-US"] as ("en-GB" | "en-US")[]
        }
      ]
    };
    vi.mocked(api.wordList.customAudio).mockResolvedValue(status);
    vi.mocked(api.wordList.myCustomAudio).mockResolvedValue(status);
    vi.mocked(api.auth.me).mockResolvedValue(
      profile({ cefr_level: "A1", english_variant: "AmE" })
    );
    const sign = mine
      ? api.wordList.myCustomAudioUrl
      : api.wordList.customAudioUrl;
    vi.mocked(sign).mockResolvedValue({
      url: "https://example.com/audio",
      expires_at: "2026-10-23T10:00:00Z",
      url_expires_in_seconds: 300
    });
    const play = vi.fn().mockResolvedValue(undefined);
    const pause = vi.fn();
    vi.stubGlobal(
      "Audio",
      class {
        play = play;
        pause = pause;
        onerror = null;
      }
    );
    const mounted = open(mine);
    await screen.findByRole("button", { name: "播放 custom phrase 美式语音" });
    expect(
      screen
        .getAllByRole("button", { name: /播放 custom phrase/ })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "播放  custom phrase  美式语音",
      "播放  custom phrase  英式语音"
    ]);
    expect(
      mine ? api.wordList.myCustomAudio : api.wordList.customAudio
    ).toHaveBeenCalledWith(
      "list",
      ["custom"],
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "播放 custom phrase 美式语音" })
    );
    await waitFor(() =>
      expect(sign).toHaveBeenCalledWith(
        "list",
        "custom",
        "en-US",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      )
    );
    fireEvent.click(
      screen.getByRole("button", { name: "播放 custom phrase 英式语音" })
    );
    await waitFor(() =>
      expect(sign).toHaveBeenCalledWith(
        "list",
        "custom",
        "en-GB",
        expect.anything()
      )
    );
    await waitFor(() => expect(play).toHaveBeenCalledTimes(2));
    const voice = speech();
    fireEvent.click(screen.getByRole("button", { name: "全文播放" }));
    await waitFor(() => expect(voice.speak).toHaveBeenCalledOnce());
    expect(pause).toHaveBeenCalledTimes(2);
    vi.mocked(sign).mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.click(
      screen.getByRole("button", { name: "播放 custom phrase 英式语音" })
    );
    const controller = vi.mocked(sign).mock.calls.at(-1)?.[3]?.signal;
    expect(controller?.aborted).toBe(false);
    fireEvent.click(
      within(screen.getByRole("region", { name: "全文播放" })).getByRole(
        "button",
        { name: "继续播放" }
      )
    );
    expect(controller?.aborted).toBe(true);
    mounted.unmount();
    expect(pause).toHaveBeenCalledTimes(2);
  }
);

it("自定义词在阅读页展示原释义，不把可读数量当作可练数量", async () => {
  vi.mocked(api.wordList.availability).mockResolvedValue({
    revision: 1,
    available_count: 1,
    unavailable_count: 0,
    custom_count: 1
  });
  vi.mocked(api.wordList.items).mockResolvedValue({
    revision: 1,
    pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 },
    items: [
      {
        item_id: "custom",
        entry_id: null,
        custom_word: { word: "custom phrase", definition: "独立的自定义释义" },
        entry: null,
        position: 0,
        author_note: "自定义词的注"
      }
    ]
  });
  open();
  expect(await screen.findByText("独立的自定义释义")).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "custom phrase" })
  ).toBeInTheDocument();
  expect(screen.getByText(/其中 1 个自定义词条$/)).toBeInTheDocument();
  expect(screen.getByText("注：自定义词的注")).toBeInTheDocument();
  expect(
    screen.queryByText("当前已加载的词条均不可用。")
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "简洁模式" }));
  expect(
    screen.getByRole("heading", { name: "custom phrase" }).closest("tr")!
      .children
  ).toHaveLength(3);
  expect(screen.getByText("独立的自定义释义")).toBeVisible();
  expect(screen.getByText("注：自定义词的注").closest("td")).toHaveAttribute(
    "colspan",
    "3"
  );
});

it("公开词表没有可练项时区分词表总数和可练数，不显示零分母", async () => {
  vi.mocked(api.wordList.get).mockResolvedValue({ ...list, item_count: 4 });
  openStats();
  expect(await screen.findByText("共 4 个词条，0 个可练")).toBeVisible();
  expect(screen.queryByText(/0 \/ 0/)).toBeNull();
  expect(screen.queryByText("正确率")).toBeNull();
  expect(await screen.findByText("apple")).toBeVisible();
  expect(screen.queryByText("暂无可练内容")).toBeNull();
});
it("公开词表只有部分词条可练时用整表可练数作分母", async () => {
  vi.mocked(api.wordList.get).mockResolvedValue({ ...list, item_count: 4 });
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [{ item_id: "entry", units: [{ definition: "苹果", results: [] }] }]
  });
  openStats();
  expect(await screen.findByText("共 4 个词条，1 个可练")).toBeVisible();
  expect(screen.getByText("0 / 1 个词")).toBeVisible();
  expect(screen.getByText("0 / 1 个词义")).toBeVisible();
});
it("只有独立跟读的词表保留作答统计，不显示零分母词义", async () => {
  vi.mocked(api.wordList.get).mockResolvedValue({ ...list, item_count: 1 });
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "entry",
        units: [],
        read_aloud: {
          question_type: "follow_along",
          answered: 1,
          graded: 1,
          correct: 1
        }
      }
    ]
  });
  openStats();
  expect(await screen.findByText("暂无可练词义")).toBeVisible();
  expect(screen.getByText("1 / 1 个词")).toBeVisible();
  expect(screen.queryByText("0 / 0 个词义")).toBeNull();
  expect(
    within(screen.getByRole("region", { name: "我的练习" })).getByText(
      "答对 1 / 1 题"
    )
  ).toBeVisible();
});
it("搜索和清空后保留展开的单词，未练词义只提示一次", async () => {
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "entry",
        units: [
          { definition: "苹果", results: [] },
          { definition: "苹果树", results: [] }
        ]
      }
    ]
  });
  openStats();
  const word = () => screen.getByText("apple").closest("details");
  fireEvent.click(await screen.findByText("apple"));
  await waitFor(() => expect(word()).toHaveAttribute("open"));
  const search = screen.getByLabelText("搜索词条");
  for (const value of ["apple", ""]) {
    fireEvent.change(search, { target: { value } });
    await screen.findByText("正在搜索…");
    await screen.findByText("apple");
    expect(word()).toHaveAttribute("open");
  }
  expect(screen.getByText("苹果")).toBeVisible();
  expect(screen.getByText("苹果树")).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "单词进度" })).getAllByText(
      "未练习"
    )
  ).toHaveLength(1);
});
it("keeps whole-list coverage separate from the visible page and shows meaning results", async () => {
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "entry",
        units: [
          {
            definition: "苹果",
            results: [
              { question_type: "spelling", answered: 3, graded: 3, correct: 2 }
            ]
          },
          { definition: "苹果树", results: [] }
        ]
      },
      { item_id: "second-entry", units: [{ definition: "香蕉", results: [] }] }
    ]
  });
  openStats();
  expect(await screen.findByText("33%")).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "我的练习" })).getByText("50%")
  ).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "我的练习" })).getByText("67%")
  ).toBeVisible();
  fireEvent.click(
    within(screen.getByRole("region", { name: "单词进度" })).getByText("apple")
  );
  expect(screen.getByText("苹果树")).toBeVisible();
  expect(screen.getByText("拼写")).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "单词进度" })).getByText("未练习")
  ).toBeVisible();
  act(() => useUserStore.setState({ user: null }));
  await waitFor(() =>
    expect(screen.queryByText("33%")).not.toBeInTheDocument()
  );
  expect(api.wordList.learningProgress).toHaveBeenCalledTimes(1);
});

it("weights accuracy by graded attempts and separates word-only practice from meanings", async () => {
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "entry",
        units: [{ definition: "苹果", results: [] }],
        read_aloud: {
          question_type: "follow_along",
          answered: 2,
          graded: 1,
          correct: 1
        }
      },
      {
        item_id: "second-entry",
        units: [
          {
            definition: "香蕉",
            results: [
              { question_type: "spelling", answered: 4, graded: 4, correct: 1 },
              {
                question_type: "translation",
                answered: 1,
                graded: 0,
                correct: 0
              }
            ]
          }
        ]
      }
    ]
  });
  openStats("owned");
  expect(await screen.findByText("40%")).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "我的练习" })).getByText("100%")
  ).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "我的练习" })).getByText("50%")
  ).toBeVisible();
  fireEvent.click(
    within(screen.getByRole("region", { name: "单词进度" })).getByText("apple")
  );
  expect(screen.getByText("跟读")).toBeVisible();
  expect(
    within(screen.getByRole("region", { name: "单词进度" })).getByText("未练习")
  ).toBeVisible();
});
it("keeps reading available when the progress endpoint is missing", async () => {
  vi.mocked(api.wordList.learningProgress).mockRejectedValue(
    new HttpError(404, "Not Found")
  );
  openStats();
  expect(await screen.findByText("当前无法查看此词表的学习数据")).toBeVisible();
  expect(screen.getByRole("link", { name: "返回词表" })).toBeVisible();
  expect(screen.queryByText("0%")).not.toBeInTheDocument();
});

it("hides stale progress when a search returns a newer wordlist revision and reloads it", async () => {
  vi.mocked(api.wordList.learningProgress)
    .mockResolvedValueOnce({
      revision: 1,
      items: [
        {
          item_id: "entry",
          units: [
            {
              definition: "苹果",
              results: [
                {
                  question_type: "spelling",
                  answered: 2,
                  graded: 2,
                  correct: 1
                }
              ]
            }
          ]
        }
      ]
    })
    .mockResolvedValue({
      revision: 2,
      items: [
        {
          item_id: "second-entry",
          units: [{ definition: "香蕉", results: [] }]
        }
      ]
    });
  openStats("owned");
  expect(
    await within(
      await screen.findByRole("region", { name: "我的练习" })
    ).findByText("答对 1 / 2 题")
  ).toBeVisible();
  vi.mocked(api.wordList.myItems).mockImplementation(async (_id, query) => ({
    ...myPageResult(query?.q === "banana" ? 2 : 1),
    revision: 2
  }));
  vi.mocked(api.wordList.myDetail).mockResolvedValue({ ...list, revision: 2 });
  vi.mocked(api.wordList.myAvailability).mockResolvedValue({
    revision: 2,
    available_count: 51,
    unavailable_count: 0
  });
  fireEvent.change(screen.getByLabelText("搜索词条"), {
    target: { value: "banana" }
  });
  await screen.findByRole("alert");
  expect(screen.queryByText("答对 1 / 2 题")).not.toBeInTheDocument();
  expect(screen.queryByText("暂无可练内容")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "重新加载词表" }));
  expect(await screen.findByText("暂无判定结果")).toBeVisible();
  expect(screen.getByLabelText("搜索词条")).toHaveValue("banana");
  expect(await screen.findByText("banana")).toBeVisible();
});

function speech() {
  const speak = vi.fn<(part: SpeechSynthesisUtterance) => void>(),
    cancel = vi.fn();
  const synth = new EventTarget();
  vi.stubGlobal(
    "speechSynthesis",
    Object.assign(synth, {
      speak,
      cancel,
      getVoices: () => [
        { lang: "en-US", localService: true },
        { lang: "en-GB", localService: true },
        { lang: "zh-CN", localService: true }
      ]
    })
  );
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(readonly text: string) {}
    }
  );
  return { speak, cancel, last: () => speak.mock.calls.at(-1)?.[0] };
}
it("朗读整表按偏好读取可见等级的中文释义，切词后旧回调不能推进", async () => {
  const voice = speech();
  const original = entry.pos[0]!.meanings[0]!;
  vi.mocked(api.wordList.items).mockImplementation(async (_, q) => {
    const data = pageResult(q?.page ?? 1);
    const word = data.items[0]!.entry;
    word.pos = [
      {
        ...entry.pos[0]!,
        meanings: [
          {
            ...original,
            definitions: [
              ...original.definitions,
              {
                ...original.definitions[0]!,
                id: "zh",
                definition_mode: "zh_definition",
                texts: [{ dialect: "common", content: rich("苹果") }]
              }
            ]
          }
        ]
      }
    ];
    return data;
  });
  const view = open();
  await screen.findByRole("heading", { name: "apple" });
  fireEvent.click(screen.getByRole("button", { name: "全文播放" }));
  await waitFor(() => expect(voice.last()?.text).toBe("apple"));
  expect(voice.last()!.voice?.lang).toBe("en-GB");
  const finished = voice.last()!;
  act(() => finished.onend?.call(finished, {} as SpeechSynthesisEvent));
  await waitFor(() => expect(voice.last()?.text).toBe("苹果"), {
    timeout: 1800
  });
  const late = voice.last()!.onend!;
  const active = voice.last()!;
  fireEvent.click(screen.getByRole("button", { name: "下一词" }));
  await waitFor(() => expect(voice.last()?.text).toBe("banana"));
  act(() => late.call(active, {} as SpeechSynthesisEvent));
  expect(voice.speak).toHaveBeenCalledTimes(3);
  expect(api.wordList.learningProgress).not.toHaveBeenCalled();
  expect(api.followAlong.entry).not.toHaveBeenCalled();
  view.unmount();
  expect(voice.cancel).toHaveBeenCalled();
});
it("搜索时播放仍从整表首词开始，账号切换后清空私有播放队列", async () => {
  const voice = speech();
  vi.mocked(api.wordList.myItems).mockImplementation(async (_, q) =>
    myPageResult(q?.q ? 2 : 1)
  );
  open(true);
  await screen.findByRole("heading", { name: "apple" });
  fireEvent.change(screen.getByLabelText("搜索词条"), {
    target: { value: "ban" }
  });
  await screen.findByRole("heading", { name: "banana" });
  fireEvent.click(screen.getByRole("button", { name: "全文播放" }));
  await waitFor(() => expect(voice.last()?.text).toBe("apple"));
  expect(api.wordList.items).not.toHaveBeenCalled();
  act(() => useUserStore.setState({ user: user("other") }));
  expect(voice.cancel).toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "下一词" })).toBeNull();
});
it("切换阅读模式并筛选后仍可定位到整表后续页的当前词", async () => {
  speech();
  vi.mocked(api.wordList.items).mockImplementation(async (_, q) =>
    pageResult(q?.q ? 2 : (q?.page ?? 1))
  );
  open();
  await screen.findByRole("heading", { name: "apple" });
  fireEvent.click(screen.getByRole("button", { name: "完整模式" }));
  await screen.findByRole("table", { name: "完整模式词条列表" });
  fireEvent.click(screen.getByRole("button", { name: "全文播放" }));
  await screen.findByRole("button", { name: "定位到 apple" });
  fireEvent.click(screen.getByRole("button", { name: "下一词" }));
  await screen.findByRole("button", { name: "定位到 banana" });
  const player = within(screen.getByRole("region", { name: "全文播放" }));
  fireEvent.click(player.getByRole("button", { name: "暂停播放" }));

  fireEvent.click(screen.getByRole("button", { name: "标准模式" }));
  await screen.findByRole("table", { name: "标准模式词条列表" });
  expect(screen.queryByRole("heading", { name: "banana" })).toBeNull();
  const search = screen.getByRole("searchbox", { name: "搜索词条" });
  fireEvent.change(search, { target: { value: "banana" } });
  await screen.findByRole("heading", { name: "banana" });

  fireEvent.click(player.getByRole("button", { name: "定位到 banana" }));
  expect(search).toHaveValue("");
  await screen.findByRole("heading", { name: "apple" });
  expect(screen.getByRole("heading", { name: "banana" })).toBeVisible();
});

it("没有本地语音时不把私密词表交给远程语音", async () => {
  const voice = speech();
  vi.spyOn(window.speechSynthesis, "getVoices").mockReturnValue([
    { lang: "en-GB", localService: false } as SpeechSynthesisVoice
  ]);
  open(true);
  await screen.findByRole("heading", { name: "apple" });
  fireEvent.click(screen.getByRole("button", { name: "全文播放" }));
  expect(await screen.findByText(/本地英语语音/)).toBeVisible();
  expect(voice.speak).not.toHaveBeenCalled();
});

it("转屏后只在搜索框被遮挡且仍聚焦时修正滚动", async () => {
  const scroll = vi.fn();
  vi.stubGlobal("scrollBy", scroll);
  vi.stubGlobal("visualViewport", undefined);
  open();
  const input = await screen.findByLabelText("搜索词条");
  input.focus();
  vi.spyOn(input, "getBoundingClientRect").mockReturnValue({
    top: window.innerHeight + 30,
    bottom: window.innerHeight + 70,
    height: 40
  } as DOMRect);
  fireEvent(window, new Event("resize"));
  await waitFor(() =>
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 78 }))
  );
  expect(input).toHaveFocus();
  input.blur();
  fireEvent(window, new Event("resize"));
  await act(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  );
  expect(scroll).toHaveBeenCalledTimes(1);
});
it("进度明细跨接口页加载时不会漏词", async () => {
  vi.mocked(api.wordList.items).mockImplementation(async (_, q) => {
    const result = pageResult(q?.page ?? 1);
    const start = q?.page === 2 ? 5 : 0;
    return {
      ...result,
      items: Array.from({ length: 5 }, (_, j) => ({
        ...result.items[0]!,
        position: start + j,
        entry_id: String(start + j),
        entry: { ...entry, label: "word" + (start + j) }
      }))
    };
  });
  openStats();
  fireEvent.click(await screen.findByRole("button", { name: "加载更多单词" }));
  const panel = within(screen.getByRole("region", { name: "词表内容" }));
  expect(await panel.findByText("word4")).toBeVisible();
  expect(await panel.findByText("word5")).toBeVisible();
  expect(panel.getByText("word7")).toBeVisible();
});

it("再次进入时读回最新作答，不沿用一分钟内的进度快照", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 60000 } }
  });
  const page = openStats(undefined, client);
  await screen.findByText("共 51 个词条，0 个可练");
  page.unmount();
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "entry",
        units: [
          {
            definition: "苹果",
            results: [
              { question_type: "spelling", answered: 1, graded: 1, correct: 1 }
            ]
          }
        ]
      }
    ]
  });
  openStats(undefined, client);
  expect(
    await within(
      await screen.findByRole("region", { name: "我的练习" })
    ).findByText("答对 1 / 1 题")
  ).toBeVisible();
});
it("完整模式播放时将屏外释义移至固定英文列旁，手动浏览后可点词恢复", async () => {
  speech();
  open();
  fireEvent.click(await screen.findByRole("button", { name: "完整模式" }));
  const region = await screen.findByRole("region", { name: "词条列表" });
  const word = screen.getByRole("heading", { name: "apple" }).closest("td")!;
  const definition = screen.getByText("A1-UK").closest("td")!;
  const bounds = (left: number, width: number) =>
    ({
      left,
      right: left + width,
      width,
      height: 45,
      top: 140,
      bottom: 185
    }) as DOMRect;
  vi.spyOn(region, "getBoundingClientRect").mockReturnValue(bounds(16, 343));
  vi.spyOn(word, "getBoundingClientRect").mockReturnValue(bounds(16, 104));
  vi.spyOn(definition, "getBoundingClientRect").mockReturnValue(
    bounds(547, 239)
  );
  fireEvent.click(screen.getByRole("button", { name: "全文播放" }));
  await waitFor(() => expect(region.scrollLeft).toBe(427));
  fireEvent.touchMove(region);
  region.scrollLeft = 0;
  fireEvent.click(screen.getByRole("button", { name: "定位到 apple" }));
  await waitFor(() => expect(region.scrollLeft).toBe(427));
});

it("从学习数据返回恢复词面搜索", async () => {
  const reader = open(true, 0, "zh-Hans", true);
  const input = await screen.findByRole("searchbox");
  fireEvent.change(input, { target: { value: "apple" } });
  const progress = await screen.findByRole("link", { name: "学习数据" });
  progress.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(progress);
  reader.unmount();
  reader.reopen();
  expect(await screen.findByRole("searchbox")).toHaveValue("apple");
});

it("只在成功读取个人词表内容后按账号和来源记录最近词表 ID", async () => {
  const reader = open(true, 0, "zh-Hans", true);
  await screen.findByRole("heading", { name: "apple" });
  await waitFor(() =>
    expect(
      reader.client.getQueryData([
        "wordlists",
        "user",
        "owner",
        "recent",
        "owned"
      ])
    ).toBe("list")
  );
  expect(
    reader.client.getQueryData([
      "wordlists",
      "user",
      "owner",
      "recent",
      "favorites"
    ])
  ).toBeUndefined();
});

it("手机教师的自建词表直接显示添加到班级，明确做题切换身份", async () => {
  mobileViewport();
  identity.identity = "teacher";
  open(true, 0, "zh-Hans", true);
  expect(
    await screen.findByRole("button", { name: "添加到班级" })
  ).toBeEnabled();
  expect(screen.getByRole("link", { name: "切换到学习并做题" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "学习数据" })).toBeNull();
});
it("练习状态筛选排除未纳入的词，不改动整表统计", async () => {
  vi.mocked(api.wordList.learningProgress).mockResolvedValue({
    revision: 1,
    items: [
      {
        item_id: "entry",
        units: [
          {
            definition: "苹果",
            results: [
              { question_type: "spelling", answered: 1, graded: 1, correct: 1 }
            ]
          }
        ]
      },
      { item_id: "second-entry", units: [] }
    ]
  });
  openStats();
  fireEvent.click(await screen.findByRole("button", { name: "加载更多单词" }));
  await screen.findByText("banana");
  fireEvent.click(screen.getByRole("button", { name: "未练习" }));
  expect(screen.queryByText("apple")).toBeNull();
  expect(screen.getByText("banana")).toBeVisible();
  expect(screen.getByText("1 / 2 个词")).toBeVisible();
});
it("收藏词表直练携带来源而不改变公开读取权限", async () => {
  open(false, 0, "zh-Hans", true);
  const url = new URL(
    (await screen.findByRole("link", { name: "开始做题" })).getAttribute(
      "href"
    )!,
    window.location.origin
  );
  expect(url.searchParams.get("source")).toBe("public");
  expect(url.searchParams.get("space")).toBe("favorites");
});

it("桌面收藏预览只取公开的首四项，教师不加载个人进度", async () => {
  const { RecentWordlist } = await import("./RecentWordlist");
  identity.identity = "teacher";
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InterfaceI18nProvider locale="zh-Hans">
        <RecentWordlist
          item={{
            wordlist: list,
            wordlist_id: list.id,
            id: "node",
            parent_id: null,
            name: "收藏备注",
            revision: 1,
            trashed_at: null,
            path: []
          }}
          space="favorites"
          userId="owner"
          href="/account/wordlists?space=favorites&wordlist=list"
        />
      </InterfaceI18nProvider>
    </QueryClientProvider>
  );
  expect(await screen.findByText("apple")).toBeVisible();
  expect(api.wordList.items).toHaveBeenCalledWith(
    "list",
    expect.objectContaining({ page: 1, page_size: 4 }),
    expect.anything()
  );
  expect(api.wordList.myItems).not.toHaveBeenCalled();
  expect(api.wordList.learningProgress).not.toHaveBeenCalled();
});

it.each(["个人", "公开", "学习数据"])(
  "%s词表搜索按字符限制请求长度",
  async (mode) => {
    const mine = mode === "个人";
    if (mode === "学习数据") openStats();
    else open(mine);
    const input = await screen.findByLabelText("搜索词条");
    const q = "词".repeat(99) + "𠮷";
    fireEvent.change(input, { target: { value: q + "字" } });
    expect(input).toHaveValue(q);
    await waitFor(() =>
      expect(
        mine ? api.wordList.myItems : api.wordList.items
      ).toHaveBeenLastCalledWith(
        "list",
        expect.objectContaining({ q }),
        expect.anything()
      )
    );
  }
);
