import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { SkillPractice } from "./SkillPractice";
const mocks = vi.hoisted(() => ({
  nextRemedy: vi.fn(),
  answerRemedy: vi.fn()
}));
vi.mock("@/lib/request", () => ({ api: { learning: mocks } }));
it("keeps first answers separate when a correction finishes", async () => {
  mocks.nextRemedy.mockResolvedValue({
    status: "ready",
    remedy_id: "fix",
    question: { prompt: { definition: "河岸" } }
  });
  mocks.answerRemedy.mockResolvedValue({
    status: "answered",
    is_correct: true
  });
  const refresh = vi.fn();
  const onPractising = vi.fn();
  renderWithProviders(
    <SkillPractice
      onPractising={onPractising}
      runId="run"
      refresh={refresh}
      progress={{
        main_total: 16,
        main_answered: 16,
        graded_count: 16,
        first_correct: 15,
        independent_correct: 14,
        ungraded_count: 0,
        remedy_count: 2,
        remedy_remaining: 2,
        corrected_count: 0,
        goal_count: 19,
        covered_goals: 16,
        mastered_skills: 0
      }}
    />
  );
  expect(screen.getByText(/主练 16\/16/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /开始补练/ }));
  fireEvent.change(await screen.findByRole("textbox"), {
    target: { value: "bank" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByText(/已纠正/);
  expect(mocks.answerRemedy).toHaveBeenCalledWith(
    "run",
    "fix",
    expect.objectContaining({ answer: "bank" })
  );
  expect(refresh).toHaveBeenCalledOnce();
  expect(onPractising.mock.calls).toEqual([[true], [false]]);
  expect(screen.getByText(/独立答对 14\/16/)).toBeVisible();
});

import { HttpError } from "@tsz/api-client";
import { RemedyPractice } from "./RemedyPractice";

it("明确冲突后重新领取，网络中断时保留原作答重试，额度用完就退出题面", async () => {
  const refresh = vi.fn();
  const show = (remaining: number) => (
    <RemedyPractice
      runId="run"
      refresh={refresh}
      corrected={0}
      total={2}
      remaining={remaining}
    />
  );
  const ready = {
    status: "ready",
    remedy_id: "old",
    question: { prompt: { part_of_speech: "noun", definition: "河岸" } }
  };
  mocks.nextRemedy
    .mockResolvedValueOnce(ready)
    .mockResolvedValueOnce({ ...ready, remedy_id: "new" });
  mocks.answerRemedy
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockRejectedValueOnce(new HttpError(409, "已在另一端作答"));
  const view = renderWithProviders(show(2));
  fireEvent.click(screen.getByRole("button", { name: /开始补练/ }));
  fireEvent.change(await screen.findByRole("textbox"), {
    target: { value: "bank" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  fireEvent.click((await screen.findByRole("alert")).querySelector("button")!);
  await screen.findByText(/已在另一端作答/);
  expect(mocks.answerRemedy.mock.calls.at(-1)).toEqual(
    mocks.answerRemedy.mock.calls.at(-2)
  );
  expect(refresh).toHaveBeenCalledOnce();
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /开始补练/ }));
  expect(await screen.findByRole("textbox")).toHaveValue("");
  expect(screen.getByText(/名词/)).toBeVisible();
  expect(mocks.nextRemedy.mock.calls.at(-1)).not.toEqual(
    mocks.nextRemedy.mock.calls.at(-2)
  );
  view.rerender(show(0));
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
