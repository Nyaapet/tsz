import { InterfaceI18nProvider } from "@tsz/shared/i18n/react";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { WordListBrowser } from "./WordListBrowser";
vi.mock("@/lib/request", () => ({
  api: {
    wordList: {
      interactionStats: vi.fn().mockResolvedValue({ items: [] }),
      interactionStates: vi.fn().mockResolvedValue({ items: [] }),
      tipStates: vi.fn().mockResolvedValue({ items: [] }),
      recommended: vi.fn(),
      list: vi.fn().mockRejectedValue(new Error("offline"))
    }
  }
}));
it("read failure is visible and never falls back to prototype data", async () => {
  renderWithProviders(<WordListBrowser />);
  expect(await screen.findByRole("alert")).toHaveTextContent("词表加载失败");
  expect(screen.queryByText("小学一年级核心词")).not.toBeInTheDocument();
});

it("search can be cleared by its control and Escape without changing the category", async () => {
  const { api } = await import("@/lib/request");
  vi.mocked(api.wordList.recommended).mockResolvedValue({
    items: [],
    pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
  });
  renderWithProviders(<WordListBrowser />);
  fireEvent.click(screen.getByText("系统推荐"));
  const search = screen.getByRole("searchbox", { name: "搜索词表" });
  fireEvent.change(search, { target: { value: "apple" } });
  await waitFor(() =>
    expect(api.wordList.recommended).toHaveBeenCalledWith(
      { page: 1, q: "apple" },
      expect.anything()
    )
  );
  fireEvent.click(screen.getByRole("button", { name: "清除搜索" }));
  expect(search).toHaveValue("");
  expect(search).toHaveFocus();
  expect(screen.getByRole("button", { name: "系统推荐" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  fireEvent.change(search, { target: { value: "pear" } });
  fireEvent.keyDown(search, { key: "Escape" });
  expect(search).toHaveValue("");
});

it("system recommendations use their own server query", async () => {
  const { api } = await import("@/lib/request");
  const { fireEvent, waitFor } = await import("@testing-library/react");
  vi.mocked(api.wordList.list).mockResolvedValue({
    items: [],
    pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
  });
  vi.mocked(api.wordList.recommended).mockResolvedValue({
    items: [
      {
        id: "platform",
        owner_user_id: null,
        owner_name: "管理员",
        name: "系统精选",
        state: "published",
        revision: 1,
        item_count: 2,
        created_at: "",
        updated_at: ""
      }
    ],
    pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 }
  });
  renderWithProviders(<WordListBrowser />);
  fireEvent.click(screen.getByText("系统推荐"));
  expect(await screen.findByText("系统精选")).toBeInTheDocument();
  await waitFor(() =>
    expect(api.wordList.recommended).toHaveBeenCalledWith(
      { page: 1, q: "" },
      expect.anything()
    )
  );
  expect(screen.getByText(/平台 · 管理员/)).toBeInTheDocument();
});

it.each(["en-GB", "en-US"] as const)(
  "pluralizes the card entry unit without repeating the count in %s",
  async (locale) => {
    const { api } = await import("@/lib/request");
    vi.mocked(api.wordList.list).mockResolvedValue({
      items: [0, 1, 2].map((count) => ({
        id: `list-${count}`,
        owner_user_id: null,
        owner_name: "Author",
        name: `List ${count}`,
        state: "published" as const,
        revision: 1,
        item_count: count,
        created_at: "",
        updated_at: ""
      })),
      pagination: { page: 1, page_size: 50, total: 3, total_pages: 1 }
    });
    renderWithProviders(
      <InterfaceI18nProvider locale={locale}>
        <WordListBrowser />
      </InterfaceI18nProvider>
    );
    for (const count of [0, 1, 2]) {
      const card = await screen.findByRole("link", {
        name: new RegExp(`^List ${count} `)
      });
      expect(within(card).getByText(String(count))).toBeVisible();
      expect(
        within(card).getByText(count === 1 ? "entry" : "entries")
      ).toBeVisible();
    }
  }
);

it("推荐为空时可直接返回全部公开词表，搜索无结果时保留当前分类", async () => {
  const { api } = await import("@/lib/request");
  const empty = {
    items: [],
    pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
  };
  vi.mocked(api.wordList.list).mockResolvedValue(empty);
  vi.mocked(api.wordList.recommended).mockResolvedValue(empty);
  renderWithProviders(<WordListBrowser />);
  fireEvent.click(screen.getByRole("button", { name: "系统推荐" }));
  const back = await screen.findByRole("button", { name: "查看全部公开词表" });
  fireEvent.click(back);
  expect(screen.getByRole("button", { name: "全部公开词表" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  fireEvent.click(screen.getByRole("button", { name: "系统推荐" }));
  await screen.findByRole("button", { name: "查看全部公开词表" });
  let resolve!: (data: typeof empty) => void;
  vi.mocked(api.wordList.recommended).mockReturnValueOnce(
    new Promise<typeof empty>((done) => {
      resolve = done;
    })
  );
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "apple" }
  });
  expect(screen.queryByText(/没有找到包含「apple」的词表/)).toBeNull();
  expect(screen.getByText("正在加载词表…")).toBeInTheDocument();
  resolve(empty);
  expect(await screen.findByText(/没有找到包含「apple」的词表/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "查看全部公开词表" })).toBeNull();
});

it("返回公开列表时恢复系统推荐与搜索词", async () => {
  const { api } = await import("@/lib/request");
  const data = {
    items: [
      {
        id: "sample",
        name: "海岸",
        owner_name: "作者",
        owner_user_id: "a",
        item_count: 2,
        state: "published" as const,
        revision: 2,
        created_at: "",
        updated_at: ""
      }
    ],
    pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 }
  };
  vi.mocked(api.wordList.list).mockResolvedValue(data);
  vi.mocked(api.wordList.recommended).mockImplementation(async ({ q } = {}) =>
    q === "海岸" ? data : { ...data, items: [] }
  );
  const view = renderWithProviders(<WordListBrowser />);
  fireEvent.click(screen.getByText("系统推荐"));
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "海岸" }
  });
  const item = await screen.findByRole("link", { name: /海岸/ });
  item.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(item);
  view.rerender(<div />);
  view.rerender(<WordListBrowser />);
  expect(screen.getByRole("searchbox")).toHaveValue("海岸");
  expect(screen.getByText("系统推荐")).toHaveAttribute("aria-pressed", "true");
});

it("公开词表搜索只发送前 100 个字符", async () => {
  const { api } = await import("@/lib/request");
  renderWithProviders(<WordListBrowser />);
  const input = screen.getByRole("searchbox");
  const q = "a".repeat(100);
  fireEvent.change(input, { target: { value: q + "b" } });
  expect(input).toHaveValue(q);
  await waitFor(() =>
    expect(api.wordList.list).toHaveBeenLastCalledWith(
      { page: 1, q },
      expect.anything()
    )
  );
});

it("连续输入只查最后一次，组字期间暂停，回车与清空立即生效", async () => {
  const { api } = await import("@/lib/request");
  const list = vi
    .mocked(api.wordList.list)
    .mockClear()
    .mockResolvedValue({
      items: [],
      pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
    });
  vi.useFakeTimers();
  try {
    renderWithProviders(<WordListBrowser />);
    const input = screen.getByRole("searchbox");
    const change = (value: string) =>
      fireEvent.change(input, { target: { value } });
    const queries = () => list.mock.calls.map(([params]) => params?.q);
    const advance = (ms: number) =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    change("a");
    await advance(150);
    change("apple");
    await advance(200);
    expect(input).toHaveValue("apple");
    expect(queries()).toEqual([""]);
    await advance(50);
    expect(queries()).toEqual(["", "apple"]);
    change("p");
    fireEvent.compositionStart(input);
    change("ping");
    fireEvent.keyDown(input, { key: "Enter" });
    await advance(300);
    expect(queries()).toEqual(["", "apple"]);
    change("苹果");
    fireEvent.compositionEnd(input);
    await advance(250);
    expect(queries()).toEqual(["", "apple", "苹果"]);
    change("pear");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(queries().at(-1)).toBe("pear");
    change("pears");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(queries().at(-1)).toBe("");
    await advance(300);
    expect(queries()).toEqual(["", "apple", "苹果", "pear", ""]);
  } finally {
    vi.useRealTimers();
  }
});

it("第二页输入时不提前请求旧条件的第一页，切换分类立即提交新词", async () => {
  const { api } = await import("@/lib/request");
  const empty = {
    items: [],
    pagination: { page: 1, page_size: 50, total: 51, total_pages: 2 }
  };
  const list = vi
    .mocked(api.wordList.list)
    .mockClear()
    .mockResolvedValue(empty);
  const recommended = vi
    .mocked(api.wordList.recommended)
    .mockClear()
    .mockResolvedValue(empty);
  renderWithProviders(<WordListBrowser />);
  fireEvent.click(await screen.findByRole("button", { name: "下一页" }));
  await screen.findByText("2 / 2");
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "英语" }
  });
  fireEvent.click(screen.getByRole("button", { name: "系统推荐" }));
  expect(list.mock.calls.map(([params]) => params?.page)).toEqual([1, 2]);
  expect(recommended).toHaveBeenCalledExactlyOnceWith(
    { page: 1, q: "英语" },
    expect.anything()
  );
});
