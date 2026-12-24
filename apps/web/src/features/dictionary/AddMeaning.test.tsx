import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { HttpError } from "@tsz/api-client";
import type { WordlistEntry } from "@tsz/types";
import { AddMeaning } from "./AddMeaning";

const wordList = vi.hoisted(() => ({
  mine: vi.fn(),
  myAvailability: vi.fn(),
  myDetail: vi.fn(),
  edit: vi.fn(),
  create: vi.fn(),
  update: vi.fn()
}));
vi.mock("@/lib/request", () => ({ api: { wordList } }));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (select: (x: unknown) => unknown) => select({ user: { id: "me" } }),
    { getState: () => ({ user: { id: "me" } }) }
  )
}));
const entry = {
  entry_id: "bank",
  label: "bank",
  kind: "word",
  publication_id: "p",
  pos: [
    {
      pos_id: "n",
      pos: "noun",
      grammar_structures: [],
      meanings: ["银行", "河岸"].map((text, i) => ({
        id: String(i),
        level: "A1",
        sub_pos: "",
        definitions: [
          {
            id: "d" + i,
            level: "A1",
            definition_mode: "zh_definition",
            grammar_structure_id: null,
            texts: [
              {
                dialect: "common",
                content: { version: 2, text, annotations: [] }
              }
            ]
          }
        ]
      }))
    }
  ]
} satisfies WordlistEntry;
const target = {
  id: "l",
  name: "课文",
  state: "draft",
  owner_user_id: "me",
  revision: 3,
  item_count: 1
};
function snapshot(ids: string[]) {
  return {
    wordlist: target,
    entry_ids: ["bank"],
    items: [
      {
        entry_id: "bank",
        item_id: "bank",
        author_note: "留着",
        meaning_selection: { publication_id: "p", definition_ids: ids }
      }
    ]
  };
}
async function open() {
  const user = userEvent.setup();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AddMeaning
        entry={entry}
        meaning={entry.pos[0]!.meanings[1]!}
        selectedId="d1"
      />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole("button", { name: /加入词表/ }));
  await screen.findByRole("dialog");
  return user;
}
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  wordList.mine.mockResolvedValue({
    items: [
      target,
      { ...target, id: "other", name: "公开", state: "published" }
    ],
    pagination: { page: 1, total_pages: 1 }
  });
  wordList.myAvailability.mockResolvedValue({
    revision: 3,
    unavailable_count: 0
  });
  wordList.myDetail.mockResolvedValue(target);
  wordList.edit
    .mockResolvedValueOnce(snapshot(["d0"]))
    .mockResolvedValue(snapshot(["d0", "d1"]));
  wordList.update.mockResolvedValue(target);
});
it("合并须确认，重读后才提供整表直练", async () => {
  const user = await open();
  await user.click(await screen.findByRole("button", { name: /课文/ }));
  expect(screen.queryByText("公开")).toBeNull();
  await screen.findByText(/银行、河岸/);
  expect(wordList.update).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "确认加入" }));
  expect(
    await screen.findByRole("link", { name: "练这张词表" })
  ).toHaveAttribute("href", "/student/practice/new?wordlist=l&source=owned");
  expect(wordList.edit).toHaveBeenCalledTimes(2);
  expect(wordList.update).toHaveBeenCalledWith(
    "l",
    expect.objectContaining({
      expected_revision: 3,
      idempotency_key: expect.any(String),
      content: { name: "课文", items: snapshot(["d0", "d1"]).items }
    })
  );
});
it("版本冲突保留选择，不显示成功或自动覆盖", async () => {
  wordList.update.mockRejectedValueOnce(new HttpError(409, "conflict"));
  const user = await open();
  await user.click(await screen.findByRole("button", { name: /课文/ }));
  await user.click(await screen.findByRole("button", { name: "确认加入" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/已变化/);
  expect(wordList.update).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("link", { name: /练这张词表/ })).toBeNull();
});
it("新建时未知结果原样重试，读回失败不重复写入", async () => {
  wordList.create
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(target);
  wordList.edit
    .mockReset()
    .mockRejectedValueOnce(new Error("read"))
    .mockResolvedValue(snapshot(["d1"]));
  const user = await open();
  await user.click(await screen.findByRole("button", { name: "新建词表" }));
  await user.type(screen.getByRole("textbox", { name: "词表名称" }), "课文");
  await user.click(screen.getByRole("button", { name: "创建并加入" }));
  await user.click(await screen.findByRole("button", { name: "重试" }));
  await user.click(await screen.findByRole("button", { name: "重新核对" }));
  expect(await screen.findByRole("link", { name: "查看词表" })).toHaveAttribute(
    "href",
    "/account/wordlists/l"
  );
  expect(wordList.create).toHaveBeenCalledTimes(2);
  expect(wordList.create.mock.calls[0]).toEqual(wordList.create.mock.calls[1]);
});
it("新建超时后关闭弹窗，返回时复用同一幂等键", async () => {
  wordList.create
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(target);
  wordList.edit.mockReset().mockResolvedValue(snapshot(["d1"]));
  const user = await open();
  await user.click(await screen.findByRole("button", { name: "新建词表" }));
  await user.type(screen.getByRole("textbox", { name: "词表名称" }), "课文");
  await user.click(screen.getByRole("button", { name: "创建并加入" }));
  await screen.findByRole("alert");
  await user.click(screen.getByRole("button", { name: /关闭/ }));
  await user.click(screen.getByRole("button", { name: "加入词表" }));
  await user.click(await screen.findByRole("button", { name: "重试" }));
  await screen.findByRole("link", { name: "查看词表" });
  expect(wordList.create.mock.calls[0]).toEqual(wordList.create.mock.calls[1]);
  expect(sessionStorage.length).toBe(0);
});
