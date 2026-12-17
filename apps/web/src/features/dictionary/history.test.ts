import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addHistory,
  canGoBackToResults,
  readHistory,
  writeHistory
} from "./history";

describe("词条详情返回查询结果", () => {
  const back = "/dictionary?q=age&page=1";
  const position = {
    entryId: "storage",
    query: "age",
    page: 1,
    pageCount: 2,
    scroll: 950
  };
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["/dictionary?lang=zh-Hans&q=age", true],
    ["/dictionary?q=age&page=2", false],
    ["/dictionary?q=stage", false],
    ["/account?q=age", false],
    ["https://example.org/dictionary?q=age", false]
  ])("上一条记录为 %s 时只回退到相同查询和起始页", (path, expected) => {
    vi.stubGlobal("navigation", {
      currentEntry: { index: 1 },
      entries: () => [{ url: new URL(path, location.href).href }, {}]
    });
    expect(canGoBackToResults(back, "storage", position)).toBe(expected);
  });

  it("旧浏览器只复用当前词条的列表来源，直接打开或来源不匹配时走站内链接", () => {
    vi.stubGlobal("navigation", undefined);
    expect(canGoBackToResults(back, "storage", position)).toBe(true);
    expect(canGoBackToResults(back, "storage", undefined)).toBe(false);
    expect(canGoBackToResults(back, "stage", position)).toBe(false);
    expect(canGoBackToResults(back, "storage", { ...position, page: 2 })).toBe(
      false
    );
  });
});

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
describe("本地查词历史", () => {
  it("归一化、大小写去重、最近前置并限制10条", () => {
    expect(addHistory(["apple", "pear"], "  APPLE  ")).toEqual([
      "APPLE",
      "pear"
    ]);
    const terms = Array.from({ length: 25 }, (_, i) => `word${i}`).reduce(
      addHistory,
      [] as string[]
    );
    expect(terms).toEqual(
      Array.from({ length: 10 }, (_, i) => `word${24 - i}`)
    );
  });
  it("读取旧历史时也只保留最近10条", () => {
    const terms = Array.from({ length: 20 }, (_, i) => `word${i}`);
    localStorage.setItem("tsz:dictionary:history:a", JSON.stringify(terms));
    expect(readHistory("a")).toEqual(terms.slice(0, 10));
  });
  it("按账号隔离并支持删除后的持久化", () => {
    writeHistory("a", ["apple", "pear"]);
    writeHistory("b", ["centre"]);
    expect(readHistory("a")).toEqual(["apple", "pear"]);
    writeHistory(
      "a",
      readHistory("a").filter((v) => v !== "apple")
    );
    expect(readHistory("a")).toEqual(["pear"]);
    expect(readHistory("b")).toEqual(["centre"]);
  });
  it("损坏数据和禁用存储不影响查词", () => {
    localStorage.setItem("tsz:dictionary:history:a", "{");
    expect(readHistory("a")).toEqual([]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(() => writeHistory("a", ["apple"])).not.toThrow();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readHistory("a")).toEqual([]);
  });
});
it("不在本机历史存入联系方式、网址、粘贴的长句或未支持的中文输入", () => {
  for (const input of [
    "email@example.com",
    "https://example.com",
    "12345678900",
    "I see a bird in the tree.",
    "苹果"
  ])
    expect(addHistory(["go"], input)).toEqual(["go"]);
  expect(addHistory([], "take off")).toEqual(["take off"]);
});
