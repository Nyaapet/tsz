import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { FreePractice } from "./FreePractice";
const api = vi.hoisted(() => ({
  open: vi.fn(),
  answer: vi.fn(),
  next: vi.fn()
}));
vi.mock("@/lib/request", () => ({ api: { freePractice: api } }));
const lists = [
  { level: "A1", total: 3, practiced: 0 },
  { level: "A2", total: 2, practiced: 0 }
];
const question = {
  id: "q1",
  entry_id: "e1",
  word: "museum",
  sentence: "We saw fossils at the museum.",
  pos: "noun",
  options: ["医院", "博物馆", "学校", "寺庙"].map((text, i) => ({
    id: String(i),
    text
  }))
};
const state = {
  ...lists[1],
  profile: "BrE",
  account_level: "A2",
  lists,
  question,
  feedback: null
};
const answered = {
  ...state,
  practiced: 1,
  feedback: { chosen_id: "0", correct_id: "1", correct: false }
};
beforeEach(() => {
  vi.resetAllMocks();
  api.open.mockResolvedValue(state);
});
const show = () =>
  renderWithProviders(
    <FreePractice userId="u" fallback={<span>原任务</span>} />
  );
it("反馈后才能继续，重复点击只提交一次，换题清空反馈", async () => {
  api.answer.mockResolvedValue(answered);
  api.next.mockResolvedValue({
    ...state,
    question: {
      ...question,
      id: "q2",
      word: "school",
      sentence: "I study at school."
    }
  });
  show();
  const hospital = await screen.findByText("医院");
  expect(screen.queryByText(/正确答案/)).toBeNull();
  fireEvent.click(hospital);
  fireEvent.click(hospital);
  await screen.findByText(/正确答案/);
  expect(api.answer).toHaveBeenCalledTimes(1);
  expect(api.answer).toHaveBeenCalledWith("q1", "0");
  fireEvent.click(screen.getByRole("button", { name: /下一题/ }));
  await screen.findByRole("heading", { name: "school" });
  expect(api.next).toHaveBeenCalledWith("q1");
  expect(screen.queryByText(/正确答案/)).toBeNull();
});
it("恢复已答状态，切表时取回该表进度", async () => {
  api.open
    .mockResolvedValueOnce(answered)
    .mockResolvedValueOnce({ ...state, ...lists[0] });
  show();
  await screen.findByText(/正确答案/);
  fireEvent.click(screen.getByRole("button", { name: /切换词表/ }));
  fireEvent.click(await screen.findByRole("button", { name: /A1/ }));
  await waitFor(() => expect(api.open).toHaveBeenLastCalledWith("A1"));
  expect(api.answer).not.toHaveBeenCalled();
});
it("无已审核内容时仍能做原任务", async () => {
  api.open.mockResolvedValue({ ...state, question: null, lists: [], total: 0 });
  show();
  await screen.findByText("原任务");
});
it("提交失败后从服务端恢复进度", async () => {
  api.answer.mockRejectedValue(new Error("offline"));
  api.open.mockResolvedValueOnce(state).mockResolvedValueOnce(answered);
  show();
  await screen.findByText("医院");
  fireEvent.keyDown(window, { key: "1" });
  fireEvent.click(await screen.findByRole("button", { name: "重新加载" }));
  await screen.findByText(/正确答案/);
  expect(api.answer).toHaveBeenCalledTimes(1);
});

it("进入原任务后停止快捷键答题，返回保留当前题", async () => {
  show();
  await screen.findByText("医院");
  fireEvent.click(screen.getByRole("button", { name: "我的任务" }));
  await screen.findByText("原任务");
  fireEvent.keyDown(window, { key: "1" });
  expect(api.answer).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "返回自由练习" }));
  await screen.findByText("医院");
});
it("高亮完整目标词，跳过嵌在其他单词中的同名文本", async () => {
  api.open.mockResolvedValue({
    ...state,
    question: { ...question, word: "cat", sentence: "The catalog shows a cat." }
  });
  show();
  const target = await screen.findByText("cat", { selector: "strong" });
  expect(target.previousSibling?.textContent).toBe("The catalog shows a ");
});

it("来源撤回或其他设备已经作答时提示刷新且不重复提交", async () => {
  const { HttpError } = await import("@tsz/api-client");
  api.answer.mockRejectedValue(new HttpError(409, "已撤回"));
  api.open
    .mockResolvedValueOnce(state)
    .mockResolvedValueOnce({ ...state, question: null, total: 0, lists: [] });
  show();
  fireEvent.click(await screen.findByText("医院"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "当前题目或答题进度已变化"
  );
  fireEvent.click(screen.getByRole("button", { name: "重新加载" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(screen.queryByText("医院")).toBeNull();
  expect(api.answer).toHaveBeenCalledTimes(1);
});

it("用系统词表直接开始，显示当前口音音标和可用进度", async () => {
  api.open.mockResolvedValue({
    ...state,
    question: { ...question, ipa: "mjuˈziːəm" }
  });
  show();
  await screen.findByText("医院");
  expect(screen.getByText("系统词表")).toBeInTheDocument();
  expect(screen.getByText("/mjuˈziːəm/")).toBeInTheDocument();
  expect(screen.getByText("名词")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "2");
});
it("全表练过后进入巩固，仍可继续答题", async () => {
  api.open.mockResolvedValue({
    ...state,
    practiced: 2,
    lists: [lists[0], { ...lists[1], practiced: 2 }]
  });
  api.answer.mockResolvedValue({ ...answered, practiced: 2 });
  show();
  await screen.findByText("循环巩固");
  fireEvent.keyDown(window, { key: "a" });
  await screen.findByText(/正确答案/);
  expect(api.answer).toHaveBeenCalledWith("q1", "0");
});
it("本级暂无题目时提示实际练习级别，不更改学习设置", async () => {
  api.open.mockResolvedValue({ ...state, ...lists[0], lists: [lists[0]] });
  show();
  await screen.findByText(/A2 暂无可练题目/);
  expect(api.open).toHaveBeenCalledTimes(1);
});
it("空词表保留任务入口，重新检查后可直接开练", async () => {
  api.open.mockResolvedValueOnce({
    ...state,
    question: null,
    total: 0,
    lists: []
  });
  show();
  await screen.findByText("原任务");
  fireEvent.click(screen.getByRole("button", { name: "检查更新" }));
  await screen.findByText("医院");
  expect(screen.queryByText("原任务")).toBeNull();
});

it("从课程链接返回时，即使有可练词也先显示原面板", async () => {
  renderWithProviders(
    <FreePractice userId="u" initialTasks fallback={<span>原任务</span>} />
  );
  await screen.findByText("原任务");
  expect(screen.queryByRole("heading", { name: "museum" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "返回自由练习" }));
  await screen.findByRole("heading", { name: "museum" });
});
