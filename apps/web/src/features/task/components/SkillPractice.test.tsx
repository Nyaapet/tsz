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
