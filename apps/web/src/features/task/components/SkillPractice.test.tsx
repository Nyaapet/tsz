import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi, onTestFinished } from "vitest";
import { renderWithProviders } from "@/test/render";
import { SkillPractice } from "./SkillPractice";
const mocks = vi.hoisted(() => ({
  audio: vi.fn(),
  nextRemedy: vi.fn(),
  answerRemedy: vi.fn(),
  translateRemedy: vi.fn()
}));
vi.mock("@/lib/request", () => ({ api: { learning: mocks } }));
it("keeps first answers separate when a correction finishes", async () => {
  mocks.nextRemedy.mockResolvedValue({
    status: "ready",
    remedy_id: "fix",
    question: { prompt: { part_of_speech: "phrase_noun", definition: "河岸" } }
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
  expect(screen.getByText("名词短语")).toBeVisible();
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

it.each([true, false])(
  "多选补练呈现范围，按补练身份提交选项，并在额度耗尽后保留漏选与误选（指定=%s）",
  async (listScoped) => {
    const item = {
      id: "fix",
      prompt: null,
      multi_select: {
        text: "🌱 a seed",
        highlight_start: 4,
        highlight_end: 8,
        list_scoped: listScoped,
        options: [
          { option_id: "a", definition: "种子" },
          { option_id: "b", definition: "萌芽" },
          { option_id: "c", definition: "枝条" },
          { option_id: "d", definition: "树皮" }
        ]
      }
    };
    mocks.nextRemedy.mockResolvedValueOnce({
      status: "ready",
      remedy_id: "fix",
      question: item
    });
    mocks.answerRemedy.mockResolvedValueOnce({
      status: "answered",
      remedy_id: "fix",
      is_correct: false,
      question: {
        ...item,
        answered: true,
        feedback: {
          selected_option_ids: ["a", "c"],
          correct_option_ids: ["a", "b"],
          submitted_answer: "",
          is_correct: false,
          accepted_answers: ["种子", "萌芽"]
        }
      }
    });
    const refresh = vi.fn();
    const show = (remaining: number) => (
      <RemedyPractice
        runId="run"
        refresh={refresh}
        remaining={remaining}
        corrected={0}
        total={1}
      />
    );
    const view = renderWithProviders(show(1));
    fireEvent.click(screen.getByRole("button", { name: /开始补练/ }));
    const wrong = await screen.findByRole("checkbox", { name: "枝条" });
    expect(
      screen.getByText(listScoped ? /选出本词表/ : /选出符合这个用法/)
    ).toBeVisible();
    expect(document.querySelector("mark")).toHaveTextContent("seed");
    fireEvent.click(wrong);
    fireEvent.click(screen.getByRole("checkbox", { name: "种子" }));
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    await screen.findByText(/误选：/);
    expect(mocks.answerRemedy).toHaveBeenLastCalledWith(
      "run",
      "fix",
      expect.objectContaining({ answer: '["a","c"]' })
    );
    view.rerender(show(0));
    expect(screen.getByText(/漏选：/)).toHaveTextContent("萌芽");
    expect(screen.getByText(/误选：/)).toHaveTextContent("枝条");
    expect(screen.queryByRole("button", { name: "提交答案" })).toBeNull();
  }
);

it("翻译补练恢复改写，断网时按同一键重试，未判定不显示答错", async () => {
  const translation = {
    stage: "rewrite",
    can_retry: false,
    clues: [{ text: "打开门。", style: "word_for_word" }],
    first_answer: "Unlock the door.",
    first_assessment: { meaning: "correct", target_usage: "needs_work" },
    target_word: "open"
  };
  const item = { id: "fix", prompt: null, translation };
  mocks.nextRemedy.mockResolvedValueOnce({
    status: "ready",
    remedy_id: "fix",
    question: item
  });
  mocks.translateRemedy
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce({
      status: "answered",
      remedy_id: "fix",
      is_correct: null,
      question: {
        ...item,
        answered: true,
        translation: {
          ...translation,
          stage: "complete",
          reference: "Open the door.",
          rewrite_answer: "Open this door.",
          rewrite_assessment: {
            meaning: "uncertain",
            target_usage: "uncertain"
          }
        }
      }
    });
  const refresh = vi.fn();
  renderWithProviders(
    <RemedyPractice
      runId="run"
      refresh={refresh}
      remaining={1}
      corrected={0}
      total={1}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: /开始补练/ }));
  const input = await screen.findByRole("textbox");
  expect(input).toHaveValue("Unlock the door.");
  fireEvent.change(input, { target: { value: "Open this door." } });
  fireEvent.click(screen.getByRole("button", { name: "提交改写" }));
  fireEvent.click(await screen.findByRole("button", { name: /重试原/ }));
  expect(await screen.findByText("Open the door.")).toBeVisible();
  expect(mocks.translateRemedy).toHaveBeenCalledTimes(2);
  expect(mocks.translateRemedy.mock.calls[0]).toEqual(
    mocks.translateRemedy.mock.calls[1]
  );
  expect(mocks.translateRemedy.mock.calls[0]).toEqual([
    "run",
    "fix",
    {
      action: "rewrite",
      answer: "Open this door.",
      idempotency_key: expect.any(String)
    }
  ]);
  expect(refresh).toHaveBeenCalledOnce();
  expect(screen.queryByText("回答有误")).toBeNull();
  expect(screen.getAllByText(/暂未判定/).length).toBeGreaterThan(0);
});

it("听写补练用原题取音、补练编号提交，错误口音不能作答", async () => {
  const play = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal(
    "Audio",
    class {
      play = play;
      pause() {}
    }
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const question = {
    id: "source",
    content_available: true,
    skill_kind: "dictation",
    prompt: { definition: "____ the dog.", part_of_speech: "verb" }
  };
  mocks.nextRemedy.mockResolvedValueOnce({
    status: "ready",
    remedy_id: "fix",
    question
  });
  const audio = {
    url: "/audio",
    expires_at: new Date(Date.now() + 60000).toISOString()
  };
  mocks.audio
    .mockResolvedValueOnce({
      policy_version: "dictation_v1",
      audio: { ...audio, accent_group: "uk" }
    })
    .mockResolvedValueOnce({
      policy_version: "dictation_v1",
      audio: { ...audio, accent_group: "us" }
    });
  mocks.answerRemedy.mockResolvedValueOnce({
    status: "answered",
    is_correct: true,
    question: {
      ...question,
      feedback: {
        accepted_answers: ["walk"],
        submitted_answer: "walk",
        full_structure: "Walk the dog."
      }
    }
  });
  renderWithProviders(
    <RemedyPractice
      accent="us"
      runId="run"
      refresh={vi.fn()}
      corrected={0}
      remaining={1}
      total={1}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: /开始补练/ }));
  const input = await screen.findByRole("textbox");
  fireEvent.change(input, { target: { value: "walk" } });
  await screen.findByText("播放失败，请重试");
  expect(play).not.toHaveBeenCalled();
  expect(mocks.audio).toHaveBeenCalledWith(
    "run",
    "source",
    "us",
    expect.anything()
  );
  const button = screen.getByRole("button", { name: "提交答案" });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "播放听写录音" }));
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(await screen.findByText("Walk the dog.")).toBeVisible();
  expect(mocks.answerRemedy).toHaveBeenCalledWith(
    "run",
    "fix",
    expect.objectContaining({ answer: "walk" })
  );
});
