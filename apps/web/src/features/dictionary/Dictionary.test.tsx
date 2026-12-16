import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DictionaryEntry } from "@tsz/types";
import { Dictionary } from "./Dictionary";
import { writeHistory } from "./history";
import { DictionaryDetail } from "./DictionaryDetail";

const { search, get, me, push } = vi.hoisted(() => ({
  search: vi.fn(),
  get: vi.fn(),
  me: vi.fn(),
  push: vi.fn()
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/stores/user", () => ({
  useUserStore: (select: (s: unknown) => unknown) =>
    select({ user: { id: "dictionary-user" } })
}));
vi.mock("@/lib/request", () => ({
  api: { dictionary: { search, get }, auth: { me } }
}));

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
  localStorage.clear();
  me.mockResolvedValue({
    learning_settings: { cefr_level: "B1", english_variant: "BrE" }
  });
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

  it("宽屏展示第一条详情，换词不跳页，取消迟到的详情请求", async () => {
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
    render(<Dictionary query="age" />, { wrapper });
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
            senses: [],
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
            senses: [
              {
                id: "sense",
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
          sense_id: "sense",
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
      screen.getByRole("img", { name: "当前口音暂无正式音频" })
    ).toBeInTheDocument();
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
            senses: [
              {
                id: "sense",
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
    const input = screen.getByRole("searchbox", { name: "查找英文词条" });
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
    const input = screen.getByRole("searchbox", { name: "查找英文词条" });
    await user.click(input);
    expect(input).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "age" })).toBeInTheDocument();
    expect(input).not.toHaveFocus();
  });
  it("显示本地历史，重查及删除互不混淆，空输入不发请求", async () => {
    writeHistory("dictionary-user", ["apple", "pear"]);
    const user = userEvent.setup();
    render(<Dictionary />, { wrapper });
    await user.click(await screen.findByRole("button", { name: "apple" }));
    expect(push).toHaveBeenCalledWith("/dictionary?q=apple");
    push.mockClear();
    await user.click(screen.getByRole("button", { name: "删除历史 pear" }));
    expect(
      screen.queryByRole("button", { name: "pear" })
    ).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    const input = screen.getByRole("searchbox", { name: "查找英文词条" });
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
    await user.click(
      await screen.findByRole("button", { name: "删除历史 apple" })
    );
    view.unmount();
    render(<Dictionary query="apple" />, { wrapper });
    await screen.findByRole("link", { name: /apple，查看词条详情/ });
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
