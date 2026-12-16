import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { QueryWrapper } from "@/test/render";
import { useUserStore } from "@/stores/user";
import { useWordLists } from "./useWordLists";
vi.mock("@/lib/request", () => ({
  api: { wordList: { list: vi.fn(), mine: vi.fn() } }
}));
import { api } from "@/lib/request";
it("public and account list use separate API routes", async () => {
  const response = {
    items: [],
    pagination: { page: 1, page_size: 50, total: 0, total_pages: 0 }
  };
  vi.mocked(api.wordList.list).mockResolvedValue(response);
  vi.mocked(api.wordList.mine).mockResolvedValue(response);
  useUserStore.setState({
    user: {
      id: "one",
      display_name: "one",
      avatar_url: "",
      roles: ["student"],
      active_role: "student"
    }
  });
  const publicList = renderHook(() => useWordLists(), {
    wrapper: QueryWrapper
  });
  await waitFor(() => expect(publicList.result.current.isSuccess).toBe(true));
  expect(api.wordList.mine).not.toHaveBeenCalled();
  const mine = renderHook(() => useWordLists(true), { wrapper: QueryWrapper });
  await waitFor(() => expect(mine.result.current.isSuccess).toBe(true));
  expect(api.wordList.mine).toHaveBeenCalled();
});

it("翻页保留当前账号的词表，切换账号立即清空", async () => {
  const user = {
    id: "first",
    display_name: "one",
    avatar_url: "",
    roles: ["student" as const],
    active_role: "student" as const
  };
  useUserStore.setState({ user });
  const data = {
    items: [
      {
        id: "list",
        owner_user_id: user.id,
        owner_name: "one",
        name: "测试词表",
        state: "draft" as const,
        revision: 1,
        item_count: 0,
        created_at: "",
        updated_at: ""
      }
    ],
    pagination: { page: 1, page_size: 50, total: 51, total_pages: 2 }
  };
  vi.mocked(api.wordList.mine)
    .mockResolvedValueOnce(data)
    .mockImplementation(() => new Promise(() => {}));
  const { result, rerender } = renderHook(
    (page: number) => useWordLists(true, page),
    { initialProps: 1, wrapper: QueryWrapper }
  );
  await waitFor(() => expect(result.current.data).toEqual(data));
  rerender(2);
  expect(result.current.data).toEqual(data);
  expect(result.current.isPlaceholderData).toBe(true);
  act(() => useUserStore.setState({ user: { ...user, id: "second" } }));
  expect(result.current.data).toBeUndefined();
});
