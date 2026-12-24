import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DictionaryEntry } from "@tsz/types";
import { HttpError } from "@tsz/api-client";
import { Dictionary } from "./Dictionary";
import { readHistory, writeHistory } from "./history";
import { DictionaryDetail } from "./DictionaryDetail";

const { suggest, lookup, feedback, search, get, me, push, testSite } =
  vi.hoisted(() => ({
    suggest: vi.fn(),
    lookup: vi.fn(),
    feedback: vi.fn(),
    search: vi.fn(),
    get: vi.fn(),
    me: vi.fn(),
    push: vi.fn(),
    testSite: vi.fn()
  }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/stores/user", () => ({
  useUserStore: (select: (s: unknown) => unknown) =>
    select({ user: { id: "dictionary-user" } })
}));
vi.mock("@/lib/request", () => ({
  api: { dictionary: { suggest, lookup, feedback, search, get }, auth: { me } }
}));
vi.mock("@/lib/site", () => ({ isTestSite: testSite }));

function observeEnd() {
  let intersect: (() => void) | undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe() {
        intersect = () =>
          this.callback(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          );
      }
      disconnect() {
        intersect = undefined;
      }
    }
  );
  return () =>
    act(() => {
      intersect?.();
    });
}
function response(label: string) {
  return {
    items: [
      { content: { entry_id: label, label, pos: [] }, audio: [], examples: [] }
    ],
    pagination: { page: 1, page_size: 20, total: 1, total_pages: 1 }
  };
}
function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.resetAllMocks();
  testSite.mockReturnValue(false);
  localStorage.clear();
  me.mockResolvedValue({
    learning_settings: { cefr_level: "B1", english_variant: "BrE" }
  });
  suggest.mockResolvedValue({ items: [] });
  lookup.mockRejectedValue(new HttpError(404, "unsupported"));
  search.mockResolvedValue(response("apple"));
});
afterEach(() => vi.unstubAllGlobals());
describe("词典页面", () => {
  it("触底失败仍保留首批，重试只追加下一批，末尾停止请求", async () => {
    const reachEnd = observeEnd();
    const user = userEvent.setup();
    const pagination = { page: 1, page_size: 1, total: 2, total_pages: 2 };
    search
      .mockResolvedValueOnce({ ...response("stage"), pagination })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        ...response("storage"),
        pagination: { ...pagination, page: 2 }
      });
    render(<Dictionary query="age" />, { wrapper });
    const first = await screen.findByRole("link", {
      name: /stage，查看词条详情/
    });
    expect(get).not.toHaveBeenCalled();
    reachEnd();
    await screen.findByRole("alert");
    expect(first).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "重试" }));
    expect(
      await screen.findByRole("link", { name: /storage，查看词条详情/ })
    ).toHaveAttribute(
      "href",
      expect.stringContaining("/dictionary/storage?q=age")
    );
    expect(first).toBeInTheDocument();
    reachEnd();
    expect(search.mock.calls.map(([, page]) => page)).toEqual([1, 2, 2]);
  });

  it("窄屏返回时若查询缓存已回收，补回之前加载的页后恢复位置", async () => {
    const reachEnd = observeEnd();
    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: 0, retry: false } }
    });
    const renderList = () =>
      render(
        <QueryClientProvider client={client}>
          <Dictionary query="age" />
        </QueryClientProvider>
      );
    search.mockImplementation((_q, page) =>
      Promise.resolve({
        ...response(page === 1 ? "stage" : "storage"),
        pagination: { page, page_size: 1, total: 2, total_pages: 2 }
      })
    );
    vi.stubGlobal("scrollY", 950);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    const view = renderList();
    await screen.findByRole("link", { name: /stage，查看词条详情/ });
    reachEnd();
    const link = await screen.findByRole("link", {
      name: /storage，查看词条详情/
    });
    link.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(link);
    view.unmount();
    await waitFor(() =>
      expect(
        client.getQueryData([
          "dictionary",
          "dictionary-user",
          "search",
          "age",
          1
        ])
      ).toBeUndefined()
    );
    vi.stubGlobal("scrollY", 0);
    renderList();
    await screen.findByRole("link", { name: /storage，查看词条详情/ });
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 950));
    expect(search.mock.calls.map(([, page]) => page)).toEqual([1, 2, 1, 2]);
  });

  it("旧浏览器前进到同一详情后再返回，仍能恢复原列表位置", async () => {
    vi.stubGlobal("navigation", undefined);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    vi.stubGlobal("scrollY", 640);
    search.mockResolvedValue(response("storage"));
    get.mockResolvedValue(response("storage").items[0]);
    const show = (detail: boolean) =>
      render(
        <QueryClientProvider client={client}>
          {detail ? (
            <DictionaryDetail id="storage" back="/dictionary?q=age&page=1" />
          ) : (
            <Dictionary query="age" />
          )}
        </QueryClientProvider>
      );
    const originalState = window.history.state;
    try {
      const list = show(false);
      const link = await screen.findByRole("link", {
        name: /storage，查看词条详情/
      });
      link.addEventListener("click", (e) => e.preventDefault());
      await userEvent.click(link);
      list.unmount();
      let detailState = null;
      for (const attempt of [1, 2]) {
        window.history.replaceState(detailState, "");
        const detail = show(true);
        await screen.findByRole("heading", { name: "storage" });
        detailState = window.history.state;
        detail.unmount();
        window.history.replaceState(originalState, "");
        const results = show(false);
        await waitFor(() => expect(scrollTo).toHaveBeenCalledTimes(attempt));
        expect(scrollTo).toHaveBeenLastCalledWith(0, 640);
        results.unmount();
      }
    } finally {
      window.history.replaceState(originalState, "");
    }
  });

  it("后台刷新失败保留已加载的词条，重试成功后更新结果", async () => {
    const user = userEvent.setup();
    search
      .mockResolvedValueOnce(response("stage"))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(response("storage"));
    render(<Dictionary query="age" />, { wrapper });
    const row = await screen.findByRole("link", {
      name: /stage，查看词条详情/
    });
    await user.click(screen.getByRole("button", { name: "查询" }));
    await screen.findByRole("alert");
    expect(row).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "重新查询" }));
    expect(
      await screen.findByRole("link", { name: /storage，查看词条详情/ })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("旧接口宽屏只展示完整匹配的第一条详情，换词不跳页，取消迟到的详情请求", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }));
    const user = userEvent.setup();
    search.mockResolvedValueOnce({
      ...response("stage"),
      items: [...response("stage").items, ...response("storage").items]
    });
    let signal: AbortSignal | undefined;
    get
      .mockImplementationOnce((_id, options) => {
        signal = options.signal;
        return new Promise(() => {});
      })
      .mockResolvedValueOnce(response("storage").items[0]);
    render(<Dictionary query="stage" />, { wrapper });
    const first = await screen.findByRole("link", {
      name: /stage，查看词条详情/
    });
    expect(first).toHaveAttribute("aria-current", "true");
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "stage",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      )
    );
    await user.click(
      screen.getByRole("link", { name: /storage，查看词条详情/ })
    );
    expect(
      await screen.findByRole("heading", { name: "storage" })
    ).toBeInTheDocument();
    expect(signal?.aborted).toBe(true);
    expect(first).not.toHaveAttribute("aria-current", "true");
    expect(push).not.toHaveBeenCalled();
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("当前口音有可用的词条音频时不同时输出静音图标", async () => {
    get.mockResolvedValueOnce({
      content: {
        entry_id: "stage",
        label: "stage",
        pos: [
          {
            pos_id: "noun",
            pos: "noun",
            grammar_structures: [],
            meanings: [],
            forms: [
              {
                form_type: "base",
                variants: [
                  {
                    id: "base",
                    spelling: "stage",
                    dialect: "uk",
                    pronunciations: []
                  }
                ]
              }
            ]
          }
        ]
      },
      audio: [
        {
          target_id: "base",
          asset_id: "voice",
          locale: "en-GB",
          source_dialect: "uk"
        }
      ],
      examples: []
    });
    render(<DictionaryDetail id="stage" />, { wrapper });
    expect(
      await screen.findByRole("button", { name: /播放 stage 拼写/ })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "当前口音暂无正式音频" })
    ).toBeNull();
  });

  it("独立详情保留音标和例句，只提示一次缺音频，不渲染空译文", async () => {
    testSite.mockReturnValue(true);
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "en-US", localService: true }],
      speak,
      cancel
    });
    class MockUtterance {
      text: string;
      voice: SpeechSynthesisVoice | null = null;
      lang = "";
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    const common = (text: string) => [
      { dialect: "common", content: { version: 2, text, annotations: [] } }
    ];
    get.mockResolvedValueOnce({
      content: {
        entry_id: "storage",
        label: "storage",
        pos: [
          {
            pos_id: "noun",
            pos: "noun",
            grammar_structures: [],
            forms: [
              {
                form_type: "base",
                variants: [
                  {
                    id: "base",
                    spelling: "storage",
                    dialect: "common",
                    pronunciations: [{ id: "ipa", dict_phonetic: "ˈstɔːrɪdʒ" }]
                  }
                ]
              }
            ],
            meanings: [
              {
                id: "meaning",
                definitions: [
                  {
                    id: "def",
                    level: "B1",
                    definition_mode: "zh_definition",
                    texts: common("储存")
                  }
                ]
              }
            ]
          }
        ]
      },
      audio: [],
      examples: [
        {
          id: "example",
          meaning_id: "meaning",
          texts: common("We need more storage space."),
          translation: { version: 2, text: "", annotations: [] }
        }
      ]
    });
    render(<DictionaryDetail id="storage" />, { wrapper });
    expect(await screen.findByText("储存")).toBeInTheDocument();
    expect(screen.getByText(/ˈstɔːrɪdʒ/)).toBeInTheDocument();
    expect(document.body).toHaveTextContent("We need more storage space.");
    expect(
      screen.getByText("storage", { selector: "[data-level=core]" })
    ).toBeInTheDocument();
    expect(screen.queryByText("当前口音暂无正式音频")).toBeNull();
    expect(
      screen.queryByRole("img", { name: "当前口音暂无正式音频" })
    ).toBeNull();
    const browserVoiceButtons = screen.getAllByRole("button", {
      name: "用浏览器朗读 storage"
    });
    expect(browserVoiceButtons).toHaveLength(2);
    await userEvent.click(browserVoiceButtons[0]!);
    expect(speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: "storage", lang: "en-US" })
    );
    expect(screen.queryByText("未填写")).toBeNull();
  });

  it("搜索结果中的粗体释义使用释义用途，语法结构保持正文用途", async () => {
    const bold = (text: string) => ({
      version: 2 as const,
      text,
      annotations: [{ type: "bold" as const, start: 0, end: text.length }]
    });
    const item: DictionaryEntry = {
      content: {
        entry_id: "harbour",
        publication_id: "publication",
        label: "harbour",
        kind: "word",
        pos: [
          {
            pos_id: "noun",
            pos: "noun",
            grammar_structures: [
              {
                id: "grammar",
                variants: [{ dialect: "common", content: bold("a harbour") }]
              }
            ],
            meanings: [
              {
                id: "meaning",
                sub_pos: "N-COUNT",
                level: "A1",
                definitions: [
                  {
                    id: "definition",
                    definition_mode: "en_definition",
                    level: "A1",
                    grammar_structure_id: "grammar",
                    texts: [
                      {
                        dialect: "common",
                        content: bold("A place for ships.")
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      },
      audio: [],
      examples: []
    };
    search.mockResolvedValue({ ...response("harbour"), items: [item] });
    render(<Dictionary query="harbour" />, { wrapper });
    const definition = await screen.findByText("A place for ships.");
    expect(definition).toHaveClass("tsz-ve-bold");
    expect(definition.closest("[data-text-role]")).toHaveAttribute(
      "data-text-role",
      "definition"
    );
    const grammar = screen.getByText("a harbour");
    expect(grammar).toHaveClass("tsz-ve-bold");
    expect(grammar.closest("[data-text-role]")).toHaveAttribute(
      "data-text-role",
      "body"
    );
  });
  it("清空输入和 Escape 不触发查询，清空后焦点仍在搜索框", async () => {
    const user = userEvent.setup();
    render(<Dictionary />, { wrapper });
    const input = screen.getByRole("combobox", { name: "查找英文词条" });
    await user.type(input, "apple");
    await user.click(screen.getByRole("button", { name: "清除搜索" }));
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    await user.type(input, "pear{Escape}");
    expect(input).toHaveValue("");
    expect(push).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
  });
  it.each([1, 2])("从第 %i 页按回车重查时搜索框失焦", async (page) => {
    const user = userEvent.setup();
    render(<Dictionary query="age" page={page} />, { wrapper });
    const input = screen.getByRole("combobox", { name: "查找英文词条" });
    await user.click(input);
    expect(input).toHaveFocus();
    await user.keyboard("{Enter}");
    if (page === 2) expect(push).toHaveBeenCalledWith("/dictionary?q=age");
    else await waitFor(() => expect(search).toHaveBeenCalledTimes(2));
    expect(input).not.toHaveFocus();
  });
  it("显示本地历史，重查及删除互不混淆，空输入不发请求", async () => {
    writeHistory("dictionary-user", ["apple", "pear"]);
    const user = userEvent.setup();
    render(<Dictionary />, { wrapper });
    await user.click(await screen.findByRole("button", { name: "apple" }));
    expect(push).toHaveBeenCalledWith("/dictionary?q=apple");
    push.mockClear();
    await user.click(screen.getByRole("button", { name: "清除搜索" }));
    await user.click(screen.getByRole("button", { name: "删除历史 pear" }));
    expect(readHistory("dictionary-user")).toEqual(["apple"]);
    expect(
      screen.queryByRole("button", { name: "pear" })
    ).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    const input = screen.getByRole("combobox", { name: "查找英文词条" });
    await user.type(input, "{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("请输入");
    expect(input).toHaveFocus();
    expect(push).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
  });
  it("删除当前查询历史后，重新打开页面也不会重新写回", async () => {
    writeHistory("dictionary-user", ["apple"]);
    const user = userEvent.setup();
    const view = render(<Dictionary query="apple" />, { wrapper });
    await user.click(screen.getByRole("button", { name: "清除搜索" }));
    await user.click(
      await screen.findByRole("button", { name: "删除历史 apple" })
    );
    view.unmount();
    render(<Dictionary query="apple" />, { wrapper });
    await screen.findByRole("link", { name: /apple，查看词条详情/ });
    expect(readHistory("dictionary-user")).toEqual([]);
    expect(
      screen.queryByRole("button", { name: "删除历史 apple" })
    ).not.toBeInTheDocument();
  });
  it("查询切换时取消旧请求且不展示晚到的旧结果", async () => {
    let oldResolve!: (value: unknown) => void;
    let oldSignal: AbortSignal | undefined;
    search.mockImplementation(
      (q: string, _page: number, opts: { signal: AbortSignal }) => {
        if (q === "apple") {
          oldSignal = opts.signal;
          return new Promise((resolve) => {
            oldResolve = resolve;
          });
        }
        return Promise.resolve(response("pear"));
      }
    );
    const view = render(<Dictionary query="apple" />, { wrapper });
    await waitFor(() => expect(search).toHaveBeenCalled());
    view.rerender(<Dictionary query="pear" />);
    expect(
      await screen.findByRole("link", { name: /pear，查看词条详情/ })
    ).toHaveAttribute("href", expect.stringContaining("/dictionary/pear?"));
    expect(oldSignal?.aborted).toBe(true);
    await act(async () => {
      oldResolve(response("apple"));
    });
    expect(
      screen.queryByRole("link", { name: /apple，查看词条详情/ })
    ).not.toBeInTheDocument();
  });
  it("请求失败有重试，重试后显示结果", async () => {
    search.mockRejectedValueOnce(new Error("offline"));
    const user = userEvent.setup();
    render(<Dictionary query="apple" />, { wrapper });
    expect(await screen.findByRole("alert")).toHaveTextContent("查询暂时失败");
    await user.click(screen.getByRole("button", { name: "重新查询" }));
    expect(
      await screen.findByRole("link", { name: /apple，查看词条详情/ })
    ).toBeInTheDocument();
  });
});
function candidate(headword: string, surface = headword) {
  return {
    entry_id: headword,
    headword,
    publication_id: "p",
    kind: "word",
    matches: [
      {
        kind: surface === headword ? "headword" : "inflection",
        surface,
        form_type: "past_tense",
        meaning_ids: ["s"]
      }
    ],
    meanings: [
      {
        meaning_id: "s",
        pos: "verb",
        pos_id: "p",
        gloss: headword === "see" ? "看见" : "锯开",
        level: "A1"
      }
    ]
  };
}
const emptyLookup = {
  outcome: "empty",
  exact_groups: [],
  related: [],
  has_related: false,
  suggestions: [],
  pagination: { page: 1, page_size: 20, has_more: false },
  index_version: "v1"
};
function wideScreen() {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
}
describe("按匹配来源查词", () => {
  it("仅包含 eat 的 beat 不会被当作答案或自动打开，主动展开后才能选", async () => {
    wideScreen();
    lookup
      .mockResolvedValueOnce({
        ...emptyLookup,
        outcome: "related_only",
        has_related: true
      })
      .mockResolvedValueOnce({
        ...emptyLookup,
        outcome: "related_only",
        has_related: true,
        related: [candidate("beat")]
      });
    render(<Dictionary query="eat" />, { wrapper });
    expect(await screen.findByText(/暂未收录.*eat/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /beat/ })).toBeNull();
    expect(lookup).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: /包含这些字母/ }));
    expect(
      await screen.findByRole("link", { name: /beat/ })
    ).toBeInTheDocument();
    expect(lookup).toHaveBeenLastCalledWith(
      expect.objectContaining({ group: "contains", page: 1 }),
      expect.anything()
    );
    expect(get).not.toHaveBeenCalled();
  });
  it("旧接口的仅部分匹配不自动请求详情", async () => {
    wideScreen();
    search.mockResolvedValue(response("beat"));
    render(<Dictionary query="eat" />, { wrapper });
    await screen.findByRole("link", { name: /beat/ });
    expect(get).not.toHaveBeenCalled();
  });
  it("saw 的独立词条与过去式同时可达，等待学生选词", async () => {
    wideScreen();
    lookup.mockResolvedValue({
      ...emptyLookup,
      outcome: "ambiguous",
      exact_groups: [candidate("saw"), candidate("see", "saw")]
    });
    get.mockResolvedValue(response("see").items[0]);
    render(<Dictionary query="saw" />, { wrapper });
    await screen.findByText("看见");
    expect(screen.getByText("锯开")).toBeInTheDocument();
    expect(screen.getByText(/过去式/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("link", { name: /see/ }));
    await screen.findByRole("heading", { name: "see" });
  });
  it("纠错候选由学生主动重查，未确认不写入历史", async () => {
    lookup.mockResolvedValue({
      ...emptyLookup,
      outcome: "suggested",
      suggestions: [{ kind: "correction", candidate: candidate("friend") }]
    });
    render(<Dictionary query="freind" />, { wrapper });
    const suggestion = await screen.findByRole("button", { name: /friend/ });
    expect(push).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    await userEvent.click(suggestion);
    expect(push).toHaveBeenCalledWith("/dictionary?q=friend");
  });
  it("无结果须明确确认后提交报缺，中文不作为缺词上报", async () => {
    lookup.mockResolvedValue(emptyLookup);
    feedback.mockResolvedValue({ receipt_id: "id" });
    const view = render(<Dictionary query="apple" />, { wrapper });
    await userEvent.click(
      await screen.findByRole("button", { name: "申请补词" })
    );
    expect(feedback).not.toHaveBeenCalled();
    await userEvent.click(
      await screen.findByRole("button", { name: "确认提交" })
    );
    await screen.findByText(/已收到/);
    expect(feedback).toHaveBeenCalledWith({
      category: "missing_word",
      term: "apple",
      idempotency_key: expect.any(String)
    });
    lookup.mockResolvedValue({ ...emptyLookup, outcome: "unsupported" });
    view.rerender(<Dictionary query="银行" />);
    await screen.findByText(/目前支持英文单词和短语/);
    expect(screen.queryByRole("button", { name: "申请补词" })).toBeNull();
  });
  it("临时错误不降级，清空本机历史不触发查词", async () => {
    lookup.mockRejectedValue(new HttpError(503, "offline"));
    writeHistory("dictionary-user", ["apple", "other"]);
    render(<Dictionary query="foo" />, { wrapper });
    await screen.findByRole("alert");
    expect(search).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "清除搜索" }));
    await userEvent.click(screen.getByRole("button", { name: "清空本机记录" }));
    expect(readHistory("dictionary-user")).toEqual([]);
    expect(screen.queryByRole("button", { name: "apple" })).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});
it("按词形适用范围优先展示目标词义，反馈定位到发布版，旧链接版本变化有提醒", async () => {
  const text = (value: string) => [
    { dialect: "common", content: { version: 2, text: value, annotations: [] } }
  ];
  const meaning = (id: string, value: string) => ({
    id,
    level: "A1",
    definitions: [
      {
        id: id + "d",
        definition_mode: "zh_definition",
        texts: text(value),
        level: "A1"
      }
    ]
  });
  get.mockResolvedValue({
    content: {
      entry_id: "go",
      publication_id: "p2",
      kind: "word",
      label: "go",
      pos: [
        {
          pos: "verb",
          pos_id: "v",
          grammar_structures: [],
          forms: [
            {
              id: "f",
              form_type: "past_tense",
              label: "过去式",
              meaning_ids: ["move"],
              variants: [
                {
                  id: "fv",
                  dialect: "common",
                  spelling: "went",
                  pronunciations: []
                }
              ]
            }
          ],
          meanings: [meaning("state", "变成"), meaning("move", "去，前往")]
        }
      ]
    },
    audio: [],
    examples: []
  });
  render(<DictionaryDetail id="go" query="went!" expectedPublication="p1" />, {
    wrapper
  });
  await screen.findByText(/词条已更新/);
  expect(
    screen
      .getByText("去，前往")
      .compareDocumentPosition(screen.getByText("变成")) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
  expect(screen.getByText("went")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "加入词表" })).toHaveLength(2);
  await userEvent.click(
    screen.getAllByRole("button", { name: "报告问题" })[0]!
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "确认提交" })
  );
  expect(feedback).toHaveBeenCalledWith(
    expect.objectContaining({
      entry_id: "go",
      publication_id: "p2",
      target_id: "move",
      category: "definition"
    })
  );
});
it("可定位第二条例句并在版本失效后刷新，不误报同一词义第一句", async () => {
  const text = (value: string) => [
    { dialect: "common", content: { version: 2, text: value, annotations: [] } }
  ];
  const item = {
    content: {
      entry_id: "go",
      publication_id: "p",
      label: "go",
      kind: "word",
      pos: [
        {
          pos: "verb",
          pos_id: "v",
          grammar_structures: [],
          meanings: [
            {
              id: "s",
              level: "A1",
              definitions: [
                {
                  id: "d",
                  level: "A1",
                  definition_mode: "zh_definition",
                  texts: text("去")
                }
              ]
            }
          ]
        }
      ]
    },
    audio: [],
    examples: ["I go.", "We went."].map((str, i) => ({
      id: "example" + i,
      meaning_id: "s",
      texts: text(str),
      translation: { version: 2, text: "", annotations: [] }
    }))
  };
  get.mockResolvedValue(item);
  feedback.mockRejectedValueOnce(new HttpError(409, "expired"));
  render(<DictionaryDetail id="go" />, { wrapper });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "报告问题" }));
  await user.click(screen.getByRole("radio", { name: "例句有误" }));
  await user.click(screen.getByRole("radio", { name: "We went." }));
  await user.click(await screen.findByRole("button", { name: "确认提交" }));
  expect(feedback).toHaveBeenCalledWith(
    expect.objectContaining({ category: "example", target_id: "example1" })
  );
  await user.click(await screen.findByRole("button", { name: "刷新词条" }));
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  expect(feedback).toHaveBeenCalledTimes(1);
});
it("窄屏唯一准确命中显示同版目标义例句，保留详情入口", async () => {
  const hit = candidate("see", "saw");
  lookup.mockResolvedValue({
    ...emptyLookup,
    outcome: "exact",
    exact_groups: [hit]
  });
  get.mockResolvedValue({
    content: { ...response("see").items[0]!.content, publication_id: "p" },
    audio: [],
    examples: [
      {
        meaning_id: "other",
        id: "other",
        texts: [
          {
            dialect: "common",
            content: { version: 2, text: "Unrelated.", annotations: [] }
          }
        ],
        translation: { version: 2, text: "", annotations: [] }
      },
      {
        meaning_id: "s",
        id: "base",
        texts: [
          {
            dialect: "common",
            content: { version: 2, text: "I see a bird.", annotations: [] }
          }
        ],
        translation: { version: 2, text: "我看见一只鸟。", annotations: [] }
      },
      {
        meaning_id: "s",
        id: "example",
        texts: [
          {
            dialect: "common",
            content: { version: 2, text: "I saw a bird.", annotations: [] }
          }
        ],
        translation: { version: 2, text: "我看见了一只鸟。", annotations: [] }
      }
    ]
  });
  render(<Dictionary query="saw" />, { wrapper });
  await screen.findByText("我看见了一只鸟。");
  expect(screen.queryByText("Unrelated.")).toBeNull();
  expect(screen.getByRole("link", { name: /see/ })).toHaveAttribute(
    "href",
    "/dictionary/see?q=saw&page=1&publication=p"
  );
});
it("词形前缀使用实际拼写补全并重查", async () => {
  lookup.mockResolvedValue({
    ...emptyLookup,
    outcome: "suggested",
    suggestions: [{ kind: "prefix", candidate: candidate("go", "went") }]
  });
  render(<Dictionary query="wen" />, { wrapper });
  await userEvent.click(await screen.findByRole("button", { name: "went" }));
  expect(push).toHaveBeenCalledWith("/dictionary?q=went");
});
it("补词确认使用清理后的词面，不发送外层标点", async () => {
  lookup.mockResolvedValue(emptyLookup);
  feedback.mockResolvedValue({ receipt_id: "id" });
  render(<Dictionary query="“notebook”！" />, { wrapper });
  await userEvent.click(
    await screen.findByRole("button", { name: "申请补词" })
  );
  expect(await screen.findByText("notebook")).toBeVisible();
  await userEvent.click(
    await screen.findByRole("button", { name: "确认提交" })
  );
  expect(feedback).toHaveBeenCalledWith(
    expect.objectContaining({ term: "notebook" })
  );
});
it("降级到旧查询接口时不提供不可用的反馈入口", async () => {
  wideScreen();
  const item = response("bank").items[0]!;
  get.mockResolvedValue({
    ...item,
    content: {
      ...item.content,
      publication_id: "p",
      pos: [
        {
          pos: "noun",
          pos_id: "n",
          grammar_structures: [],
          meanings: [{ id: "s", definitions: [] }]
        }
      ]
    }
  });
  search.mockResolvedValue(response("bank"));
  render(<Dictionary query="bank" />, { wrapper });
  await screen.findByRole("heading", { name: "bank" });
  expect(screen.queryByRole("button", { name: "报告问题" })).toBeNull();
});

it("直达详情的旧服务缺反馈路由时不提示反复刷新词条", async () => {
  const item = response("bank").items[0]!;
  get.mockResolvedValue({
    ...item,
    content: {
      ...item.content,
      publication_id: "p",
      pos: [
        {
          pos: "noun",
          pos_id: "n",
          grammar_structures: [],
          meanings: [{ id: "s", definitions: [] }]
        }
      ]
    }
  });
  feedback.mockRejectedValue(new HttpError(404, "not supported"));
  render(<DictionaryDetail id="bank" />, { wrapper });
  await userEvent.click(
    await screen.findByRole("button", { name: "报告问题" })
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "确认提交" })
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "当前版本暂不支持反馈"
  );
  expect(screen.queryByRole("button", { name: "刷新词条" })).toBeNull();
});

it("联想预览可取消，选词前不提交或改写历史", async () => {
  const user = userEvent.setup();
  suggest.mockResolvedValue({
    items: [
      {
        entry_id: "long",
        term: "app" + "a".repeat(98),
        pos: "n.",
        gloss: "超过查询上限",
        correction: false
      },
      {
        entry_id: "1",
        term: "apple",
        pos: "n.",
        gloss: "苹果",
        correction: false
      }
    ]
  });
  render(<Dictionary />, { wrapper });
  const input = screen.getByRole("combobox");
  await user.type(input, "app");
  await screen.findByRole("option", { name: /苹果/ });
  expect(screen.queryByText(/超过查询上限/)).toBeNull();
  await user.keyboard("{ArrowDown}");
  expect(input).toHaveValue("apple");
  await user.keyboard("{Escape}");
  expect(input).toHaveValue("app");
  expect(push).not.toHaveBeenCalled();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(push).toHaveBeenCalledWith("/dictionary?q=apple");
  expect(readHistory("dictionary-user")).toEqual([]);
});

it("只记录主动查询成功的词，直接打开页面不会制造记录", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  const view = render(<Dictionary />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
  });
  await user.type(screen.getByRole("combobox"), "apple{Enter}");
  expect(readHistory("dictionary-user")).toEqual([]);
  view.rerender(<Dictionary key="apple" query="apple" />);
  await waitFor(() =>
    expect(readHistory("dictionary-user")).toEqual(["apple"])
  );
  lookup.mockResolvedValue(emptyLookup);
  await user.click(screen.getByRole("button", { name: "清除搜索" }));
  await user.keyboard("zzzz{Enter}");
  view.rerender(<Dictionary key="zzzz" query="zzzz" />);
  await screen.findByText(/暂未收录/);
  expect(readHistory("dictionary-user")).toEqual(["apple"]);
});

it("输入变化取消联想，旧候选不能覆盖新词，网络不可用仍能提交", async () => {
  const user = userEvent.setup();
  let signal: AbortSignal | undefined;
  let resolve!: (x: unknown) => void;
  suggest
    .mockImplementationOnce((_, opts) => {
      signal = opts.signal;
      return new Promise((r) => {
        resolve = r;
      });
    })
    .mockRejectedValue(new Error("offline"));
  render(<Dictionary />, { wrapper });
  await user.type(screen.getByRole("combobox"), "ap");
  await waitFor(() => expect(suggest).toHaveBeenCalledTimes(1));
  await user.keyboard("p");
  await waitFor(() => expect(signal?.aborted).toBe(true));
  await act(async () =>
    resolve({
      items: [
        {
          entry_id: "1",
          term: "apt",
          pos: "adj.",
          gloss: "恰当的",
          correction: false
        }
      ]
    })
  );
  await waitFor(() => expect(suggest).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("option")).toBeNull();
  await user.keyboard("{Enter}");
  expect(push).toHaveBeenCalledWith("/dictionary?q=app");
});

it("组合输入不请求、不提交，结束后纠错提示先于建议，回车仍查询原文", async () => {
  const user = userEvent.setup();
  suggest.mockResolvedValue({
    items: [
      {
        entry_id: "2",
        term: "receive",
        pos: "verb",
        gloss: "收到",
        correction: true
      }
    ]
  });
  render(<Dictionary />, { wrapper });
  const input = screen.getByRole("combobox");
  await user.click(input);
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: "recieve" } });
  fireEvent.submit(screen.getByRole("search"));
  expect(push).not.toHaveBeenCalled();
  expect(suggest).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input);
  const choice = await screen.findByRole("option", { name: /receive/ });
  expect(
    screen.getByText("你想查的是").compareDocumentPosition(choice) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
  await user.keyboard("{Enter}");
  expect(push).toHaveBeenCalledWith("/dictionary?q=recieve");
});
it("键盘删除预览历史不误查，Tab 离开后不展开", async () => {
  writeHistory("dictionary-user", ["apple", "friend"]);
  const user = userEvent.setup();
  render(<Dictionary />, { wrapper });
  await user.click(screen.getByRole("combobox"));
  await user.keyboard("{ArrowDown}{Shift>}{Delete}{/Shift}");
  expect(readHistory("dictionary-user")).toEqual(["friend"]);
  await user.tab();
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(push).not.toHaveBeenCalled();
});

it("启蒙用户可手动查看唯一的高阶释义", async () => {
  me.mockResolvedValue({
    learning_settings: { cefr_level: "Pre-A1", english_variant: "BrE" }
  });
  get.mockResolvedValue({
    content: {
      entry_id: "cat",
      publication_id: "p",
      label: "cat",
      kind: "word",
      pos: [
        {
          pos: "noun",
          pos_id: "n",
          grammar_structures: [],
          meanings: [
            {
              id: "s",
              level: "A1",
              definitions: [
                {
                  id: "d",
                  level: "A1",
                  definition_mode: "zh_definition",
                  texts: [
                    {
                      dialect: "common",
                      content: { version: 2, text: "小猫", annotations: [] }
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    audio: [],
    examples: []
  });
  render(<DictionaryDetail id="cat" />, { wrapper });
  const more = await screen.findByText("查看其他释义");
  expect(more.closest("details")).not.toHaveAttribute("open");
  await userEvent.setup().click(more);
  expect(more.closest("details")).toHaveAttribute("open");
  expect(screen.getByText("小猫")).toBeVisible();
});

it("启蒙学生查询时只自动展示本级匹配释义", async () => {
  me.mockResolvedValue({
    learning_settings: { cefr_level: "Pre-A1", english_variant: "BrE" }
  });
  const easy = candidate("see", "saw");
  easy.meanings[0]!.level = "Pre-A1";
  lookup.mockResolvedValue({
    ...emptyLookup,
    outcome: "ambiguous",
    exact_groups: [candidate("saw"), easy]
  });
  render(<Dictionary query="saw" />, { wrapper });
  await screen.findByText("看见");
  expect(screen.queryByText("锯开")).toBeNull();
});
