import {
  ClientResponseError,
  RequestTimeoutError,
  HttpError
} from "@tsz/api-client";
import { InterfaceI18nProvider } from "@tsz/shared/i18n/react";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { getReloadProtection } from "@tsz/shared/recovery";
import { Profiler } from "react";
import {
  act,
  createEvent,
  screen,
  fireEvent,
  waitFor,
  within
} from "@testing-library/react";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
const mocks = vi.hoisted(() => ({
  overview: vi.fn(),
  plansStart: vi.fn(),
  studyTasks: vi.fn(),
  day: vi.fn(),
  run: vi.fn(),
  questions: vi.fn(),
  answer: vi.fn(),
  choiceExplanation: vi.fn(),
  translation: vi.fn(),
  recognizeHandwriting: vi.fn(),
  captureFollowAlong: vi.fn(),
  assessFollowAlong: vi.fn(),
  capabilities: vi.fn(),
  audio: vi.fn(),
  list: vi.fn(),
  plansList: vi.fn(),
  classWork: vi.fn(),
  plansDetail: vi.fn(),
  plansHistory: vi.fn(),
  cyclePreview: vi.fn(),
  cycleCreate: vi.fn(),
  cycles: vi.fn(),
  user: { id: "learner-a", roles: ["student"] }
}));
vi.mock("@/lib/request", () => ({
  api: {
    teacherClasses: {
      mine: async () => ({ items: [], total: 0 }),
      work: mocks.classWork
    },
    learning: mocks,
    learningPlans: {
      overview: mocks.overview,
      start: mocks.plansStart,
      studyTasks: mocks.studyTasks,
      list: mocks.plansList,
      detail: mocks.plansDetail,
      history: mocks.plansHistory,
      cyclePreview: mocks.cyclePreview,
      cycleCreate: mocks.cycleCreate,
      cycles: mocks.cycles
    },
    learningRewards: { day: mocks.day }
  }
}));
vi.mock("@/features/practice/follow-along-recording", async (original) => ({
  ...(await original<
    typeof import("@/features/practice/follow-along-recording")
  >()),
  recordFollowAlong: mocks.captureFollowAlong
}));
vi.mock("@/stores/user", () => ({
  useUserStore: Object.assign(
    (selector: (s: unknown) => unknown) => selector({ user: mocks.user }),
    { getState: () => ({ user: mocks.user }) }
  )
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
import { HandwritingAnswerField } from "./HandwritingAnswerField";
import { PlanCoverage } from "./PlanCoverage";
import type { LearningPlan, LearningQuestion } from "@tsz/types";
import {
  learningReloadSuggested,
  LearningPractice,
  LearningTaskList,
  LearningTaskPage
} from "./LearningTasks";
const run = {
  id: "run",
  task_id: "task",
  state: "active",
  target_count: 2,
  answered_count: 0,
  correct_count: 0,
  settings: { cefr_level: "A1", english_variant: "BrE" }
};
const question = {
  id: "q1",
  position: 0,
  answered: false,
  content_available: true,
  prompt: { definition: "苹果", part_of_speech: "noun" },
  feedback: null
};
const readAloudQuestion = {
  ...question,
  prompt: null,
  follow_along: {
    id: "q1",
    position: 1,
    word: "apple",
    part_of_speech: "noun",
    ipa: null,
    locale: "en-GB",
    meanings: [],
    content_available: true
  }
} satisfies LearningQuestion;
const skippedReadAloud = {
  ...readAloudQuestion,
  answered: true,
  feedback: {
    answer_id: "spoken-answer",
    submitted_answer: "skipped",
    accepted_answers: [],
    accepted_at: "2026-12-07T00:00:00Z",
    is_correct: false,
    follow_along_outcome: "skipped"
  }
} satisfies LearningQuestion;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.overview.mockRejectedValue(new HttpError(404, "API missing"));
  mocks.answer.mockReset();
  mocks.translation.mockReset();
  mocks.audio.mockResolvedValue({
    policy_version: "harmonic_v1",
    occurrence: 1,
    audio: null
  });
  mocks.cyclePreview.mockReset();
  mocks.cycleCreate.mockReset();
  mocks.cycles.mockReset();
  mocks.classWork.mockReset().mockResolvedValue({ items: [], total: 0 });
  mocks.plansList.mockRejectedValue(new HttpError(404, "API missing"));
  mocks.plansDetail.mockRejectedValue(new HttpError(404, "API missing"));
  mocks.plansHistory.mockResolvedValue({
    items: [],
    pagination: { total_pages: 1 }
  });
  mocks.user = { id: "learner-a", roles: ["student"] };
  mocks.day.mockResolvedValue({
    status: "reward_disabled",
    business_day: "2026-10-07"
  });
  mocks.run.mockResolvedValue(run);
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en"]
  });
  mocks.questions.mockResolvedValue({
    items: [question],
    pagination: { total_pages: 1 }
  });
});
it.each([false, true])(
  "每日任务详情显示计划题量且保留学习说明（翻译=%s）",
  async (translation) => {
    const plan = sourceRepairPlan();
    plan.task.task_type = "daily";
    plan.task.daily_question_count = 5;
    plan.today_available_count = 2;
    plan.schedule = { start_date: "2026-12-15", end_date: "2026-12-21" };
    plan.task.ends_at = "2026-12-21T20:00:00Z";
    if (translation) plan.question_types = ["translation_zh_to_en"];
    mocks.plansDetail.mockResolvedValue(plan);
    renderWithProviders(<LearningTaskPage id="task" />);
    const description = await screen.findByText(
      translation ? /翻译题可在反馈后改写/ : /按单词掌握情况安排/
    );
    expect(screen.getByText(/每日 5 题.*04:00/)).toBeVisible();
    fireEvent.click(screen.getByText("学习安排与规则"));
    expect(description).toBeVisible();
    expect(
      screen.getByRole("progressbar", { name: "跨天确认进度" })
    ).toHaveTextContent("25%");
    expect(description).toHaveTextContent(/2026\/12\/15.*2026\/12\/21/);
    expect(description).toHaveTextContent(/2026\/12\/22 04:00/);
    expect(screen.queryAllByText(/30 题/)).toHaveLength(translation ? 0 : 1);
  }
);
it.each(["daily", "longterm"] as const)(
  "未设置每日题量时，%s 详情不显示空题量",
  async (kind) => {
    const plan = sourceRepairPlan();
    plan.task.task_type = kind;
    mocks.plansDetail.mockResolvedValue(plan);
    renderWithProviders(<LearningTaskPage id="task" />);
    expect(await screen.findByText(/按单词掌握情况安排/)).not.toHaveTextContent(
      /每日 .*题/
    );
  }
);
it.each(["list", "detail"])(
  "shows persisted combined question types in the %s view",
  async (view) => {
    const plan = sourceRepairPlan();
    plan.question_types = ["spelling_zh_to_en", "choice_zh_to_en"];
    plan.task.question_type = "choice_zh_to_en";
    mocks.plansList.mockResolvedValue({
      items: [plan],
      pagination: { total_pages: 1 }
    });
    mocks.plansDetail.mockResolvedValue(plan);
    renderWithProviders(
      view === "list" ? <LearningTaskList /> : <LearningTaskPage id="task" />
    );
    expect(await screen.findByText(/中文释义单选与拼写/)).toBeInTheDocument();
  }
);
it("invalidated practice explains withdrawal, preserves progress and links to restarting without an answer form", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    state: "invalidated",
    answered_count: 1
  });
  mocks.questions.mockResolvedValue({
    items: [
      { ...question, answered: true, content_available: false, prompt: null }
    ],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByText(/恢复词条不会自动恢复旧轮次/);
  expect(
    screen.getByRole("link", { name: "返回任务重新开始" })
  ).toHaveAttribute("href", "/student/tasks/task");
  expect(screen.queryByLabelText("英文拼写")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "提交答案" })
  ).not.toBeInTheDocument();
  expect(mocks.answer).not.toHaveBeenCalled();
});

it.each([
  ["answer", "英文译文"],
  ["rewrite", "改写后的英文"]
])(
  "blocks copy shortcuts and warns on paste in the translation %s field",
  async (stage, label) => {
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...question,
          prompt: null,
          translation: {
            clues: [
              { text: "把画放在墙面正中央。", style: "balanced_fluency" }
            ],
            stage,
            can_retry: false
          }
        }
      ],
      pagination: { total_pages: 1 }
    });

    renderWithProviders(<LearningPractice id="run" />);
    const input = await screen.findByLabelText<HTMLTextAreaElement>(label);
    fireEvent.change(input, { target: { value: "Center the picture." } });
    input.select();

    for (const [keys, prevented] of [
      [{ key: "c", metaKey: true }, true],
      [{ key: "C", ctrlKey: true }, true],
      [{ key: "Insert", ctrlKey: true }, true],
      [{ key: "c" }, false],
      [{ key: "v", metaKey: true }, false],
      [{ key: "v", ctrlKey: true }, false],
      [{ key: "Insert", shiftKey: true }, false]
    ] as const) {
      const event = createEvent.keyDown(input, keys);
      fireEvent(input, event);
      expect(event.defaultPrevented).toBe(prevented);
    }

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      fireEvent.paste(input, {
        clipboardData: { getData: () => "Center the picture." }
      })
    ).toBe(true);
    expect(screen.getByRole("alert")).toHaveTextContent(/\S/);
  }
);

it.each([
  "receipt",
  "recovery",
  "polling",
  "polling with stale questions",
  "polling with stale run",
  "another tab",
  "a delayed focus read"
])(
  "keeps a correct paraphrase and shows the completed rewrite with %s",
  async (delivery) => {
    const first = "Put the picture in the middle of the wall.";
    const reference = "Center the picture on the wall.";
    const translation = {
      clues: [{ text: "把画放在墙面正中央。", style: "balanced_fluency" }],
      stage: "answer",
      can_retry: false
    };
    const item = { ...question, prompt: null, translation };
    const intermediate = {
      ...item,
      translation: {
        ...translation,
        stage: "rewrite",
        target_word: "center",
        part_of_speech: "verb",
        first_answer: first,
        first_assessment: { meaning: "correct", target_usage: "needs_work" }
      }
    };
    const graded = {
      ...intermediate,
      answered: true,
      feedback: { submitted_answer: first, is_correct: true },
      translation: {
        ...intermediate.translation,
        stage: "complete",
        rewrite_answer: reference,
        rewrite_assessment: { meaning: "correct", target_usage: "correct" },
        reference
      }
    };
    const response = { items: [item], pagination: { total_pages: 1 } };
    const active = { ...run, target_count: 1 };
    mocks.questions.mockResolvedValue(response);
    mocks.run.mockResolvedValue(active);
    const finished = {
      ...active,
      state: "completed",
      answered_count: 1,
      correct_count: 1,
      translation_summary: {
        question_count: 1,
        meaning_correct_count: 1,
        meaning_needs_work_count: 0,
        skipped_count: 0,
        uncertain_count: 0,
        independent_count: 0,
        assisted_count: 1
      }
    };
    if (delivery === "a delayed focus read") {
      mocks.questions.mockResolvedValue({
        ...response,
        items: [
          {
            ...intermediate,
            translation: {
              ...intermediate.translation,
              stage: "checking",
              rewrite_answer: reference
            }
          }
        ]
      });
      renderWithProviders(<LearningPractice id="run" />);
      await screen.findByRole("status");
      let resolveOldRun: () => void = () => {};
      mocks.run
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveOldRun = () => resolve(active);
            })
        )
        .mockResolvedValue(finished);
      mocks.questions.mockResolvedValue({ ...response, items: [graded] });
      focusManager.setFocused(false);
      try {
        focusManager.setFocused(true);
        await screen.findByText("改写后用词正确");
        await act(async () => resolveOldRun());
        expect(
          await screen.findByRole("button", { name: "查看本轮总结" })
        ).toBeEnabled();
      } finally {
        focusManager.setFocused(undefined);
      }
      return;
    }
    let resolveOldReceipt: () => void = () => {};
    mocks.translation
      .mockImplementationOnce(async () => {
        if (delivery === "recovery") {
          mocks.questions.mockResolvedValue({
            ...response,
            items: [intermediate]
          });
          throw new Error("first POST response lost");
        }
        return { run: active, question: intermediate };
      })
      .mockImplementationOnce(async () => {
        if (delivery === "another tab") {
          await new Promise<void>((resolve) => {
            resolveOldReceipt = resolve;
          });
          return {
            run: active,
            question: {
              ...intermediate,
              translation: {
                ...intermediate.translation,
                stage: "checking",
                rewrite_answer: reference
              }
            }
          };
        }
        if (delivery.startsWith("polling")) {
          const checking = {
            ...intermediate,
            translation: {
              ...intermediate.translation,
              stage: "checking",
              rewrite_answer: reference
            }
          };
          let finishedQuestions = false;
          mocks.questions
            .mockResolvedValueOnce({ ...response, items: [checking] })
            .mockImplementation(async () => {
              finishedQuestions = true;
              return { ...response, items: [graded] };
            });
          if (delivery === "polling with stale questions") {
            mocks.run.mockResolvedValue(finished);
          } else if (delivery === "polling with stale run") {
            mocks.run.mockImplementation(async () =>
              finishedQuestions ? finished : active
            );
          } else {
            mocks.run.mockResolvedValueOnce(active).mockResolvedValue(finished);
          }
          throw new Error("rewrite POST response lost");
        }
        return { run: finished, question: graded };
      });
    renderWithProviders(<LearningPractice id="run" />);
    const input = await screen.findByLabelText("英文译文");
    expect(screen.queryByText("center")).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: first } });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    expect(await screen.findByText("译意正确")).toBeInTheDocument();
    const rewrite = screen.getByLabelText("改写后的英文");
    expect(rewrite).toHaveValue(first);
    expect(rewrite).toBeEnabled();
    expect(screen.queryByText(reference)).not.toBeInTheDocument();
    fireEvent.change(rewrite, { target: { value: reference } });
    fireEvent.click(screen.getByRole("button", { name: "提交改写" }));
    if (delivery === "another tab") {
      mocks.questions.mockResolvedValue({ ...response, items: [graded] });
      mocks.run.mockResolvedValue(finished);
      focusManager.setFocused(false);
      try {
        focusManager.setFocused(true);
        expect(
          await screen.findByText(reference, { selector: "p" })
        ).toBeInTheDocument();
        await act(async () => resolveOldReceipt());
      } finally {
        focusManager.setFocused(undefined);
      }
    }
    expect(
      await screen.findByRole(
        "button",
        { name: "查看本轮总结" },
        { timeout: 4000 }
      )
    ).toBeInTheDocument();
    expect(screen.getByText("改写后用词正确")).toBeInTheDocument();
    expect(screen.getByText(reference)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "查看本轮总结" }));
    expect(await screen.findByText("正确 1")).toBeInTheDocument();
    expect(mocks.answer).not.toHaveBeenCalled();
  }
);

it("preserves a retry key and lets the learner see the reference while translation review is busy", async () => {
  const reference = "Center the picture on the wall.";
  const translation = {
    clues: [{ text: "把画放在墙面正中央。", style: "balanced_fluency" }],
    stage: "answer",
    can_retry: false
  };
  const item = { ...question, prompt: null, translation };
  const active = { ...run, target_count: 1 };
  mocks.run.mockResolvedValue(active);
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  const busy = new HttpError(503, "判定暂时繁忙");
  mocks.translation
    .mockRejectedValueOnce(busy)
    .mockRejectedValueOnce(busy)
    .mockResolvedValueOnce({
      run: { ...active, state: "completed", answered_count: 1 },
      question: {
        ...item,
        answered: true,
        feedback: { submitted_answer: "", is_correct: false },
        translation: { ...translation, stage: "complete", reference }
      }
    });

  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文译文");
  fireEvent.change(input, { target: { value: reference } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const retry = await screen.findByRole("button", { name: "重试原答案" });
  await waitFor(() => expect(retry).toBeEnabled());
  expect(input).toHaveValue(reference);
  fireEvent.click(retry);
  await waitFor(() => expect(retry).toBeEnabled());
  expect(mocks.translation.mock.calls[1]![2]).toEqual(
    mocks.translation.mock.calls[0]![2]
  );
  fireEvent.click(screen.getByRole("button", { name: "跳过并看参考句" }));
  fireEvent.click(await screen.findByRole("button", { name: "取消" }));
  expect(retry).toHaveFocus();
  expect(input).toBeDisabled();
  expect(input).toHaveValue(reference);
  fireEvent.click(screen.getByRole("button", { name: "跳过并看参考句" }));
  fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }));
  expect(await screen.findByText("已跳过")).toBeInTheDocument();
  expect(mocks.translation.mock.calls[2]![2]).toMatchObject({
    action: "reveal"
  });
  expect(mocks.translation.mock.calls[2]![2].idempotency_key).not.toBe(
    mocks.translation.mock.calls[0]![2].idempotency_key
  );
});

it("unknown answer result retains input and retries the original intent", async () => {
  mocks.questions.mockResolvedValue({
    items: [question],
    pagination: { total_pages: 2 }
  });
  mocks.answer.mockRejectedValue(new Error("offline"));
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "wrong" } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("button", { name: "重试原答案" });
  expect(input).toHaveValue("wrong");
  expect(input).toBeDisabled();
  expect(screen.getByRole("button", { name: "下一页" })).toBeDisabled();
  const first = mocks.answer.mock.calls[0]!;
  fireEvent.click(screen.getByRole("button", { name: "重试原答案" }));
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledTimes(2));
  expect(mocks.answer.mock.calls[1]![1]).toEqual(first[1]);
});

it("词表跟读连点跳过只提交第一题", async () => {
  const next = {
    ...readAloudQuestion,
    id: "q2",
    position: 1,
    follow_along: {
      ...readAloudQuestion.follow_along,
      id: "q2",
      position: 2,
      word: "pear"
    }
  };
  const pagination = { total_pages: 1 };
  mocks.questions.mockResolvedValue({
    items: [readAloudQuestion, next],
    pagination
  });
  mocks.answer.mockImplementation(async () => {
    const advanced = { ...run, answered_count: 1 };
    mocks.run.mockResolvedValue(advanced);
    mocks.questions.mockResolvedValue({
      items: [skippedReadAloud, next],
      pagination
    });
    return { run: advanced, question: skippedReadAloud };
  });
  renderWithProviders(<LearningPractice id="run" />);
  const tap = { detail: 1, clientX: 301, clientY: 686 };
  fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }), tap);
  await screen.findByRole("heading", { name: /pear/ });
  const skip = screen.getByRole("button", { name: "跳过本题" });
  await waitFor(() => expect(skip).toBeEnabled());
  fireEvent.click(skip, { ...tap, detail: 2 });
  expect(mocks.answer).toHaveBeenCalledTimes(1);
});

it("纯跟读反馈齐全时确认率不计跳过题", async () => {
  const items = (["confirmed", "uncertain", "skipped"] as const).map(
    (outcome, i) => ({
      ...skippedReadAloud,
      id: `q${i}`,
      position: i,
      follow_along: {
        ...readAloudQuestion.follow_along,
        id: `q${i}`,
        position: i + 1
      },
      feedback: {
        ...skippedReadAloud.feedback,
        is_correct: i === 0,
        follow_along_outcome: outcome
      }
    })
  );
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    answered_count: 3,
    target_count: 3,
    correct_count: 1
  });
  mocks.questions.mockResolvedValue({ items, pagination: { total_pages: 1 } });
  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText("50%")).toBeVisible();
});

it("已确认题被撤回后展示服务端确认数，不用剩余反馈重算确认率", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    answered_count: 2,
    correct_count: 1
  });
  mocks.questions.mockResolvedValue({
    items: [
      {
        ...skippedReadAloud,
        content_available: false,
        feedback: null,
        follow_along: {
          ...readAloudQuestion.follow_along,
          content_available: false,
          word: ""
        }
      },
      {
        ...skippedReadAloud,
        id: "q2",
        position: 1,
        follow_along: {
          ...readAloudQuestion.follow_along,
          id: "q2",
          position: 2,
          word: "pear"
        },
        feedback: {
          ...skippedReadAloud.feedback,
          follow_along_outcome: "uncertain"
        }
      }
    ],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByRole("button", { name: /重练.*1/ });
  expect(screen.queryByText(/\d+%/)).toBeNull();
  expect(screen.getByText(/本轮已确认 1 题/)).toBeVisible();
});

it("纯跟读分开统计，未确认和跳过可以本机重练，不重评、不提交或重放撤回题", async () => {
  const items = (["confirmed", "uncertain", "skipped", "skipped"] as const).map(
    (outcome, i) => ({
      ...skippedReadAloud,
      id: `q${i}`,
      position: i,
      content_available: i !== 3,
      follow_along: {
        ...readAloudQuestion.follow_along,
        id: `q${i}`,
        position: i + 1,
        word: ["pass", "pear", "cat", "withdrawn"][i]!,
        content_available: i !== 3
      },
      feedback:
        i === 3
          ? null
          : {
              ...skippedReadAloud.feedback,
              is_correct: i === 0,
              follow_along_outcome: outcome
            }
    })
  );
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    target_count: 4,
    answered_count: 4,
    correct_count: 1,
    practice_mode: "mastery_v1"
  });
  mocks.questions.mockResolvedValue({ items, pagination: { total_pages: 1 } });
  renderWithProviders(<LearningPractice id="run" />);
  const review = await screen.findByRole("button", { name: /重练.*2/ });
  expect(screen.getByRole("button", { name: /未确认.*1/ })).toBeVisible();
  expect(screen.getByRole("button", { name: /已跳过.*1/ })).toBeVisible();
  expect(screen.queryByText(/\d+%/)).toBeNull();
  expect(screen.queryByText("withdrawn")).toBeNull();
  expect(screen.queryByText(/错题隔/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /未确认.*1/ }));
  expect(screen.getByText("pear")).toBeVisible();
  expect(screen.queryByText("cat")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /全部.*4/ }));
  fireEvent.click(review);
  expect(await screen.findByRole("heading", { name: /pear/ })).toBeVisible();
  expect(screen.getByText(/不计入成绩/)).toBeVisible();
  mocks.captureFollowAlong.mockResolvedValueOnce(new Blob(["local"]));
  fireEvent.click(screen.getByRole("button", { name: "开始录音" }));
  await screen.findByRole("button", { name: "听我的录音" });
  fireEvent.click(screen.getByRole("button", { name: "下一题" }));
  await screen.findByRole("heading", { name: /cat/ });
  fireEvent.click(screen.getByRole("button", { name: "跳过本题" }));
  expect(await screen.findByRole("button", { name: /重练.*2/ })).toBeVisible();
  expect(mocks.assessFollowAlong).not.toHaveBeenCalled();
  expect(mocks.answer).not.toHaveBeenCalled();
});

it.each(["skipped", "uncertain"] as const)(
  "replays the read-aloud answer (%s) and continues to spelling",
  async (outcome) => {
    const spoken = readAloudQuestion;
    const spelling = {
      ...question,
      id: "q2",
      position: 1,
      prompt: {
        definition: "梨",
        part_of_speech: "noun"
      }
    };
    const page = {
      items: [spoken, spelling],
      pagination: { total_pages: 1 }
    };
    mocks.questions.mockResolvedValue(page);
    mocks.answer
      .mockRejectedValueOnce(new RequestTimeoutError("POST"))
      .mockImplementationOnce(async () => {
        const answered = {
          ...spoken,
          answered: true,
          feedback: {
            answer_id: "saved",
            submitted_answer: "",
            accepted_answers: [],
            accepted_at: "2026-10-07T00:00:00Z",
            is_correct: false,
            follow_along_outcome: outcome
          }
        };
        const advanced = { ...run, answered_count: 1 };
        mocks.run.mockResolvedValue(advanced);
        mocks.questions.mockResolvedValue({
          ...page,
          items: [answered, spelling]
        });
        return { run: advanced, question: answered };
      });
    renderWithProviders(<LearningPractice id="run" />);
    let attemptId: string | null = null;
    if (outcome === "uncertain") {
      const wav = new Blob(["speech"], { type: "audio/wav" });
      mocks.captureFollowAlong.mockResolvedValueOnce(wav);
      mocks.assessFollowAlong.mockImplementationOnce(
        async (_run, _question, attempt_id) => {
          attemptId = attempt_id;
          return { attempt_id, outcome };
        }
      );
      fireEvent.click(await screen.findByRole("button", { name: "开始录音" }));
      await screen.findByText("这次跟读未确认");
      expect(screen.getByRole("button", { name: "重新录音" })).toBeEnabled();
      expect(mocks.assessFollowAlong).toHaveBeenCalledWith(
        "run",
        "q1",
        expect.any(String),
        wav,
        { signal: expect.any(AbortSignal) }
      );
      expect(mocks.answer).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "下一题" }));
    } else {
      fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }));
    }
    const retry = await screen.findByRole("button", { name: "重试加载进度" });
    expect(screen.queryByLabelText("英文拼写")).not.toBeInTheDocument();
    expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
      question_id: "q1",
      answer: "",
      follow_along_attempt_id: attemptId
    });
    fireEvent.click(retry);
    await screen.findByLabelText("英文拼写");
    expect(mocks.answer.mock.calls[1]![1]).toEqual(
      mocks.answer.mock.calls[0]![1]
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "1"
    );
    expect(
      screen.queryByRole("button", { name: "开始录音" })
    ).not.toBeInTheDocument();
  }
);

it.each([
  { state: "expired", kind: "spelling_zh_to_en" },
  { state: "cancelled", kind: "spelling_zh_to_en" },
  { state: "invalidated", kind: "spelling_zh_to_en" },
  { state: "expired", kind: "choice_zh_to_en" },
  { state: "invalidated", kind: "choice_zh_to_en" }
])(
  "handles an unconfirmed $kind answer after the run becomes $state",
  async ({ state, kind }) => {
    const current = { ...run, question_type: kind };
    mocks.run.mockResolvedValue(current);
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...question,
          ...(kind === "choice_zh_to_en"
            ? {
                options: [
                  { option_id: "a", spelling: "apple" },
                  { option_id: "b", spelling: "banana" },
                  { option_id: "c", spelling: "orange" },
                  { option_id: "d", spelling: "tomato" }
                ]
              }
            : {})
        }
      ],
      pagination: { total_pages: 2 }
    });
    mocks.answer
      .mockImplementationOnce(async () => {
        mocks.run.mockResolvedValue({ ...current, state });
        throw new Error("response lost");
      })
      .mockRejectedValueOnce(new HttpError(409, "本批次已不可作答"));
    renderWithProviders(<LearningPractice id="run" />);
    if (kind === "choice_zh_to_en") {
      fireEvent.click(await screen.findByRole("button", { name: "apple" }));
    } else {
      fireEvent.change(await screen.findByLabelText("英文拼写"), {
        target: { value: "apple" }
      });
      fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    }
    if (kind === "spelling_zh_to_en") {
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "下一页" })).toBeEnabled()
      );
      expect(
        screen.queryByRole("button", { name: "重试原答案" })
      ).not.toBeInTheDocument();
      expect(screen.queryByLabelText("英文拼写")).not.toBeInTheDocument();
      expect(mocks.answer).toHaveBeenCalledOnce();
      return;
    }
    const retry = await screen.findByRole("button", { name: "重试原答案" });
    expect(screen.getByRole("button", { name: "下一页" })).toBeDisabled();
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.answer).toHaveBeenCalledTimes(2));
    expect(mocks.answer.mock.calls[1]![1]).toEqual(
      mocks.answer.mock.calls[0]![1]
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "重试原答案" })
      ).not.toBeInTheDocument()
    );
    expect(screen.getByRole("button", { name: "下一页" })).toBeEnabled();
  }
);
it.each(["submit", "reveal"] as const)(
  "shows translation feedback before advancing after read-aloud (%s)",
  async (action) => {
    const reference = "Center the picture on the wall.";
    const submitted = action === "submit";
    const translation = {
      ...question,
      id: "q2",
      position: 1,
      prompt: null,
      translation: {
        clues: [{ text: "把画放在墙面正中央。", style: "balanced_fluency" }],
        stage: "answer",
        can_retry: false
      }
    } satisfies LearningQuestion;
    const choice = {
      ...question,
      id: "q3",
      position: 2,
      prompt: null,
      meaning_choice: {
        spelling: "banana",
        options: [
          { option_id: "a", definition: "香蕉" },
          { option_id: "b", definition: "梨" }
        ]
      }
    } satisfies LearningQuestion;
    const pagination = { total_pages: 1 };
    const initial = { ...run, target_count: 3, practice_mode: "mastery_v1" };
    mocks.run.mockResolvedValue(initial);
    mocks.questions.mockResolvedValue({
      items: [readAloudQuestion, translation, choice],
      pagination
    });
    mocks.answer.mockImplementationOnce(async () => {
      const advanced = { ...initial, answered_count: 1 };
      mocks.run.mockResolvedValue(advanced);
      mocks.questions.mockResolvedValue({
        items: [skippedReadAloud, translation, choice],
        pagination
      });
      if (!submitted) throw new RequestTimeoutError("POST");
      return { run: advanced, question: skippedReadAloud };
    });
    mocks.translation.mockResolvedValueOnce({
      run: {
        ...initial,
        answered_count: 2,
        correct_count: submitted ? 1 : 0
      },
      question: {
        ...translation,
        answered: true,
        translation: {
          ...translation.translation,
          stage: "complete",
          reference,
          ...(submitted && {
            first_answer: reference,
            first_assessment: { meaning: "correct", target_usage: "correct" }
          })
        },
        feedback: {
          answer_id: "translation-answer",
          submitted_answer: submitted ? reference : "",
          accepted_answers: [reference],
          accepted_at: "2026-12-07T00:00:00Z",
          is_correct: submitted
        }
      }
    });

    renderWithProviders(<LearningPractice id="run" />);
    fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }));
    const input = await screen.findByLabelText("英文译文");
    if (submitted) {
      fireEvent.change(input, { target: { value: reference } });
      fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    } else {
      fireEvent.click(screen.getByRole("button", { name: "跳过并看参考句" }));
    }

    await waitFor(() =>
      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "2"
      )
    );
    expect(
      screen.getByText(submitted ? "译意正确" : "已跳过")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "香蕉" })
    ).not.toBeInTheDocument();
    const nextButton = screen.getByRole("button", { name: "下一题" });
    await waitFor(() => expect(nextButton).toBeEnabled());
    fireEvent.click(nextButton);
    expect(
      await screen.findByRole("button", { name: "香蕉" })
    ).toBeInTheDocument();
  }
);

it.each([
  {
    withReadAloud: true,
    total: 4,
    otherTotal: 3,
    correctLabel: "答对或已确认",
    rate: "答对或已确认占比 25%"
  },
  {
    withReadAloud: false,
    total: 3,
    otherTotal: 2,
    correctLabel: "正确",
    rate: "答对占比 33%"
  }
])(
  "includes ungraded translations in mixed results (read-aloud: $withReadAloud)",
  async ({ withReadAloud, total, otherTotal, correctLabel, rate }) => {
    const correctSpelling = {
      ...question,
      id: "spelling",
      position: 1,
      answered: true,
      feedback: {
        answer_id: "spelling-answer",
        submitted_answer: "apple",
        accepted_answers: ["apple"],
        accepted_at: "2026-12-07T00:00:00Z",
        is_correct: true
      }
    } satisfies LearningQuestion;
    const skippedTranslation = {
      ...question,
      id: "translation-skipped",
      position: 2,
      prompt: null,
      answered: true,
      translation: {
        clues: [{ text: "把画放在墙面正中央。", style: "balanced_fluency" }],
        stage: "complete",
        can_retry: false,
        reference: "Center the picture on the wall."
      },
      feedback: {
        answer_id: "skipped-answer",
        submitted_answer: "",
        accepted_answers: ["Center the picture on the wall."],
        accepted_at: "2026-12-07T00:00:00Z",
        is_correct: false
      }
    } satisfies LearningQuestion;
    const uncertainTranslation = {
      ...skippedTranslation,
      id: "translation-uncertain",
      position: 3,
      translation: {
        ...skippedTranslation.translation,
        clues: [{ text: "打开门。", style: "balanced_fluency" }],
        reference: "Open the door.",
        first_answer: "Please open the door.",
        first_assessment: { meaning: "uncertain", target_usage: "uncertain" }
      },
      feedback: {
        ...skippedTranslation.feedback,
        answer_id: "uncertain-answer",
        submitted_answer: "Please open the door.",
        accepted_answers: ["Open the door."]
      }
    } satisfies LearningQuestion;
    const items = [
      ...(withReadAloud ? [skippedReadAloud] : []),
      correctSpelling,
      skippedTranslation,
      uncertainTranslation
    ].map((item, position) => ({ ...item, position }));
    mocks.run.mockResolvedValue({
      ...run,
      state: "completed",
      target_count: items.length,
      answered_count: items.length,
      correct_count: 1,
      translation_summary: {
        question_count: 2,
        meaning_correct_count: 0,
        meaning_needs_work_count: 0,
        skipped_count: 1,
        uncertain_count: 1,
        independent_count: 0,
        assisted_count: 0
      }
    });
    mocks.questions.mockResolvedValue({
      items,
      pagination: { total_pages: 1 }
    });

    renderWithProviders(<LearningPractice id="run" />);
    const filters = await screen.findByRole("group", { name: "筛选本页记录" });
    expect(
      within(filters).getByRole("button", { name: `全部 (${total})` })
    ).toBeInTheDocument();
    fireEvent.click(
      within(filters).getByRole("button", { name: `其他结果 (${otherTotal})` })
    );
    expect(
      screen.getByRole("img", {
        name: `${correctLabel} 1，其他结果 ${otherTotal}`
      })
    ).toBeInTheDocument();
    expect(screen.getByText(rate)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(otherTotal);
    expect(screen.getByText("把画放在墙面正中央。")).toBeInTheDocument();
    expect(screen.getByText("打开门。")).toBeInTheDocument();
    expect(screen.queryByText("苹果")).not.toBeInTheDocument();
  }
);

it("uses graded answers for a translation-only batch from a mixed plan", async () => {
  const reference = "Open the door.";
  const skipped = {
    ...question,
    prompt: null,
    answered: true,
    translation: {
      stage: "complete",
      can_retry: false,
      clues: [{ text: "打开门。", style: "balanced_fluency" }],
      reference
    },
    feedback: {
      answer_id: "skipped",
      submitted_answer: "",
      accepted_answers: [reference],
      accepted_at: "2026-12-07T00:00:00Z",
      is_correct: false
    }
  } satisfies LearningQuestion;
  const correct = {
    ...skipped,
    id: "q2",
    position: 1,
    translation: {
      ...skipped.translation,
      clues: [{ text: "关上门。", style: "balanced_fluency" }],
      reference: "Close the door.",
      first_answer: "Close the door.",
      first_assessment: { meaning: "correct", target_usage: "correct" }
    },
    feedback: {
      ...skipped.feedback,
      answer_id: "correct",
      submitted_answer: "Close the door.",
      accepted_answers: ["Close the door."],
      is_correct: true
    }
  } satisfies LearningQuestion;
  mocks.plansDetail.mockResolvedValue({
    ...sourceRepairPlan(),
    question_types: [
      "spelling_zh_to_en",
      "follow_along",
      "translation_zh_to_en"
    ]
  });
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    answered_count: 2,
    correct_count: 1,
    translation_summary: {
      question_count: 2,
      meaning_correct_count: 1,
      meaning_needs_work_count: 0,
      skipped_count: 1,
      uncertain_count: 0,
      independent_count: 1,
      assisted_count: 0
    }
  });
  mocks.questions.mockResolvedValue({
    items: [skipped, correct],
    pagination: { total_pages: 1 }
  });

  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText("正确率 100%")).toBeInTheDocument();
  const filters = screen.getByRole("group", { name: "筛选本页记录" });
  expect(
    within(filters).getByRole("button", { name: "回答有误 (0)" })
  ).toBeInTheDocument();
});

it("completion is server-owned and zero correct still displays completed", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    answered_count: 2,
    correct_count: 0,
    completion_id: "completion"
  });
  mocks.questions.mockResolvedValue({
    items: [],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  expect(
    await screen.findByRole("heading", { name: "本批次已完成" })
  ).toBeInTheDocument();
  expect(screen.getByText(/正确率 0%/)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "提交答案" })
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/领取|获得天生币/)).not.toBeInTheDocument();
});
it("marks the page scope and shows an empty state when filtering a different page's mistakes", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    target_count: 51,
    answered_count: 51,
    correct_count: 50
  });
  const completed = {
    ...question,
    answered: true,
    feedback: {
      answer_id: "answer",
      submitted_answer: "apple",
      is_correct: true,
      accepted_at: "2026-12-05T00:00:00Z",
      accepted_answers: ["apple"]
    }
  };
  mocks.questions.mockImplementation(async (_id, { page }) => ({
    items:
      page === 1
        ? [completed]
        : [
            {
              ...completed,
              id: "q51",
              position: 50,
              prompt: { definition: "香蕉", part_of_speech: "noun" },
              feedback: {
                ...completed.feedback,
                is_correct: false,
                accepted_answers: ["banana"]
              }
            }
          ],
    pagination: { total_pages: 2 }
  }));
  renderWithProviders(<LearningPractice id="run" />);
  const filters = await screen.findByRole("group", { name: "筛选本页记录" });
  fireEvent.click(within(filters).getByRole("button", { name: /回答有误.*0/ }));
  expect(screen.getByText("本页没有符合筛选条件的记录。")).toBeInTheDocument();
  expect(screen.queryByText("苹果")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "下一页" }));
  expect(await screen.findByText(/香蕉/)).toBeInTheDocument();
});

it.each(["spelling", "choice"])(
  "keeps the submitted %s question visible with the server's feedback until continuing",
  async (kind) => {
    const first =
      kind === "choice"
        ? {
            ...question,
            options: [
              { option_id: "a", spelling: "apple" },
              { option_id: "b", spelling: "pear" }
            ]
          }
        : question;
    const next = { ...question, id: "q2", position: 1 };
    mocks.questions.mockResolvedValue({
      items: [first, next],
      pagination: { total_pages: 1 }
    });
    mocks.answer.mockImplementationOnce(async () => {
      const updatedRun = { ...run, answered_count: 1 };
      const graded = {
        ...first,
        answered: true,
        feedback: {
          answer_id: "receipt",
          submitted_answer: kind === "choice" ? "b" : "aple",
          is_correct: false,
          accepted_at: "2026-12-05T00:00:00Z",
          accepted_answers: ["apple"],
          ...(kind === "choice" ? { correct_option_id: "a" } : {})
        }
      };
      mocks.run.mockResolvedValue(updatedRun);
      mocks.questions.mockResolvedValue({
        items: [graded, next],
        pagination: { total_pages: 1 }
      });
      return {
        ...graded.feedback,
        question_id: first.id,
        run: updatedRun,
        question: graded
      };
    });
    renderWithProviders(<LearningPractice id="run" />);
    if (kind === "choice") {
      await screen.findByRole("button", { name: "pear" });
      fireEvent.keyDown(window, { key: "2" });
      expect(mocks.answer.mock.calls[0]![1]).toMatchObject({ answer: "b" });
    } else {
      fireEvent.change(await screen.findByLabelText("英文拼写"), {
        target: { value: "aple" }
      });
      fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    }
    const nextButton = await screen.findByRole("button", { name: "下一题" });
    expect(
      screen.getByRole("heading", { name: /第 1 题/ })
    ).toBeInTheDocument();
    if (kind === "choice") {
      expect(
        screen.getByRole("button", { name: /正确答案.*apple/ })
      ).toBeDisabled();
    } else {
      expect(screen.getByRole("status")).toHaveTextContent("正确答案：apple");
      expect(screen.getByRole("status")).toHaveTextContent("你的答案：aple");
    }
    await waitFor(() => expect(nextButton).toBeEnabled());
    fireEvent.click(nextButton);
    expect(
      await screen.findByRole("heading", { name: /第 2 题/ })
    ).toBeInTheDocument();
    expect(mocks.answer).toHaveBeenCalledTimes(1);
  }
);

it("个人任务为空时就近提供创建入口，归档区不显示该操作", async () => {
  mocks.plansList.mockResolvedValue({
    items: [],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningTaskList />);
  const personal = within(
    await screen.findByRole("region", { name: "个人任务" })
  );
  expect(
    await personal.findByRole("link", { name: "创建任务" })
  ).toHaveAttribute("href", "/student/tasks/new");
  fireEvent.click(personal.getByRole("button", { name: "已归档" }));
  expect(await personal.findByText("没有已归档的任务")).toBeVisible();
  expect(personal.queryByRole("link", { name: "创建任务" })).toBeNull();
});
it("个人任务保留进度和查看入口，归档空态不提示创建任务", async () => {
  const plan = sourceRepairPlan();
  mocks.plansList
    .mockResolvedValueOnce({ items: [plan], pagination: { total_pages: 1 } })
    .mockResolvedValueOnce({ items: [], pagination: { total_pages: 1 } });
  renderWithProviders(<LearningTaskList />);

  const task = await screen.findByRole("link", { name: "查看任务：来源恢复" });
  expect(task).toHaveAttribute("href", "/student/tasks/task");
  const card = within(task.closest("li")!);
  expect(card.getByRole("heading", { level: 3 })).toHaveTextContent(
    plan.task.name
  );
  expect(card.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  const info = card.getByText(/1 个词表/);
  expect(info).not.toBeVisible();
  fireEvent.click(card.getByText("任务信息"));
  expect(info).toBeVisible();
  expect(screen.getByRole("link", { name: "创建任务" })).toHaveAttribute(
    "href",
    "/student/tasks/new"
  );

  fireEvent.click(screen.getByRole("button", { name: "已归档" }));
  expect(await screen.findByText("没有已归档的任务")).toBeVisible();
  expect(screen.queryByText("来源恢复")).not.toBeInTheDocument();
  expect(mocks.plansList).toHaveBeenLastCalledWith(
    { page: 1, state: "archived" },
    expect.anything()
  );
});

it("从个人任务详情返回后恢复两个列表的筛选、页码和滚动位置", async () => {
  const plan = sourceRepairPlan();
  const archived = {
    ...plan,
    status: "archived",
    task: { ...plan.task, state: "archived" }
  };
  mocks.plansList.mockImplementation(async ({ state, page }) => ({
    items: state === "archived" && page === 2 ? [archived] : [],
    pagination: { total_pages: 2 }
  }));
  mocks.plansDetail.mockResolvedValue(archived);
  vi.stubGlobal("scrollY", 640);
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const wrap = (detail: boolean) => (
    <div onClick={(event) => event.preventDefault()}>
      {detail ? <LearningTaskPage id="task" /> : <LearningTaskList />}
    </div>
  );
  try {
    const view = renderWithProviders(wrap(false));
    fireEvent.click(await screen.findByRole("button", { name: "历史任务" }));
    fireEvent.click(screen.getByRole("button", { name: "已归档" }));
    fireEvent.click(await screen.findByRole("button", { name: "下一页" }));
    fireEvent.click(
      await screen.findByRole("link", { name: "查看任务：来源恢复" })
    );
    view.rerender(wrap(true));
    fireEvent.click(await screen.findByRole("link", { name: "我的任务" }));

    let resolveClassWork!: (value: { items: []; total: number }) => void;
    mocks.classWork
      .mockRejectedValueOnce(new Error("offline"))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveClassWork = resolve;
          })
      );
    view.rerender(wrap(false));
    expect(screen.getByRole("button", { name: "历史任务" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: "已归档" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await screen.findByRole("link", { name: "查看任务：来源恢复" });
    expect(mocks.plansList).toHaveBeenLastCalledWith(
      { page: 2, state: "archived" },
      expect.anything()
    );
    expect(mocks.classWork).toHaveBeenLastCalledWith(expect.anything(), {
      page: 1,
      page_size: 8,
      history: true
    });
    const retry = await screen.findByRole("button", { name: "重试" });
    await act(async () => {
      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() => resolve())
      );
    });
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent.click(retry);
    await act(async () => resolveClassWork({ items: [], total: 0 }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 640));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  } finally {
    scrollTo.mockRestore();
    vi.unstubAllGlobals();
  }
});

it.each([true, false])(
  "个人每日任务仅用当天轮次计算主进度（同日=%s）",
  async (sameDay) => {
    const plan = sourceRepairPlan();
    mocks.plansList.mockResolvedValue({
      items: [
        {
          ...plan,
          task: { ...plan.task, task_type: "daily", daily_question_count: 5 },
          current_run: {
            ...run,
            business_day: sameDay ? plan.business_day : "2026-10-29",
            answered_count: 2,
            target_count: 5
          }
        }
      ],
      pagination: { total_pages: 1 }
    });
    renderWithProviders(<LearningTaskList />);
    await screen.findByRole("heading", { name: plan.task.name });
    const cycle = screen.getByText(/已跨天确认 1\/4/);
    expect(cycle).not.toBeVisible();
    if (sameDay) {
      expect(screen.getByText(/今日已答 2\/5/)).toBeVisible();
      expect(
        screen.getByRole("progressbar", { name: "今日进度" })
      ).toHaveAttribute("aria-valuemax", "5");
    } else {
      expect(screen.getByText(/每日 5 题/)).toBeVisible();
      expect(
        screen.queryByRole("progressbar", { name: "今日进度" })
      ).not.toBeInTheDocument();
    }
    fireEvent.click(screen.getByText("任务信息"));
    expect(cycle).toBeVisible();
  }
);

it("read failure never becomes an empty successful task list", async () => {
  mocks.list.mockRejectedValue(new Error("offline"));
  renderWithProviders(<LearningTaskList />);
  expect(await screen.findByRole("alert")).toHaveTextContent("offline");
  expect(screen.queryByText(/暂无任务/)).not.toBeInTheDocument();
});
it("switching account aborts the old operation and ignores its result", async () => {
  let resolve!: (v: unknown) => void;
  mocks.answer.mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      })
  );
  const rendered = renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledOnce());
  const signal = mocks.answer.mock.calls[0]![2].signal;
  mocks.user = { id: "learner-b", roles: ["student"] };
  rendered.rerender(<LearningPractice id="run" />);
  expect(signal.aborted).toBe(true);
  resolve({});
  expect(await screen.findByLabelText("英文拼写")).toHaveValue("");
});

it("old API 404 is explicitly unavailable and does not fall back to mock tasks", async () => {
  const { HttpError } = await import("@tsz/api-client");
  mocks.list.mockRejectedValue(new HttpError(404, "not found"));
  renderWithProviders(<LearningTaskList />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "学习功能尚未就绪或该记录不存在"
  );
  expect(screen.queryByText(/暂无任务/)).not.toBeInTheDocument();
});

const recoveredQuestion = {
  ...question,
  answered: true,
  feedback: {
    answer_id: "saved-answer",
    submitted_answer: "apple",
    is_correct: true,
    accepted_at: "2026-12-05T00:00:00Z",
    accepted_answers: ["apple"]
  }
};

it("桌面拼写可直接输入，切换键盘和连续换题都能接着打字", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  const context = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(null);
  try {
    mocks.run.mockResolvedValue({
      ...run,
      question_type: "form_spelling_zh_to_en"
    });
    mocks.capabilities.mockResolvedValue({
      practice_features: ["spelling_handwriting_v1"]
    });
    mocks.answer.mockImplementation(async () => {
      mocks.questions.mockResolvedValue({
        items: [recoveredQuestion, { ...question, id: "q2", position: 1 }],
        pagination: { total_pages: 1 }
      });
      return { question: recoveredQuestion };
    });
    renderWithProviders(<LearningPractice id="run" />);
    const input = await screen.findByLabelText("英文拼写");
    expect(input).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "使用手写" }));
    fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
    const active = screen.getByLabelText("英文拼写");
    expect(active).toHaveFocus();
    fireEvent.change(active, { target: { value: "apple" } });
    expect(fireEvent.keyDown(active, { key: "Enter", repeat: true })).toBe(
      false
    );
    expect(fireEvent.keyDown(active, { key: "Enter", isComposing: true })).toBe(
      false
    );
    fireEvent.submit(active.closest("form")!);
    const next = await screen.findByRole("button", { name: "下一题" });
    await waitFor(() => expect(next).toHaveFocus());
    expect(fireEvent.keyDown(next, { key: "Enter", repeat: true })).toBe(false);
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    vi.stubGlobal("scrollY", 58);
    fireEvent.click(next);
    await screen.findByRole("heading", { name: /第 2 题/ });
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(screen.getByLabelText("英文拼写")).toHaveFocus();
    expect(screen.getByLabelText("英文拼写")).toHaveValue("");
    expect(mocks.answer).toHaveBeenCalledOnce();
  } finally {
    context.mockRestore();
    vi.unstubAllGlobals();
  }
});

it("新设备打开续练页时等页面解除 inert 再聚焦，不抢走用户选中的控件", async () => {
  const { rerender } = renderWithProviders(
    <div inert>
      <LearningPractice id="run" />
    </div>
  );
  const input = await screen.findByLabelText("英文拼写");
  expect(input).not.toHaveFocus();
  rerender(
    <div>
      <LearningPractice id="run" />
    </div>
  );
  await waitFor(() => expect(input).toHaveFocus());
  const exit = screen.getByRole("link", { name: "退出练习" });
  exit.focus();
  rerender(
    <div inert>
      <LearningPractice id="run" />
    </div>
  );
  rerender(
    <div>
      <LearningPractice id="run" />
    </div>
  );
  expect(exit).toHaveFocus();
});

async function spellingFeedbackBeforeHandoff() {
  const second = {
    ...question,
    id: "q2",
    position: 1,
    prompt: { definition: "旧设备的下一题", part_of_speech: "noun" }
  };
  const third = {
    ...question,
    id: "q3",
    position: 2,
    prompt: { definition: "最新待答题", part_of_speech: "noun" }
  };
  const firstPage = {
    items: [recoveredQuestion, second, third],
    pagination: { page: 1, page_size: 50, total: 3, total_pages: 1 }
  };
  const latest = {
    ...firstPage,
    items: [recoveredQuestion, { ...second, answered: true }, third]
  };
  mocks.run.mockResolvedValue({ ...run, target_count: 3, answered_count: 1 });
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue(firstPage);
    return { question: recoveredQuestion };
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const advance = await screen.findByRole("button", { name: "下一题" });
  await waitFor(() => expect(advance).toBeEnabled());
  mocks.run.mockResolvedValue({ ...run, target_count: 3, answered_count: 2 });
  mocks.questions.mockResolvedValue(latest);
  return { advance, latest, firstPage };
}

it("批次已前进但题页仍旧时重新读取，持续不一致不能开放旧题", async () => {
  const { advance, firstPage, latest } = await spellingFeedbackBeforeHandoff();
  mocks.questions.mockResolvedValue(firstPage);
  const reads = mocks.questions.mock.calls.length;
  fireEvent.click(advance);
  const retry = await screen.findByRole("button", { name: "重试" });
  expect(mocks.questions).toHaveBeenCalledTimes(reads + 2);
  expect(screen.queryByText("旧设备的下一题")).not.toBeInTheDocument();
  mocks.questions.mockResolvedValue(latest);
  fireEvent.click(retry);
  await screen.findByText("最新待答题");
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it.each(["继续", "恢复", "完成"])(
  "分页拼写%s时先读批次再取题页，跳过另一端刚答完的题",
  async (action) => {
    const pagination = { page: 1, page_size: 50, total: 51, total_pages: 2 };
    const items = Array.from({ length: 50 }, (_, i) => ({
      ...question,
      id: `q${i + 1}`,
      position: i
    }));
    const batch = { ...run, target_count: 51 };
    const firstPage = {
      pagination,
      items: [recoveredQuestion, ...items.slice(1)]
    };
    mocks.run.mockResolvedValue(batch);
    mocks.questions.mockResolvedValue({ pagination, items });
    mocks.answer.mockImplementationOnce(async () => {
      mocks.run.mockResolvedValue({ ...batch, answered_count: 1 });
      mocks.questions.mockResolvedValue(firstPage);
      return { question: recoveredQuestion };
    });
    renderWithProviders(<LearningPractice id="run" />);
    fireEvent.change(await screen.findByLabelText("英文拼写"), {
      target: { value: "apple" }
    });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    const advance = await screen.findByRole("button", { name: "下一题" });
    await waitFor(() => expect(advance).toBeEnabled());
    if (action === "恢复") {
      fireEvent.click(advance);
      await screen.findByRole("heading", { name: /第 2 题/ });
    }
    let finish!: () => void;
    mocks.run.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => {
            if (action === "完成") {
              mocks.run.mockResolvedValue({
                ...batch,
                state: "completed",
                answered_count: 51
              });
              mocks.questions.mockResolvedValue({
                pagination,
                items: firstPage.items.map((q) => ({ ...q, answered: true }))
              });
              resolve({ ...batch, answered_count: 50 });
              return;
            }
            mocks.questions.mockResolvedValue({
              pagination,
              items: firstPage.items.map((q) =>
                q.id === "q2" ? { ...q, answered: true } : q
              )
            });
            resolve({ ...batch, answered_count: 2 });
          };
        })
    );
    if (action === "恢复")
      fireEvent(
        window,
        new PageTransitionEvent("pageshow", { persisted: true })
      );
    else fireEvent.click(advance);
    await act(async () => finish());
    if (action === "完成") {
      await screen.findByRole("heading", { name: "本批次已完成" });
    } else {
      await screen.findByRole("heading", { name: /第 3 题/ });
      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuenow",
        "2"
      );
    }
    expect(mocks.answer).toHaveBeenCalledOnce();
  }
);

it("题页已全答但批次读取较早时，自动再核对后显示总结", async () => {
  const { advance, latest } = await spellingFeedbackBeforeHandoff();
  mocks.run
    .mockResolvedValueOnce({ ...run, target_count: 3, answered_count: 2 })
    .mockResolvedValue({
      ...run,
      target_count: 3,
      answered_count: 3,
      state: "completed"
    });
  mocks.questions.mockResolvedValue({
    ...latest,
    items: latest.items.map((q) => ({ ...q, answered: true }))
  });
  fireEvent.click(advance);
  await screen.findByRole("heading", { name: "本批次已完成" });
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("后台同步读到旧题页时即使批次不再变化也能恢复", async () => {
  const pagination = { page: 1, page_size: 50, total: 2, total_pages: 1 };
  const second = { ...question, id: "q2", position: 1 };
  const stale = { items: [question, second], pagination };
  mocks.questions.mockResolvedValue(stale);
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");
  mocks.run.mockResolvedValue({ ...run, answered_count: 1 });
  mocks.questions
    .mockResolvedValueOnce(stale)
    .mockResolvedValue({ items: [recoveredQuestion, second], pagination });
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(mocks.answer).not.toHaveBeenCalled();
});

it("离线继续时保留反馈并提示联网，恢复后可主动继续", async () => {
  const { advance } = await spellingFeedbackBeforeHandoff();
  onlineManager.setOnline(false);
  try {
    fireEvent.click(advance);
    expect(await screen.findByText(/离线/)).toBeVisible();
    expect(screen.getByDisplayValue("apple")).toHaveAttribute("readonly");
    expect(advance).toBeEnabled();
  } finally {
    await act(async () => onlineManager.setOnline(true));
  }
  fireEvent.click(advance);
  await screen.findByText("最新待答题");
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("另一设备答题后，未失焦的反馈页继续前重新核对进度，不能先展示旧题", async () => {
  const { advance, latest } = await spellingFeedbackBeforeHandoff();
  let finish!: () => void;
  mocks.questions.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve(latest);
      })
  );
  fireEvent.click(advance);
  expect(screen.queryByText("旧设备的下一题")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "下一题" })
  ).not.toBeInTheDocument();
  const waiting = screen.getByLabelText("英文拼写");
  expect(waiting).toHaveFocus();
  fireEvent.change(waiting, { target: { value: "x" } });
  fireEvent.submit(waiting.closest("form")!);
  expect(mocks.answer).toHaveBeenCalledOnce();
  await act(async () => finish());
  await screen.findByText("最新待答题");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  expect(getReloadProtection(window).getState()).toBe("clean");
  expect(screen.getByLabelText("英文拼写")).toHaveValue("");
  expect(screen.getByLabelText("英文拼写")).toHaveFocus();
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("触屏继续时在点击手势内聚焦，核对期间不能提交，题目没变则保留首字母", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const { advance, firstPage } = await spellingFeedbackBeforeHandoff();
  mocks.run.mockResolvedValue({ ...run, target_count: 3, answered_count: 1 });
  let finish!: () => void;
  mocks.questions.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve(firstPage);
      })
  );
  fireEvent.click(advance);
  const input = screen.getByLabelText("英文拼写");
  expect(input).toHaveFocus();
  fireEvent.change(input, { target: { value: "a" } });
  fireEvent.submit(input.closest("form")!);
  expect(mocks.answer).toHaveBeenCalledOnce();
  expect(getReloadProtection(window).getState()).toBe("dirty");
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  onTestFinished(() => confirm.mockRestore());
  fireEvent.click(screen.getByRole("link", { name: "退出练习" }));
  expect(confirm).toHaveBeenCalledOnce();
  expect(input).toHaveValue("a");
  await act(async () => finish());
  await screen.findByText("旧设备的下一题");
  expect(screen.getByLabelText("英文拼写")).toBe(input);
  expect(input).toHaveValue("a");
  expect(input).toHaveFocus();
});

it("另一设备已完成本轮，继续后直接展示总结，不回到缓存的拼写题", async () => {
  const { advance, latest } = await spellingFeedbackBeforeHandoff();
  mocks.questions.mockResolvedValue({
    ...latest,
    items: latest.items.map((q) => ({ ...q, answered: true }))
  });
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    target_count: 3,
    answered_count: 3,
    correct_count: 3
  });
  fireEvent.click(advance);
  await screen.findByRole("heading", { name: "本批次已完成" });
  expect(screen.queryByLabelText("英文拼写")).not.toBeInTheDocument();
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("跨设备核对失败不能用旧题作答，重试只读取进度", async () => {
  const { advance } = await spellingFeedbackBeforeHandoff();
  mocks.questions.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(advance);
  const retry = await screen.findByRole("button", { name: "重试" });
  expect(screen.getByLabelText("英文拼写")).toHaveAttribute("readonly");
  expect(screen.queryByText("旧设备的下一题")).not.toBeInTheDocument();
  fireEvent.click(retry);
  const next = await screen.findByRole("button", { name: "下一题" });
  await waitFor(() => expect(next).toBeEnabled());
  fireEvent.click(next);
  await screen.findByText("最新待答题");
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("两台设备都停在未答题时自动接上新进度，编辑中的草稿不触发轮询", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");
  mocks.run.mockResolvedValue({ ...run, answered_count: 1 });
  mocks.questions.mockResolvedValue({
    items: [recoveredQuestion, { ...question, id: "q2", position: 1 }],
    pagination: { total_pages: 1 }
  });
  await act(async () => vi.advanceTimersByTimeAsync(15000).then(() => {}));
  await screen.findByRole("heading", { name: /第 2 题/ });
  const input = screen.getByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "he" } });
  const count = mocks.run.mock.calls.length;
  await act(async () => vi.advanceTimersByTimeAsync(30000).then(() => {}));
  expect(mocks.run).toHaveBeenCalledTimes(count);
  expect(input).toHaveValue("he");
  expect(mocks.answer).not.toHaveBeenCalled();
});

it("从浏览器往返缓存恢复时更新同一批次，不提交答案", async () => {
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");
  mocks.run.mockResolvedValue({ ...run, answered_count: 1 });
  mocks.questions.mockResolvedValue({
    items: [recoveredQuestion, { ...question, id: "q2", position: 1 }],
    pagination: { total_pages: 1 }
  });
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  expect(mocks.answer).not.toHaveBeenCalled();
});

it("a lost response shows recovered feedback before starting the next answer", async () => {
  mocks.answer.mockImplementation(async () => {
    mocks.questions.mockResolvedValue({
      items: [recoveredQuestion, { ...question, id: "q2", position: 1 }],
      pagination: { total_pages: 1 }
    });
    mocks.run.mockResolvedValue({ ...run, answered_count: 1 });
    throw new Error("response lost");
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const nextQuestion = await screen.findByRole("button", { name: "下一题" });
  expect(screen.getByRole("heading", { name: /第 1 题/ })).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "重试原答案" })
  ).not.toBeInTheDocument();
  await waitFor(() => expect(nextQuestion).toBeEnabled());
  fireEvent.click(nextQuestion);
  await screen.findByRole("heading", { name: /第 2 题/ });
  await waitFor(() =>
    expect(screen.getByLabelText("英文拼写")).toHaveValue("")
  );
  expect(screen.getByRole("button", { name: "提交答案" })).toBeDisabled();
});

it("delayed server recovery of the last answer unlocks the next page", async () => {
  mocks.run.mockResolvedValue({ ...run, target_count: 21 });
  mocks.questions.mockResolvedValue({
    items: [{ ...question, position: 19 }],
    pagination: { total_pages: 2 }
  });
  mocks.answer.mockImplementation(async () => {
    mocks.questions.mockRejectedValue(new Error("questions offline"));
    throw new Error("response lost");
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("button", { name: "重试" });
  mocks.questions.mockResolvedValue({
    items: [{ ...question, position: 19, answered: true }],
    pagination: { total_pages: 2 }
  });
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "下一页" })).toBeEnabled()
  );
  expect(screen.queryByText(/结果未确认/)).not.toBeInTheDocument();
  mocks.questions.mockResolvedValue({
    items: [{ ...question, id: "q2", position: 20 }],
    pagination: { total_pages: 2 }
  });
  fireEvent.click(screen.getByRole("button", { name: "定位可答题" }));
  expect(await screen.findByLabelText("英文拼写")).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "重试原答案" })
  ).not.toBeInTheDocument();
  expect(mocks.answer).toHaveBeenCalledOnce();
});
it("a background confirmation cannot submit the next question with an empty draft", async () => {
  const { QueryClient, QueryClientProvider } =
    await import("@tanstack/react-query");
  const { render, act } = await import("@testing-library/react");
  mocks.answer.mockRejectedValue(new Error("response lost"));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <LearningPractice id="run" />
    </QueryClientProvider>
  );
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByRole("button", { name: "重试原答案" });
  const confirmed = {
    items: [
      recoveredQuestion,
      {
        ...question,
        id: "q2",
        position: 1,
        prompt: { definition: "香蕉", part_of_speech: "noun" }
      }
    ],
    pagination: { total_pages: 1 }
  };
  mocks.questions.mockResolvedValue(confirmed);
  await act(async () => {
    client.setQueryData(
      ["learning", "learner-a", "questions", "run", 1],
      confirmed
    );
  });
  const nextQuestion = await screen.findByRole("button", { name: "下一题" });
  expect(screen.getByRole("heading", { name: /第 1 题/ })).toBeInTheDocument();
  fireEvent.click(nextQuestion);
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(screen.getByLabelText("英文拼写")).toHaveValue("");
  expect(screen.getByRole("button", { name: "提交答案" })).toBeDisabled();
  fireEvent.submit(screen.getByLabelText("英文拼写").closest("form")!);
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("拼写原请求失权后先按原键核对，再允许后续翻译题作答", async () => {
  mocks.answer
    .mockImplementationOnce(async () => {
      mocks.questions.mockResolvedValue({
        items: [
          { ...question, content_available: false, prompt: null },
          {
            ...question,
            id: "q2",
            position: 1,
            translation: {
              stage: "answer",
              clues: [{ text: "下一个句子", kind: "answer" }],
              can_retry: false
            }
          }
        ],
        pagination: { total_pages: 1 }
      });
      throw new Error("lost");
    })
    .mockRejectedValueOnce(new HttpError(409, "来源不可用"));
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const retry = await screen.findByRole("button", { name: "重试原答案" });
  expect(screen.queryByText("下一个句子")).not.toBeInTheDocument();
  expect(screen.queryByDisplayValue("apple")).not.toBeInTheDocument();
  expect(screen.getAllByRole("link")).toHaveLength(1);
  fireEvent.click(retry);
  await screen.findByText("下一个句子");
  expect(mocks.answer.mock.calls[1]![1]).toEqual(
    mocks.answer.mock.calls[0]![1]
  );
});

it.each([
  ["han", ["hand"], "末尾漏写了 d"],
  ["handd", ["hand"], "多写了一个 d"],
  ["hanxd", ["hand"], "多写了 x"],
  ["hend", ["hand"], "把 e 改为 a"],
  ["hnad", ["hand"], "n 和 a 的顺序颠倒了"],
  ["aple", ["apple"], "少写了一个 p"],
  ["colur", ["color", "colour"], null],
  ["Hand", ["hand"], null],
  ["hand", ["hand"], null],
  ["icecream", ["ice cream"], null],
  ["dont", ["don't"], null],
  ["desk", ["hand"], null],
  ["不确定", ["hand"], null]
] as const)(
  "根据判题反馈解释 %s，歧义时不猜测",
  async (submitted, accepted, detail) => {
    const graded = {
      ...recoveredQuestion,
      feedback: {
        ...recoveredQuestion.feedback,
        submitted_answer: submitted,
        accepted_answers: accepted,
        is_correct: submitted === "hand"
      }
    };
    mocks.answer.mockImplementation(async () => {
      mocks.questions.mockResolvedValue({
        items: [graded],
        pagination: { total_pages: 1 }
      });
      return { question: graded };
    });
    renderWithProviders(<LearningPractice id="run" />);
    fireEvent.change(await screen.findByLabelText("英文拼写"), {
      target: { value: submitted }
    });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(
      graded.feedback.is_correct
        ? "正确"
        : submitted === "不确定"
          ? "不确定"
          : "回答有误"
    );
    for (const word of accepted) expect(status.textContent).toContain(word);
    if (detail) expect(status).toHaveTextContent(detail);
    else expect(status.textContent).not.toMatch(/漏写|多写|少写|改为|顺序颠倒/);
    if (submitted === "handd") expect(status.querySelector("del")).toBeNull();
    if (submitted === "hanxd")
      expect(status.querySelector("del")).toHaveTextContent(/^x$/);
    if (graded.feedback.is_correct)
      expect(status.textContent?.match(/hand/g)).toHaveLength(1);
  }
);

it.each(["apple", "aple"])(
  "拼写 %s 判题后原输入框只读，点下一题才清空并切题",
  async (typed) => {
    const graded = {
      ...recoveredQuestion,
      feedback: {
        ...recoveredQuestion.feedback,
        submitted_answer: typed,
        is_correct: typed === "apple"
      }
    };
    mocks.answer.mockImplementationOnce(async () => {
      mocks.questions.mockResolvedValue({
        items: [graded, { ...question, id: "q2", position: 1 }],
        pagination: { total_pages: 1 }
      });
      return { question: graded };
    });
    renderWithProviders(<LearningPractice id="run" />);
    const input = await screen.findByLabelText("英文拼写");
    const heading = screen.getByRole("heading", { name: /第 1 题/ });
    const submit = screen.getByRole("button", { name: "提交答案" });
    const row = submit.parentElement;
    fireEvent.change(input, { target: { value: typed } });
    fireEvent.click(submit);
    const next = await screen.findByRole("button", { name: "下一题" });
    await waitFor(() => expect(next).toBeEnabled());
    expect(screen.getByRole("heading", { name: /第 1 题/ })).toBe(heading);
    expect(screen.getByLabelText("英文拼写")).toBe(input);
    expect(input).toHaveAttribute("readonly");
    expect(input).toHaveValue(typed);
    expect(next.parentElement).toBe(row);
    expect(
      screen.queryByRole("button", { name: "提交答案" })
    ).not.toBeInTheDocument();
    if (typed === "aple")
      expect(screen.getByText("少写了一个 p")).toBeVisible();
    fireEvent.submit(input.closest("form")!);
    expect(mocks.answer).toHaveBeenCalledOnce();
    fireEvent.click(next);
    await screen.findByRole("heading", { name: /第 2 题/ });
    const fresh = screen.getByLabelText("英文拼写");
    expect(fresh).not.toHaveAttribute("readonly");
    expect(fresh).toHaveValue("");
    expect(screen.queryByText("少写了一个 p")).not.toBeInTheDocument();
  }
);

it("同位置双击提交不会跳过拼写反馈，明确继续才能换题", async () => {
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [recoveredQuestion, { ...question, id: "q2", position: 1 }],
      pagination: { total_pages: 1 }
    });
    return { question: recoveredQuestion };
  });
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "apple" } });
  const point = { clientX: 280, clientY: 420, detail: 1 };
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }), point);
  const next = await screen.findByRole("button", { name: "下一题" });
  await waitFor(() => expect(next).toBeEnabled());
  const reads = mocks.questions.mock.calls.length;
  fireEvent.click(next, { ...point, detail: 2 });
  expect(mocks.questions).toHaveBeenCalledTimes(reads);
  expect(screen.getByLabelText("英文拼写")).toBe(input);
  expect(input).toHaveAttribute("readonly");
  expect(screen.getByRole("button", { name: "下一题" })).toBe(next);
  fireEvent.click(next);
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("不确定在本题揭示答案，不把协议占位当作学生输入，最后一题手动查看总结", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    practice_mode: "mastery_v1",
    target_count: 1
  });
  const graded = {
    ...recoveredQuestion,
    feedback: {
      ...recoveredQuestion.feedback,
      is_correct: false,
      submitted_answer: "不确定"
    }
  };
  mocks.answer.mockImplementationOnce(async () => {
    mocks.run.mockResolvedValue({
      ...run,
      practice_mode: "mastery_v1",
      state: "completed",
      target_count: 1,
      answered_count: 1
    });
    mocks.questions.mockResolvedValue({
      items: [graded],
      pagination: { total_pages: 1 }
    });
    return { question: graded };
  });
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.click(screen.getByRole("button", { name: "不确定" }));
  const summary = await screen.findByRole("button", { name: "查看本轮总结" });
  expect(screen.getByLabelText("英文拼写")).toBe(input);
  expect(input).toHaveValue("");
  expect(input).toHaveAttribute("readonly");
  expect(screen.getByRole("status")).toHaveTextContent(/不确定.*apple/);
  expect(screen.queryByText("本批次已完成")).not.toBeInTheDocument();
  expect(mocks.overview).not.toHaveBeenCalled();
  fireEvent.click(summary);
  await screen.findByText("本批次已完成");
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("手写答错后仍是原白板和识别框，不允许再写或重复提交，下一题才清理笔迹", async () => {
  const draw = await startTabletSpelling();
  draw();
  const canvas = screen.getByRole("img", { name: "手写白板" });
  mocks.recognizeHandwriting.mockResolvedValueOnce({ text: "aple" });
  fireEvent.click(screen.getByRole("button", { name: "识别笔迹" }));
  const input = await screen.findByDisplayValue("aple");
  const graded = {
    ...recoveredQuestion,
    feedback: {
      ...recoveredQuestion.feedback,
      submitted_answer: "aple",
      is_correct: false
    }
  };
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [graded, { ...question, id: "q2", position: 1 }],
      pagination: { total_pages: 1 }
    });
    return { question: graded };
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const next = await screen.findByRole("button", { name: "下一题" });
  expect(screen.getByRole("img", { name: "手写白板" })).toBe(canvas);
  expect(screen.getByDisplayValue("aple")).toBe(input);
  expect(input).toHaveAttribute("readonly");
  expect(
    screen.queryByRole("button", { name: "识别笔迹" })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "清空白板" })
  ).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("apple");
  fireEvent.click(next);
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(screen.getByRole("img", { name: "手写白板" })).not.toBe(canvas);
  expect(screen.getByRole("button", { name: "撤销一笔" })).toBeDisabled();
});

it("题量仅在同轮提交并回读确认后更新，不按错误次数推算", async () => {
  const batch = { ...run, practice_mode: "mastery_v1", target_count: 16 };
  mocks.run.mockResolvedValue(batch);
  mocks.answer.mockImplementationOnce(async () => {
    mocks.run.mockResolvedValue({
      ...batch,
      target_count: 17,
      answered_count: 1
    });
    const graded = {
      ...recoveredQuestion,
      feedback: {
        ...recoveredQuestion.feedback,
        is_correct: false,
        submitted_answer: "aple"
      }
    };
    mocks.questions.mockResolvedValue({
      items: [graded, { ...question, id: "q2", position: 1 }],
      pagination: { total_pages: 1 }
    });
    return { question: graded };
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "aple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByText(/从 16 题调整为 17 题/);
  fireEvent.click(screen.getByRole("button", { name: "下一题" }));
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(screen.queryByText(/从 16 题调整为 17 题/)).not.toBeInTheDocument();
});

it.each(["回执", "重读", "无反馈"])(
  "拼写提交已成功但读取失败时只重读，不能重新发答案（%s）",
  async (feedback) => {
    const saved =
      feedback === "回执" ? recoveredQuestion : { ...question, answered: true };
    mocks.answer.mockImplementationOnce(async () => {
      mocks.questions.mockRejectedValueOnce(new Error("offline"));
      return { question: saved };
    });
    renderWithProviders(<LearningPractice id="run" />);
    const original = await screen.findByLabelText("英文拼写");
    fireEvent.change(original, {
      target: { value: "apple" }
    });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    await screen.findByText(/已提交，请重新读取进度/);
    expect(screen.getByLabelText("英文拼写")).toBe(original);
    expect(original).toHaveAttribute("readonly");
    expect(original).toHaveValue("apple");
    expect(
      screen.queryByRole("button", { name: "重试原答案" })
    ).not.toBeInTheDocument();
    mocks.questions.mockResolvedValue({
      items: [
        feedback === "重读" ? recoveredQuestion : saved,
        { ...question, id: "q2", position: 1 }
      ],
      pagination: { total_pages: 1 }
    });
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "下一题" })).toBeEnabled()
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      feedback === "无反馈" ? /已保存/ : /正确.*apple/
    );
    expect(mocks.answer).toHaveBeenCalledOnce();
  }
);

it("已答但无判题详情时保留确认态和已展开的音标，不自动跳到下一题", async () => {
  const item = { ...question, form_spelling: true };
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.audio.mockResolvedValueOnce({ phonetic: "/ˈæpl/", audio: null });
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [
        { ...item, answered: true },
        { ...item, id: "q2", position: 1 }
      ],
      pagination: { total_pages: 1 }
    });
    throw new Error("lost");
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "显示发音提示" }));
  const phonetic = await screen.findByText("/ˈæpl/");
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await screen.findByText(/已保存，暂无判题详情/);
  expect(phonetic).toBeVisible();
  expect(screen.getByLabelText("英文拼写")).toHaveAttribute("readonly");
  expect(screen.getByLabelText("英文拼写")).toHaveValue("apple");
  fireEvent.click(screen.getByRole("button", { name: "下一题" }));
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(screen.getByLabelText("英文拼写")).toHaveValue("");
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("来源失权后仍可重试未确认的原请求，再继续同页其他合法题", async () => {
  mocks.answer
    .mockImplementationOnce(async () => {
      mocks.questions.mockResolvedValue({
        items: [
          { ...question, content_available: false, prompt: null },
          {
            ...question,
            id: "q2",
            position: 1,
            prompt: { definition: "香蕉", part_of_speech: "noun" }
          }
        ],
        pagination: { total_pages: 1 }
      });
      throw new Error("response lost");
    })
    .mockRejectedValueOnce(new HttpError(409, "来源不可用"));
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const retry = await screen.findByRole("button", { name: "重试原答案" });
  expect(retry).toBeEnabled();
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledTimes(2));
  expect(mocks.answer.mock.calls[1]![1]).toEqual(
    mocks.answer.mock.calls[0]![1]
  );
  await waitFor(() => expect(screen.getByLabelText("英文拼写")).toBeEnabled());
  expect(screen.getByLabelText("英文拼写")).toHaveValue("");
});
it("原题全部失权且没有 next 时仍可核对未确认请求", async () => {
  mocks.answer
    .mockImplementationOnce(async () => {
      mocks.questions.mockResolvedValue({
        items: [{ ...question, content_available: false, prompt: null }],
        pagination: { total_pages: 1 }
      });
      throw new Error("response lost");
    })
    .mockResolvedValueOnce({});
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const retry = await screen.findByRole("button", { name: "重试原答案" });
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledTimes(2));
  expect(mocks.answer.mock.calls[1]![1]).toEqual(
    mocks.answer.mock.calls[0]![1]
  );
});

it("定位期间不允许翻页，当前页恢复可答后忽略迟到的定位结果", async () => {
  const { QueryClient, QueryClientProvider } =
    await import("@tanstack/react-query");
  const { render } = await import("@testing-library/react");
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  const pagination = { total_pages: 2 };
  let finish!: () => void;
  mocks.questions
    .mockResolvedValueOnce({ items: [], pagination })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () =>
            resolve({
              items: [{ ...question, id: "q2", position: 1 }],
              pagination
            });
        })
    );
  render(
    <QueryClientProvider client={client}>
      <LearningPractice id="run" />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole("button", { name: "定位可答题" }));
  expect(screen.getByRole("button", { name: "下一页" })).toBeDisabled();
  await act(async () => {
    client.setQueryData(["learning", "learner-a", "questions", "run", 1], {
      items: [question],
      pagination
    });
  });
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "app" } });
  await act(async () => finish());
  expect(screen.getByLabelText("英文拼写")).toHaveValue("app");
  expect(screen.getByRole("button", { name: "下一页" })).toBeEnabled();
});

it("定位可答题会采用刚读取的权威结果，替换目标页的未过期失权缓存", async () => {
  const { QueryClient, QueryClientProvider } =
    await import("@tanstack/react-query");
  const { render } = await import("@testing-library/react");
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } }
  });
  const second = {
    ...question,
    id: "q21",
    position: 20,
    prompt: { definition: "新恢复的题目", part_of_speech: "noun" }
  };
  client.setQueryData(["learning", "learner-a", "questions", "run", 2], {
    items: [{ ...second, content_available: false, prompt: null }],
    pagination: { total_pages: 2 }
  });
  mocks.questions.mockImplementation(
    async (_id: string, q: { page: number }) => ({
      items: q.page === 2 ? [second] : [{ ...question, answered: true }],
      pagination: { total_pages: 2 }
    })
  );
  render(
    <QueryClientProvider client={client}>
      <LearningPractice id="run" />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole("button", { name: "定位可答题" }));
  expect(
    await screen.findByRole("heading", { name: /新恢复的题目/ })
  ).toBeInTheDocument();
  expect(screen.getByLabelText("英文拼写")).toBeEnabled();
});
it("纯跟读每日任务结算保留截止时间、当前轮次和下一项入口", async () => {
  mocks.overview.mockResolvedValueOnce({
    today: { completed: 1, total: 2 },
    featured: {
      source: "class",
      id: "homework",
      name: "班级练习",
      status: "ready",
      action: "start",
      class_names: ["一班"]
    },
    upcoming: []
  });
  mocks.plansDetail.mockResolvedValue({
    task: { id: "task" },
    current_cycle: {
      cycle_number: 2,
      covered_count: 1,
      total_count: 35,
      blocked_count: 0
    }
  });
  mocks.run.mockResolvedValue({
    ...run,
    task_type: "daily",
    business_day: "2026-10-17",
    expires_at: "2026-10-17T20:00:00Z",
    state: "completed",
    answered_count: 1,
    target_count: 1
  });
  mocks.questions.mockResolvedValue({
    items: [skippedReadAloud],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByText("本轮练习结束");
  expect(screen.getByText(/截止：.*北京时间/)).toBeVisible();
  expect(await screen.findByText(/任务当前第 2 轮已覆盖/)).toBeVisible();
  expect(
    await screen.findByRole("link", { name: "开始下一项" })
  ).toHaveAttribute("href", "/student/class-tasks/homework");
  expect(screen.getByRole("link", { name: "返回我的任务" })).toHaveAttribute(
    "href",
    "/student/practice"
  );
});

it("历史批次的全局摘要明确标注任务当前轮次", async () => {
  mocks.plansDetail.mockResolvedValue({
    task: { id: "task" },
    current_cycle: {
      cycle_number: 2,
      covered_count: 0,
      total_count: 35,
      blocked_count: 0
    }
  });
  mocks.run.mockResolvedValue({
    ...run,
    task_type: "daily",
    business_day: "2026-10-17",
    state: "completed",
    answered_count: 2
  });
  mocks.questions.mockResolvedValue({
    items: [],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText(/任务当前第 2 轮已覆盖/)).toBeInTheDocument();
});

it("submits a spelling answer on LAN HTTP without randomUUID", async () => {
  vi.stubGlobal("crypto", {
    getRandomValues: crypto.getRandomValues.bind(crypto)
  });
  try {
    renderWithProviders(<LearningPractice id="run" />);
    fireEvent.change(await screen.findByLabelText("英文拼写"), {
      target: { value: "apple" }
    });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    await waitFor(() => expect(mocks.answer).toHaveBeenCalledOnce());
    expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
      question_id: "q1",
      answer: "apple",
      idempotency_key: expect.stringMatching(
        /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/
      )
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

it("a choice task falls back to spelling for a question without options", async () => {
  mocks.run.mockResolvedValue({ ...run, question_type: "choice_zh_to_en" });
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  expect(
    screen.getByText("写出正确单词或短语", { selector: "label" })
  ).toHaveAttribute("for", input.id);
  expect(screen.getByRole("heading", { name: /苹果/ })).toBeInTheDocument();
  expect(screen.getByText(/已自动改为拼写练习/)).toBeInTheDocument();
  expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  fireEvent.change(input, { target: { value: "apple" } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledOnce());
  expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
    question_id: "q1",
    answer: "apple"
  });
});
it("keeps the keyboard answer when handwriting becomes available after typing starts", async () => {
  mocks.run.mockResolvedValue({ ...run, question_type: "spelling_zh_to_en" });
  let announce!: () => void;
  mocks.capabilities.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        announce = () =>
          resolve({ practice_features: ["spelling_handwriting_v1"] });
      })
  );
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "apple" } });
  await act(async () => announce());
  expect(await screen.findByRole("button", { name: "使用手写" })).toBeEnabled();
  expect(screen.getByLabelText("英文拼写")).toHaveValue("apple");
  expect(
    screen.queryByRole("img", { name: "手写白板" })
  ).not.toBeInTheDocument();
});

it("a completed mixed batch shows results without linking to daily review", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "choice_zh_to_en",
    state: "completed",
    answered_count: 2,
    correct_count: 2
  });
  const feedback = {
    answer_id: "answer",
    submitted_answer: "a",
    is_correct: true,
    accepted_answers: ["apple"],
    correct_option_id: "a"
  };
  mocks.questions.mockResolvedValue({
    items: [
      {
        ...question,
        answered: true,
        options: [
          { option_id: "a", spelling: "apple" },
          { option_id: "b", spelling: "banana" },
          { option_id: "c", spelling: "orange" },
          { option_id: "d", spelling: "tomato" }
        ],
        feedback
      },
      {
        ...question,
        id: "spelling",
        position: 1,
        answered: true,
        prompt: { definition: "教；教授", part_of_speech: "verb" },
        feedback: {
          ...feedback,
          answer_id: "spelling-answer",
          submitted_answer: "teach",
          accepted_answers: ["teach"],
          correct_option_id: undefined
        }
      }
    ],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  expect(
    await screen.findByRole("heading", { name: "本批次已完成" })
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href"))
  ).not.toContain("/student/review");
});
it("submits a choice once and keeps the options in place while waiting for feedback", async () => {
  const options = [
    { option_id: "o-banana", spelling: "banana" },
    { option_id: "o-apple", spelling: "apple" },
    { option_id: "o-orange", spelling: "orange" },
    { option_id: "o-pear", spelling: "pear" }
  ];
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "choice_zh_to_en",
    target_count: 1
  });
  mocks.questions.mockResolvedValue({
    items: [{ ...question, options }],
    pagination: { total_pages: 1 }
  });
  let complete!: () => void;
  mocks.answer.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        complete = () => {
          mocks.run.mockResolvedValue({
            ...run,
            question_type: "choice_zh_to_en",
            state: "completed",
            answered_count: 1,
            target_count: 1
          });
          mocks.questions.mockResolvedValue({
            items: [
              {
                ...question,
                options,
                answered: true,
                feedback: {
                  submitted_answer: "o-banana",
                  is_correct: false,
                  accepted_answers: ["apple"],
                  correct_option_id: "o-apple",
                  explanation: "apple 表示苹果，banana 表示香蕉。"
                }
              }
            ],
            pagination: { total_pages: 1 }
          });
          resolve();
        };
      })
  );
  renderWithProviders(<LearningPractice id="run" />);
  const banana = await screen.findByText("banana");
  expect(screen.getByRole("heading", { name: /苹果/ })).toBeInTheDocument();
  expect(mocks.audio).not.toHaveBeenCalled();
  fireEvent.click(banana);
  fireEvent.keyDown(window, { key: "1" });
  fireEvent.click(banana);
  expect(mocks.answer).toHaveBeenCalledOnce();
  expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
    answer: "o-banana",
    question_id: "q1"
  });
  expect(screen.queryByRole("button", { name: "提交答案" })).toBeNull();
  expect(screen.queryByText(/正确答案：/)).toBeNull();
  for (const option of options) {
    expect(
      screen.getByRole("button", { name: option.spelling })
    ).toBeDisabled();
  }
  complete();
  const details = await screen.findByRole("button", { name: "查看解析" });
  expect(screen.getByText("banana")).toBe(banana);
  expect(
    screen.getByRole("button", { name: /你的答案.*banana/ })
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: /正确答案.*apple/ })
  ).toBeDisabled();
  expect(screen.queryByText(/apple 表示苹果/)).toBeNull();
  fireEvent.click(details);
  expect(screen.getByText("apple 表示苹果，banana 表示香蕉。")).toBeVisible();
  expect(screen.getByRole("button", { name: "查看本轮总结" })).toBeEnabled();
});

it("renders meaning choices and submits the selected option ID", async () => {
  const item = {
    ...question,
    prompt: null,
    meaning_choice: {
      spelling: "center",
      options: [
        { option_id: "o-center", definition: "中央；中心" },
        { option_id: "o-edge", definition: "边缘" },
        { option_id: "o-side", definition: "侧面" },
        { option_id: "o-corner", definition: "角落" }
      ]
    }
  };
  mocks.run.mockResolvedValue({ ...run, question_type: "choice_en_to_zh" });
  mocks.capabilities.mockResolvedValue({
    question_types: ["spelling_zh_to_en", "choice_en_to_zh"],
    practice_features: ["spelling_handwriting_v1"]
  });
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.answer.mockImplementation(async () => {
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...item,
          answered: true,
          feedback: {
            submitted_answer: "o-edge",
            is_correct: false,
            accepted_answers: ["中央；中心"],
            correct_option_id: "o-center"
          }
        }
      ],
      pagination: { total_pages: 1 }
    });
  });
  renderWithProviders(<LearningPractice id="run" />);
  const option = await screen.findByRole("button", { name: "边缘" });
  expect(screen.getByRole("heading", { name: /center/ })).toBeVisible();
  fireEvent.keyDown(option, { key: "ArrowRight" });
  expect(screen.getByRole("button", { name: "侧面" })).toHaveFocus();
  fireEvent.keyDown(window, { key: "1", repeat: true });
  expect(mocks.answer).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(mocks.audio).toHaveBeenCalledWith(
      "run",
      "q1",
      "uk",
      expect.anything()
    )
  );
  expect(screen.queryByText(/正式音频/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText("英文拼写")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("img", { name: "手写白板" })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(/已自动改为拼写练习|正确答案：/)
  ).not.toBeInTheDocument();
  fireEvent.click(option);
  expect(mocks.answer).not.toHaveBeenCalled();
  expect(option).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "提交" }));
  expect(mocks.answer).toHaveBeenCalledOnce();
  expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
    question_id: "q1",
    answer: "o-edge"
  });
  expect(await screen.findByRole("button", { name: /你的答案.*边缘/ })).toBe(
    option
  );
  expect(
    screen.getByRole("button", { name: /正确答案.*中央；中心/ })
  ).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent(
    /回答有误.*边缘.*中央；中心/
  );
  expect(screen.queryByRole("button", { name: "查看解析" })).toBeNull();
});

const pairs = [
  { option_id: "b", spelling: "work", definition: "作品；著作" },
  { option_id: "a", spelling: "hand", definition: "手" },
  { option_id: "d", spelling: "leaf", definition: "叶子" },
  { option_id: "c", spelling: "root", definition: "根" }
];
it.each(["run", "questions"] as const)(
  "ignores numeric answers on a failed %s refresh",
  async (key) => {
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...question,
          options: pairs.map(({ option_id, spelling }) => ({
            option_id,
            spelling
          }))
        }
      ],
      pagination: { total_pages: 1 }
    });
    renderWithProviders(<LearningPractice id="run" />);
    await screen.findByRole("button", { name: "work" });
    mocks[key].mockRejectedValue(new Error("offline"));
    try {
      focusManager.setFocused(false);
      act(() => focusManager.setFocused(true));
      await screen.findByRole("button", { name: "重试" });
      fireEvent.keyDown(window, { key: "1" });
      expect(mocks.answer).not.toHaveBeenCalled();
    } finally {
      focusManager.setFocused(undefined);
    }
  }
);

it("locks the next choice while the unavailable question still has a pending answer", async () => {
  mocks.run.mockResolvedValue({ ...run, practice_mode: "mastery_v1" });
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [
        { ...question, content_available: false, prompt: null },
        {
          ...question,
          id: "q2",
          position: 1,
          options: pairs.map(({ option_id, spelling }) => ({
            option_id,
            spelling
          }))
        }
      ],
      pagination: { total_pages: 1 }
    });
    throw new Error("response lost");
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: "不确定" }));
  await screen.findByRole("button", { name: "重试原答案" });
  expect(screen.getByRole("button", { name: "不确定" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "work" })).toBeDisabled();
  fireEvent.keyDown(window, { key: "1" });
  expect(mocks.answer).toHaveBeenCalledOnce();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  onTestFinished(() => confirm.mockRestore());
  fireEvent.click(screen.getByRole("link", { name: "退出练习" }));
  expect(confirm).toHaveBeenCalledOnce();
});

it("does not let a second click on Next answer the following question", async () => {
  const first = {
    ...question,
    prompt: null,
    meaning_choice: {
      spelling: "hand",
      options: pairs.map(({ option_id, definition }) => ({
        option_id,
        definition
      }))
    }
  };
  const second = { ...first, id: "q2", position: 1 };
  mocks.run.mockResolvedValue({ ...run, practice_mode: "mastery_v1" });
  mocks.questions.mockResolvedValue({
    items: [first, second],
    pagination: { total_pages: 1 }
  });
  mocks.answer.mockImplementationOnce(async () => {
    const graded = {
      ...first,
      answered: true,
      feedback: {
        submitted_answer: "a",
        is_correct: true,
        correct_option_id: "a",
        accepted_answers: ["手"]
      }
    };
    mocks.questions.mockResolvedValue({
      items: [graded, second],
      pagination: { total_pages: 1 }
    });
    return { question: graded, question_id: first.id };
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: "手" }));
  fireEvent.click(screen.getByRole("button", { name: "提交" }));
  const point = { detail: 1, clientX: 260, clientY: 510 };
  fireEvent.click(await screen.findByRole("button", { name: "下一题" }), point);
  const unsure = screen.getByRole("button", { name: "不确定" });
  fireEvent.click(unsure, point);
  expect(mocks.answer).toHaveBeenCalledOnce();
  fireEvent.click(unsure, { detail: 0 });
  expect(mocks.answer.mock.calls[1]![1]).toMatchObject({
    question_id: "q2",
    answer: "不确定"
  });
});

async function answerWithExplanation() {
  const first = {
    ...question,
    prompt: null,
    meaning_choice: {
      spelling: "hand",
      options: pairs.map(({ option_id, definition }) => ({
        option_id,
        definition
      }))
    }
  };
  const next = { ...question, id: "q2", position: 1 };
  const graded = {
    ...first,
    answered: true,
    feedback: {
      submitted_answer: "a",
      is_correct: true,
      accepted_answers: ["手"],
      correct_option_id: "a"
    }
  };
  mocks.capabilities.mockResolvedValue({
    practice_features: ["choice_explanation_v1"]
  });
  mocks.questions.mockResolvedValue({
    items: [first, next],
    pagination: { total_pages: 1 }
  });
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [graded, next],
      pagination: { total_pages: 1 }
    });
    return { question: graded, question_id: first.id };
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: "手" }));
  fireEvent.click(screen.getByRole("button", { name: "提交" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "下一题" })).toHaveFocus()
  );
  expect(screen.getByRole("button", { name: /正确答案.*手/ })).toBeDisabled();
  expect(mocks.choiceExplanation).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "查看解析" }));
}

it("loads choice explanations only on demand and joins by option ID across a reorder", async () => {
  mocks.choiceExplanation.mockResolvedValue({
    question_id: "q1",
    options: [...pairs].reverse(),
    example: {
      text: "👋 My hand.",
      translation: "我的手。",
      highlight_start: 5,
      highlight_end: 9
    }
  });
  await answerWithExplanation();
  expect(await screen.findByText("我的手。")).toBeVisible();
  expect(screen.getByText("hand", { selector: "mark" })).toBeVisible();
  expect(screen.getByRole("button", { name: /作品；著作/ })).toHaveTextContent(
    "work"
  );
  fireEvent.click(screen.getByRole("button", { name: "收起解析" }));
  expect(screen.queryByText("work")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "查看解析" }));
  expect(await screen.findByText("work")).toBeVisible();
  expect(mocks.choiceExplanation).toHaveBeenCalledOnce();
});

it("rejects unrelated and duplicate choice explanations and can retry without re-submitting", async () => {
  mocks.choiceExplanation
    .mockResolvedValueOnce({ question_id: "q2", options: pairs })
    .mockResolvedValueOnce({
      question_id: "q1",
      options: [pairs[0], pairs[0], pairs[1], pairs[2]]
    })
    .mockResolvedValueOnce({ question_id: "q1", options: pairs });
  await answerWithExplanation();
  for (let i = 0; i < 2; i++) {
    const retry = await screen.findByRole("button", { name: "重试" });
    expect(screen.queryByText("work")).toBeNull();
    expect(screen.getByRole("button", { name: "下一题" })).toBeEnabled();
    fireEvent.click(retry);
  }
  expect(await screen.findByText("work")).toBeVisible();
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it("ignores a late choice explanation after moving on to spelling", async () => {
  let finish!: () => void;
  mocks.choiceExplanation.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ question_id: "q1", options: pairs });
      })
  );
  await answerWithExplanation();
  fireEvent.click(screen.getByRole("button", { name: "下一题" }));
  await act(async () => finish());
  expect(screen.getByLabelText("英文拼写")).toBeVisible();
  expect(screen.queryByText("work")).toBeNull();
  expect(mocks.choiceExplanation.mock.calls[0]![2].signal.aborted).toBe(true);
});

it("rechecks source visibility when the choice explanation is withdrawn", async () => {
  mocks.choiceExplanation.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [
        { ...question, answered: true, content_available: false },
        { ...question, id: "q2", position: 1 }
      ],
      pagination: { total_pages: 1 }
    });
    throw new HttpError(404, "不可用");
  });
  await answerWithExplanation();
  expect(await screen.findByLabelText("英文拼写")).toBeVisible();
  expect(screen.queryByText("手")).toBeNull();
});

it("refreshes the run before allowing another answer after a withdrawn explanation", async () => {
  let release!: () => void;
  const check = new Promise((resolve) => {
    release = () => resolve({ ...run, state: "invalidated" });
  });
  mocks.choiceExplanation.mockImplementationOnce(async () => {
    mocks.run.mockReturnValueOnce(check);
    mocks.questions.mockResolvedValue({
      items: [
        { ...question, answered: true, content_available: false },
        { ...question, id: "q2", position: 1 }
      ],
      pagination: { total_pages: 1 }
    });
    throw new HttpError(404, "不可用");
  });
  await answerWithExplanation();
  await waitFor(() => expect(mocks.run).toHaveBeenCalledTimes(3));
  expect(screen.queryByRole("button", { name: "下一题" })).toBeNull();
  fireEvent.keyDown(window, { key: "1" });
  expect(mocks.answer).toHaveBeenCalledOnce();
  await act(async () => release());
  expect(await screen.findByText(/本轮词条或词表来源发生变化/)).toBeVisible();
  expect(screen.queryByLabelText("英文拼写")).toBeNull();
});

it("resolves a number key against the newly committed question before old effects are cleaned up", async () => {
  const first = {
    ...question,
    options: [{ option_id: "old", spelling: "apple" }]
  };
  const second = {
    ...question,
    id: "q2",
    position: 1,
    prompt: null,
    multi_select: {
      text: "a seed",
      highlight_start: 2,
      highlight_end: 6,
      options: [{ option_id: "new", definition: "种子" }]
    }
  };
  mocks.questions.mockResolvedValue({
    items: [first, second],
    pagination: { total_pages: 1 }
  });
  let sent = false;
  renderWithProviders(
    <Profiler
      id="switch"
      onRender={() => {
        if (!sent && document.querySelector('input[value="new"]')) {
          sent = true;
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "1" }));
        }
      }}
    >
      <LearningPractice id="run" />
    </Profiler>
  );
  await screen.findByRole("button", { name: "apple" });
  mocks.questions.mockResolvedValue({
    items: [{ ...first, answered: true }, second],
    pagination: { total_pages: 1 }
  });
  try {
    focusManager.setFocused(false);
    act(() => focusManager.setFocused(true));
    expect(await screen.findByRole("checkbox", { name: "种子" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
      question_id: "q2",
      selected_option_ids: ["new"]
    });
  } finally {
    focusManager.setFocused(undefined);
  }
});

it("submits a multi-select set once and restores missed and extra meanings from the server", async () => {
  const item = {
    ...question,
    prompt: null,
    multi_select: {
      text: "🌱 a seed",
      highlight_start: 4,
      highlight_end: 8,
      options: [
        { option_id: "o1", definition: "种子" },
        { option_id: "o2", definition: "萌芽" },
        { option_id: "o3", definition: "枝条" },
        { option_id: "o4", definition: "树皮" }
      ]
    }
  };
  const answered = {
    ...item,
    answered: true,
    feedback: {
      is_correct: false,
      selected_option_ids: ["o1", "o3"],
      correct_option_ids: ["o1", "o2"],
      accepted_answers: ["种子", "萌芽"],
      submitted_answer: ""
    }
  };
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "multi_select_en_to_zh"
  });
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.answer
    .mockRejectedValueOnce(new Error("response lost"))
    .mockImplementationOnce(async () => {
      mocks.questions.mockResolvedValue({
        items: [answered],
        pagination: { total_pages: 1 }
      });
      return { question: answered };
    });
  renderWithProviders(<LearningPractice id="run" />);
  const correct = await screen.findByRole("checkbox", { name: "种子" });
  expect(
    screen.getByRole("heading", { level: 1 }).querySelector("mark")
  ).toHaveTextContent("seed");
  const submit = screen.getByRole("button", { name: "提交答案" });
  expect(submit).toBeDisabled();
  fireEvent.click(correct);
  fireEvent.click(screen.getByRole("checkbox", { name: "萌芽" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "萌芽" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "枝条" }));
  expect(mocks.answer).not.toHaveBeenCalled();
  fireEvent.click(submit);
  const retry = await screen.findByRole("button", { name: "重试原答案" });
  const payload = mocks.answer.mock.calls[0]![1];
  expect(payload).toEqual({
    question_id: "q1",
    idempotency_key: expect.any(String),
    selected_option_ids: ["o1", "o3"]
  });
  expect(correct).toBeDisabled();
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.answer.mock.calls[1]?.[1]).toEqual(payload));
  expect(await screen.findByText(/漏选：/)).toHaveTextContent("萌芽");
  expect(screen.getByText(/误选：/)).toHaveTextContent("枝条");
  expect(screen.getByText(/选对：/)).toHaveTextContent("种子");
});

it("requests a spelling hint only on demand and waits for it before accepting the answer", async () => {
  const item = { ...question, form_spelling: true };
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "form_spelling_zh_to_en"
  });
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  let resolveHint!: (response: unknown) => void;
  mocks.audio.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveHint = resolve;
      })
  );
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "apple" } });
  expect(mocks.audio).not.toHaveBeenCalled();
  const submit = screen.getByRole("button", { name: "提交答案" });
  expect(submit).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "显示发音提示" }));
  await waitFor(() => expect(submit).toBeDisabled());
  await act(async () =>
    resolveHint({
      audio: null,
      phonetic: "/ˈæpl/",
      occurrence: 1,
      policy_version: "form_hint_v1"
    })
  );
  expect(await screen.findByText("/ˈæpl/")).toBeInTheDocument();
  expect(submit).toBeEnabled();
  const graded = { ...recoveredQuestion, form_spelling: true };
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [graded, { ...item, id: "q2", position: 1 }],
      pagination: { total_pages: 1 }
    });
    return { question: graded };
  });
  fireEvent.click(submit);
  const next = await screen.findByRole("button", { name: "下一题" });
  await waitFor(() => expect(next).toBeEnabled());
  expect(screen.getByText("/ˈæpl/")).toBeVisible();
  fireEvent.click(next);
  await screen.findByRole("heading", { name: /第 2 题/ });
  expect(screen.queryByText("/ˈæpl/")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "显示发音提示" })).toBeEnabled();
});

it("mastery practice records uncertainty and restores the server retry queue", async () => {
  const current = {
    ...run,
    question_type: "choice_zh_to_en",
    practice_mode: "mastery_v1"
  };
  const options = [
    { option_id: "a", spelling: "apple" },
    { option_id: "b", spelling: "banana" },
    { option_id: "c", spelling: "orange" },
    { option_id: "d", spelling: "tomato" }
  ];
  mocks.run.mockResolvedValue(current);
  mocks.questions.mockResolvedValue({
    items: [{ ...question, options }],
    pagination: { total_pages: 1 }
  });
  mocks.answer.mockImplementation(async () => {
    mocks.run.mockResolvedValue({
      ...current,
      target_count: 3,
      answered_count: 1
    });
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...question,
          options,
          answered: true,
          feedback: {
            submitted_answer: "不确定",
            is_correct: false,
            accepted_answers: ["apple"]
          }
        },
        {
          ...question,
          id: "retry",
          position: 2,
          practice_kind: "retry",
          options
        }
      ],
      pagination: { total_pages: 1 }
    });
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: "不确定" }));
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledOnce());
  expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
    question_id: "q1",
    answer: "不确定"
  });
  expect(await screen.findByText(/正确答案：/)).toHaveTextContent("apple");
  expect(screen.queryByRole("button", { name: /你的答案/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "下一题" }));
  await screen.findByText(/错题重练/);
  const progressbar = screen.getByRole("progressbar");
  expect(progressbar).toHaveAttribute("aria-valuenow", "1");
  expect(progressbar).toHaveAttribute("aria-valuemax", "3");
});

function sourceRepairPlan(): LearningPlan {
  return {
    mode: "mastery_v1",
    task: {
      id: "task",
      name: "来源恢复",
      task_type: "longterm",
      wordlist_ids: ["list"],
      daily_question_count: null,
      ends_at: null,
      state: "active",
      revision: 3,
      created_at: "2026-10-30T00:00:00Z"
    },
    schedule: null,
    sources: [],
    current_cycle: {
      id: "cycle",
      cycle_number: 1,
      state: "active",
      total_count: 4,
      covered_count: 1,
      remaining_count: 3,
      available_remaining_count: 0,
      blocked_count: 3,
      earliest_day: "2026-10-30",
      created_at: "2026-10-30T00:00:00Z",
      completed_at: null
    },
    current_run: null,
    mastery: {
      new_count: 3,
      learning_count: 0,
      mastered_count: 1,
      due_count: 0,
      next_review_day: null
    },
    today_available_count: 0,
    estimated_learning_days: null,
    estimate_from_day: null,
    schedule_at_risk: false,
    status: "source_blocked",
    can_start: false,
    can_start_next_cycle: false,
    can_restart_blocked_cycle: false,
    reasons: [],
    server_time: "2026-10-30T00:00:00Z",
    business_day: "2026-10-30",
    next_day_at: "2026-10-30T20:00:00Z",
    timezone: "Asia/Shanghai"
  };
}
function sourceRepairPreview(available = true) {
  return {
    source_refresh: {
      refreshed_count: available ? 3 : 0,
      changed_content_count: 1,
      unavailable_count: available ? 1 : 4
    },
    preview: {
      eligible_count: available ? 3 : 0,
      can_create: available,
      reasons: available ? [] : ["来源尚未恢复"],
      preview_fingerprint: "source-fingerprint"
    },
    earliest_day: "2026-10-30",
    previous_covered_count: 1,
    previous_total_count: 4,
    previous_blocked_count: 3
  };
}
function enableSourceDialog() {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
}
it("source refresh requires confirmation and retries unknown results with the same intent", async () => {
  enableSourceDialog();
  mocks.cyclePreview.mockResolvedValue(sourceRepairPreview());
  mocks.cycleCreate
    .mockRejectedValueOnce(new Error("response lost"))
    .mockResolvedValueOnce({ id: "cycle" });
  const refresh = vi.fn().mockResolvedValue(undefined);
  renderWithProviders(
    <PlanCoverage
      plan={sourceRepairPlan()}
      userId="learner-a"
      refresh={refresh}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "刷新学习安排" }));
  expect(mocks.cyclePreview).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "重新确认来源" }));
  await screen.findByRole("dialog", { name: "重新确认来源" });
  expect(mocks.cyclePreview).toHaveBeenCalledWith(
    "task",
    {
      operation: "refresh_sources",
      after_cycle_id: "cycle",
      expected_revision: 3
    },
    expect.objectContaining({ signal: expect.any(AbortSignal) })
  );
  expect(mocks.cycleCreate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "确认更新来源" }));
  const retry = await screen.findByRole("button", { name: "重试原请求" });
  expect(screen.getByRole("button", { name: "关闭" })).toBeDisabled();
  const intent = mocks.cycleCreate.mock.calls[0]![1];
  expect(intent).toMatchObject({
    operation: "refresh_sources",
    after_cycle_id: "cycle",
    expected_revision: 3,
    preview_fingerprint: "source-fingerprint"
  });
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.cycleCreate).toHaveBeenCalledTimes(2));
  expect(mocks.cycleCreate.mock.calls[1]![1]).toEqual(intent);
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  );
  expect(refresh).toHaveBeenCalledTimes(2);
});
it("revoked sources remain unconfirmable rather than silently renewing access", async () => {
  enableSourceDialog();
  mocks.cyclePreview.mockResolvedValue(sourceRepairPreview(false));
  renderWithProviders(
    <PlanCoverage
      plan={sourceRepairPlan()}
      userId="learner-a"
      refresh={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "重新确认来源" }));
  const dialog = await screen.findByRole("dialog", { name: "重新确认来源" });
  expect(within(dialog).getByText("来源尚未恢复")).toBeInTheDocument();
  expect(
    await within(dialog).findByRole("button", { name: "确认更新来源" })
  ).toBeDisabled();
  expect(mocks.cycleCreate).not.toHaveBeenCalled();
});
it("existing coverage cycle confirmation keeps its original operation", async () => {
  enableSourceDialog();
  const plan = sourceRepairPlan();
  plan.mode = "coverage_v1";
  delete plan.mastery;
  plan.can_start_next_cycle = true;
  mocks.cycles.mockResolvedValue({ items: [], pagination: { total_pages: 1 } });
  mocks.cyclePreview.mockResolvedValue({
    ...sourceRepairPreview(),
    source_refresh: undefined
  });
  mocks.cycleCreate.mockResolvedValue({ id: "new-cycle" });
  renderWithProviders(
    <PlanCoverage plan={plan} userId="learner-a" refresh={vi.fn()} />
  );
  fireEvent.click(screen.getByRole("button", { name: "开启下一轮" }));
  await screen.findByRole("dialog", { name: "开启下一轮" });
  fireEvent.click(screen.getByRole("button", { name: "确认开启新轮" }));
  await waitFor(() => expect(mocks.cycleCreate).toHaveBeenCalledOnce());
  expect(mocks.cycleCreate.mock.calls[0]![1]).toMatchObject({
    operation: "next",
    after_cycle_id: "cycle"
  });
});

it("language changes preserve the live answer, selection and pending request", async () => {
  let rejectAnswer!: (error: Error) => void;
  mocks.answer.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        rejectAnswer = reject;
      })
  );
  const tree = (locale: "en-GB" | "zh-Hant" | "en-US") => (
    <InterfaceI18nProvider locale={locale}>
      <LearningPractice id="run" />
    </InterfaceI18nProvider>
  );
  const view = renderWithProviders(tree("en-GB"));
  const input = (await screen.findByLabelText(
    "English spelling"
  )) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "draft spelling" } });
  input.focus();
  input.setSelectionRange(2, 7);
  const reads = mocks.questions.mock.calls.length;
  view.rerender(tree("zh-Hant"));
  expect(screen.getByLabelText("英文拼寫")).toBe(input);
  expect(input).toHaveValue("draft spelling");
  expect(input).toHaveFocus();
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 7]);
  expect(screen.getByRole("heading", { name: /苹果/ })).toBeInTheDocument();
  expect(mocks.questions).toHaveBeenCalledTimes(reads);
  expect(mocks.answer).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await waitFor(() => expect(mocks.answer).toHaveBeenCalledTimes(1));
  const intent = mocks.answer.mock.calls[0]![1];
  view.rerender(tree("en-US"));
  expect(screen.getByLabelText("English spelling")).toBe(input);
  expect(input).toBeDisabled();
  expect(input).toHaveValue("draft spelling");
  expect(mocks.answer.mock.calls[0]![1]).toEqual(intent);
  await act(async () => rejectAnswer(new Error("original backend detail")));
  expect(
    await screen.findByRole("button", { name: "Retry original answer" })
  ).toBeEnabled();
  expect(mocks.answer).toHaveBeenCalledTimes(1);
});

it("刷新恢复动作由错误类型和稳定 code 决定，后端原文与语言不参与分类", () => {
  for (const detail of [
    "任务已变化，请刷新",
    "The task has changed.",
    "任務已變更"
  ]) {
    expect(
      learningReloadSuggested(
        new HttpError(409, detail, [], "learning_task_conflict")
      )
    ).toBe(true);
    expect(
      learningReloadSuggested(
        new HttpError(409, detail, [], "learning_insufficient_questions")
      )
    ).toBe(false);
  }
  expect(learningReloadSuggested(new Error("请刷新页面"))).toBe(false);
  expect(
    learningReloadSuggested(new ClientResponseError("private schema"))
  ).toBe(true);
  expect(learningReloadSuggested(new RequestTimeoutError("POST"))).toBe(true);
  expect(learningReloadSuggested(new RequestTimeoutError("GET"))).toBe(false);
});

it("切换语言后旧语言的学习错误提示检查状态，不自动重试", async () => {
  const detail = "仅有 0 道可出题内容，需要 20 道；请查看预览排除原因";
  const plan = sourceRepairPlan();
  plan.mode = "legacy_v1";
  plan.mastery = undefined;
  plan.current_run = null;
  mocks.plansDetail.mockResolvedValue(plan);
  const error = new HttpError(
    409,
    detail,
    [],
    "learning_insufficient_questions"
  );
  error.requestLocale = "zh-Hans";
  const start = vi.fn().mockRejectedValue(error);
  Object.assign(mocks, { start });
  const tree = (locale: "zh-Hans" | "en-US") => (
    <InterfaceI18nProvider locale={locale}>
      <LearningTaskPage id="task" />
    </InterfaceI18nProvider>
  );
  const view = renderWithProviders(tree("zh-Hans"));
  fireEvent.click(await screen.findByRole("button", { name: /^开始练习$/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  view.rerender(tree("en-US"));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Check the current state"
  );
  expect(start).toHaveBeenCalledTimes(1);
});

it("迟到的旧语言写入错误不会覆盖新语言或重放请求", async () => {
  const plan = sourceRepairPlan();
  plan.mode = "legacy_v1";
  plan.mastery = undefined;
  plan.current_run = null;
  mocks.plansDetail.mockResolvedValue(plan);
  let reject!: (error: Error) => void;
  const start = vi.fn(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      })
  );
  Object.assign(mocks, { start });
  const tree = (locale: "zh-Hans" | "en-US") => (
    <InterfaceI18nProvider locale={locale}>
      <LearningTaskPage id="task" />
    </InterfaceI18nProvider>
  );
  const view = renderWithProviders(tree("zh-Hans"));
  fireEvent.click(await screen.findByRole("button", { name: /^开始练习$/ }));
  view.rerender(tree("en-US"));
  const error = new HttpError(
    409,
    "仅有 0 道，需要 20 道",
    [],
    "learning_insufficient_questions"
  );
  error.requestLocale = "zh-Hans";
  await act(async () => reject(error));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Check the current state"
  );
  expect(start).toHaveBeenCalledTimes(1);
});

async function startTabletSpelling() {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("coarse"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  const context = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(null);
  onTestFinished(() => {
    context.mockRestore();
    vi.unstubAllGlobals();
  });
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "form_spelling_zh_to_en",
    practice_mode: "mastery_v1"
  });
  mocks.capabilities.mockResolvedValue({
    practice_features: ["spelling_handwriting_v1"]
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByRole("img", { name: "手写白板" });
  return (single = false) => {
    const canvas = screen.getByRole("img", {
      name: "手写白板"
    }) as HTMLCanvasElement;
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 200)
    );
    canvas.setPointerCapture = vi.fn();
    for (const type of ["pointerdown", "pointerup"]) {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: type === "pointerdown" || single ? 10 : 50,
        clientY: 15
      });
      Object.defineProperty(event, "pointerId", { value: 1 });
      fireEvent(canvas, event);
    }
  };
}

it("键盘草稿切到手写后不为露出提交按钮卷走题号，收键盘后修正遮挡", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 360,
    offsetTop: 0,
    scale: 1
  });
  vi.stubGlobal("visualViewport", viewport);
  await startTabletSpelling();
  fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
  const input = screen.getByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "hea" } });
  const heading = screen.getByRole("heading", { name: /第 1 题/ });
  const header = document.querySelector("header")!;
  const actions = document.querySelector("[data-spelling-actions]")!;
  const scroll = vi.fn();
  vi.stubGlobal("scrollBy", scroll);
  vi.stubGlobal("innerHeight", 664);
  let top = 84;
  vi.spyOn(header, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, top, 360, 60)
  );
  vi.spyOn(heading, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 199, 328, 32)
  );
  vi.spyOn(actions, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 710, 328, 61)
  );
  vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 655, 328, 44)
  );
  let frame!: FrameRequestCallback;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  input.blur();
  fireEvent.click(screen.getByRole("button", { name: "使用手写" }));
  fireEvent(window, new Event("resize"));
  frame(0);
  expect(scroll).not.toHaveBeenCalled();
  top = -31;
  viewport.height = 664;
  fireEvent(window, new Event("resize"));
  frame(16);
  expect(scroll).toHaveBeenCalledOnce();
  expect(scroll.mock.calls[0]![0].top).toBeLessThan(0);
  expect(screen.getByDisplayValue("hea")).toBeVisible();
  // The learner has scrolled the board into view, below a long prompt.
  top = -230;
  viewport.height = 390;
  vi.stubGlobal("innerHeight", 390);
  vi.spyOn(actions, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 300, 328, 61)
  );
  fireEvent.focusIn(screen.getByRole("button", { name: "使用键盘" }));
  frame(32);
  expect(scroll).toHaveBeenCalledOnce();
});

it("手写误触和撤销不丢键盘草稿，未采用新笔迹时不能提交旧文字", async () => {
  const draw = await startTabletSpelling();
  fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
  fireEvent.change(screen.getByLabelText("英文拼写"), {
    target: { value: "des" }
  });
  fireEvent.click(screen.getByRole("button", { name: "使用手写" }));
  draw(true);
  const submit = screen.getByRole("button", { name: "提交答案" });
  expect(submit).toBeDisabled();
  fireEvent.submit(submit.closest("form")!);
  expect(mocks.answer).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "撤销一笔" }));
  expect(screen.getByDisplayValue("des")).toBeVisible();
  expect(submit).toBeEnabled();
  draw();
  mocks.recognizeHandwriting.mockResolvedValueOnce({ text: "desk" });
  fireEvent.click(screen.getByRole("button", { name: "识别笔迹" }));
  const adopt = await screen.findByRole("button", { name: "采用识别结果" });
  expect(screen.getByDisplayValue("des")).toBeVisible();
  expect(submit).toBeDisabled();
  fireEvent.click(adopt);
  expect(screen.getByDisplayValue("desk")).toBeVisible();
  expect(submit).toBeEnabled();
  expect(mocks.answer).not.toHaveBeenCalled();
});

it("同一笔迹再次识别失败后不能直接提交旧结果，确认后可继续", async () => {
  const draw = await startTabletSpelling();
  draw();
  mocks.recognizeHandwriting
    .mockResolvedValueOnce({ text: "apple" })
    .mockRejectedValueOnce(new Error("offline"));
  const recognize = screen.getByRole("button", { name: "识别笔迹" });
  fireEvent.click(recognize);
  await screen.findByDisplayValue("apple");
  fireEvent.click(recognize);
  await screen.findByRole("alert");
  const submit = screen.getByRole("button", { name: "提交答案" });
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
  fireEvent.submit(submit.closest("form")!);
  expect(mocks.answer).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "使用这段文字" }));
  expect(screen.getByDisplayValue("apple")).toBeVisible();
  expect(submit).toBeEnabled();
});

it.each([429, 403])(
  "读取失败 %s 后不能直接提交待确认的识别文字",
  async (status) => {
    const draw = await startTabletSpelling();
    draw();
    mocks.recognizeHandwriting
      .mockResolvedValueOnce({ text: "apple" })
      .mockRejectedValueOnce(new Error("offline"));
    const recognize = screen.getByRole("button", { name: "识别笔迹" });
    fireEvent.click(recognize);
    await screen.findByDisplayValue("apple");
    fireEvent.click(recognize);
    await screen.findByRole("alert");
    mocks.questions.mockRejectedValueOnce(new HttpError(status, "读取失败"));
    onTestFinished(() => focusManager.setFocused(undefined));
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    const retry = await screen.findByRole("button", { name: "重试" });
    fireEvent.click(retry);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "重试" })
      ).not.toBeInTheDocument()
    );
    const submit = screen.getByRole("button", { name: "提交答案" });
    expect(submit).toBeDisabled();
    fireEvent.submit(submit.closest("form")!);
    expect(mocks.answer).not.toHaveBeenCalled();
    if (status === 429) {
      expect(screen.getByDisplayValue("apple")).toBeVisible();
      expect(
        screen.getByRole("button", { name: "使用这段文字" })
      ).toBeEnabled();
    } else expect(screen.queryByDisplayValue("apple")).not.toBeInTheDocument();
  }
);

it("移开焦点后判题回执不能抢焦点", async () => {
  let finish!: () => void;
  mocks.answer.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => {
          mocks.questions.mockResolvedValue({
            items: [recoveredQuestion, { ...question, id: "q2", position: 1 }],
            pagination: { total_pages: 1 }
          });
          resolve({ question: recoveredQuestion });
        };
      })
  );
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.change(await screen.findByLabelText("英文拼写"), {
    target: { value: "apple" }
  });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  const exit = screen.getByRole("link", { name: "退出练习" });
  exit.focus();
  await act(async () => finish());
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "下一题" })).toBeEnabled()
  );
  expect(exit).toHaveFocus();
});

it("重新读取手写能力失败时取消在途识别，旧文字须确认", async () => {
  const draw = await startTabletSpelling();
  draw();
  let complete!: (v: { text: string }) => void;
  mocks.recognizeHandwriting
    .mockResolvedValueOnce({ text: "hand" })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        })
    );
  const recognize = screen.getByRole("button", { name: "识别笔迹" });
  fireEvent.click(recognize);
  await screen.findByDisplayValue("hand");
  fireEvent.click(recognize);
  const { signal } = mocks.recognizeHandwriting.mock.calls[1]![3];
  mocks.capabilities.mockRejectedValueOnce(new Error("offline"));
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  onTestFinished(() => focusManager.setFocused(undefined));
  await waitFor(() => expect(signal.aborted).toBe(true));
  await act(async () => complete({ text: "late" }));
  expect(screen.getByDisplayValue("hand")).toBeEnabled();
  expect(screen.getByRole("button", { name: "提交答案" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "使用这段文字" }));
  expect(screen.getByRole("button", { name: "提交答案" })).toBeEnabled();
});

it("撤销后删空保留文字仍可继续打字", async () => {
  const draw = await startTabletSpelling();
  fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
  fireEvent.change(screen.getByLabelText("英文拼写"), {
    target: { value: "des" }
  });
  fireEvent.click(screen.getByRole("button", { name: "使用手写" }));
  draw(true);
  fireEvent.click(screen.getByRole("button", { name: "撤销一笔" }));
  const input = screen.getByDisplayValue("des");
  input.focus();
  fireEvent.change(input, { target: { value: "" } });
  expect(input).toHaveFocus();
  expect(input).toHaveValue("");
});

it("已有拼写草稿时取消退出保留焦点和答案", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  onTestFinished(() => confirm.mockRestore());
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "app" } });
  fireEvent.click(screen.getByRole("link", { name: "退出练习" }));
  expect(confirm).toHaveBeenCalledOnce();
  expect(input).toHaveValue("app");
  expect(input).toHaveFocus();
});

it("finishes the active stroke before falling back to keyboard when recognition is disabled", () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(null);
  try {
    const tree = (handwritingAvailable: boolean) => (
      <HandwritingAnswerField
        runId="run"
        questionId="q1"
        value=""
        disabled={false}
        handwritingAvailable={handwritingAvailable}
        onChange={vi.fn()}
        onStateChange={vi.fn()}
      />
    );
    const view = renderWithProviders(tree(true));
    const canvas = screen.getByRole("img", {
      name: "手写白板"
    }) as HTMLCanvasElement;
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 200)
    );
    canvas.setPointerCapture = vi.fn();
    const event = new MouseEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      clientX: 10,
      clientY: 10
    });
    Object.defineProperty(event, "pointerId", { value: 1 });
    fireEvent(canvas, event);
    view.rerender(tree(false));
    expect(canvas).toBeInTheDocument();
    const end = new MouseEvent("pointerup", {
      bubbles: true,
      clientX: 20,
      clientY: 20
    });
    Object.defineProperty(end, "pointerId", { value: 1 });
    fireEvent(canvas, end);
    expect(screen.getByLabelText("英文拼写")).toBeEnabled();
    expect(canvas).not.toBeInTheDocument();
  } finally {
    getContext.mockRestore();
    vi.unstubAllGlobals();
  }
});

it("suppresses the handwriting board context menu without blocking the answer input menu", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "handwriting_zh_to_en"
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  try {
    renderWithProviders(<LearningPractice id="run" />);
    const board = await screen.findByRole("img", { name: "手写白板" });
    expect(fireEvent.contextMenu(board)).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
    expect(fireEvent.contextMenu(screen.getByLabelText("英文拼写"))).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  "handwriting_zh_to_en",
  "spelling_zh_to_en",
  "choice_zh_to_en",
  "choice_en_to_zh"
] as const)(
  "allows handwriting on a spelling question in a %s run without submitting a stale answer",
  async (questionType) => {
    if (questionType !== "handwriting_zh_to_en") {
      mocks.capabilities.mockResolvedValue({
        question_types: ["spelling_zh_to_en", "choice_zh_to_en"],
        practice_features: ["spelling_handwriting_v1"]
      });
    }
    mocks.run.mockResolvedValue({
      ...run,
      question_type: questionType,
      practice_mode: "mastery_v1"
    });
    let finish!: (result: { text: string }) => void;
    mocks.recognizeHandwriting
      .mockResolvedValueOnce({ text: "aple" })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          })
      );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      }
    );
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue(null);
    try {
      renderWithProviders(<LearningPractice id="run" />);
      if (questionType !== "handwriting_zh_to_en") {
        fireEvent.click(
          await screen.findByRole("button", { name: "使用手写" })
        );
      }
      const canvas = (await screen.findByRole("img", {
        name: "手写白板"
      })) as HTMLCanvasElement;
      expect(
        screen.getByRole("link", { name: "退出练习" })
      ).toBeInTheDocument();
      expect(
        within(canvas.closest("form")!).getByRole("heading", { name: /苹果/ })
      ).toBeInTheDocument();
      expect(
        within(canvas.closest("form")!).getByText("写出正确单词或短语")
      ).toBeInTheDocument();
      vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 400, 200)
      );
      canvas.setPointerCapture = vi.fn();
      const point = (type: string, clientX: number, clientY: number) => {
        const event = new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX,
          clientY
        });
        Object.defineProperty(event, "pointerId", { value: 1 });
        fireEvent(canvas, event);
      };
      point("pointerdown", 10, 10);
      point("pointerup", 24, 28);

      const recognize = screen.getByRole("button", { name: "识别笔迹" });
      const submit = screen.getByRole("button", {
        name: "提交答案"
      }) as HTMLButtonElement;
      fireEvent.click(recognize);
      await screen.findByDisplayValue("aple");
      expect(submit).toBeEnabled();

      fireEvent.click(recognize);
      expect(submit).toBeDisabled();
      expect(screen.getByRole("button", { name: "不确定" })).toBeDisabled();
      fireEvent.submit(submit.form!);
      expect(mocks.answer).not.toHaveBeenCalled();

      await act(async () => finish({ text: "apple" }));
      expect(screen.getByDisplayValue("apple")).toBeInTheDocument();
      expect(submit).toBeEnabled();

      mocks.recognizeHandwriting.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          })
      );
      fireEvent.click(recognize);
      expect(submit).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "使用键盘" }));
      await act(async () => finish({ text: "late result" }));
      expect(screen.getByDisplayValue("apple")).toBeInTheDocument();
      expect(submit).toBeEnabled();
    } finally {
      getContext.mockRestore();
      vi.unstubAllGlobals();
    }
  }
);

it("hides reward summary, deadline, and records list during active practice and restores them on completion", async () => {
  const dailyRun = {
    ...run,
    task_type: "daily" as const,
    business_day: "2026-10-07",
    expires_at: "2026-12-08T04:00:00+08:00"
  };
  mocks.day.mockResolvedValue({
    status: "in_progress",
    business_day: "2026-10-07",
    qualifying_units: 0,
    minimum_units: 10,
    daily_amount: 500
  });
  mocks.run.mockResolvedValue(dailyRun);
  mocks.questions.mockResolvedValue({
    items: [question],
    pagination: { total_pages: 1 }
  });

  const rendered = renderWithProviders(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");

  expect(screen.queryByText("每日学习奖励")).not.toBeInTheDocument();
  expect(screen.queryByText("本次记录")).not.toBeInTheDocument();
  expect(screen.queryByText("本轮记录")).not.toBeInTheDocument();
  expect(screen.queryByText(/截止/)).not.toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

  mocks.run.mockResolvedValue({
    ...dailyRun,
    state: "completed",
    answered_count: 1,
    correct_count: 1
  });
  mocks.questions.mockResolvedValue({
    items: [
      {
        ...question,
        answered: true,
        feedback: {
          answer_id: "a1",
          submitted_answer: "apple",
          is_correct: true,
          accepted_at: "2026-10-07T00:00:00Z",
          accepted_answers: ["apple"]
        }
      }
    ],
    pagination: { total_pages: 1 }
  });
  rendered.unmount();

  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText("每日学习奖励")).toBeInTheDocument();
  expect(screen.getByText("本轮记录")).toBeInTheDocument();
  expect(screen.getByText(/截止/)).toBeInTheDocument();
});

it("词表续练按剩余词数显示进度，跨页自动回到未答题", async () => {
  const adaptive = {
    total: 20,
    remaining: 5,
    round: 3,
    round_size: 5,
    independent: 15,
    corrected: 0,
    partial: 0,
    weak: 0,
    insufficient: 0,
    spoken: 0
  };
  mocks.run.mockResolvedValue({
    ...run,
    practice_mode: "adaptive_v1",
    adaptive,
    target_count: 55,
    answered_count: 50
  });
  mocks.questions.mockImplementation(async (_id, { page }) => ({
    items:
      page === 1
        ? [{ ...question, answered: true }]
        : [
            {
              ...question,
              id: "last",
              position: 50,
              prompt: { definition: "待练的词", part_of_speech: "noun" }
            }
          ],
    pagination: { total_pages: 2, total: 55 }
  }));
  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText(/待练的词/)).toBeVisible();
  expect(screen.getByText(/剩余 5 个词/)).toBeVisible();
});

it("直练结束后区分独立和练后通过，能重新练习薄弱词", async () => {
  const adaptive = {
    total: 20,
    round_size: 5,
    round: 3,
    remaining: 0,
    independent: 15,
    corrected: 4,
    partial: 1,
    weak: 0,
    insufficient: 0,
    spoken: 0
  };
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    practice_mode: "adaptive_v1",
    adaptive,
    target_count: 45,
    answered_count: 45,
    correct_count: 39
  });
  mocks.plansDetail.mockResolvedValue({
    sources: [{ id: "list", state: "draft" }],
    question_types: ["spelling_zh_to_en"]
  });
  mocks.questions.mockResolvedValue({
    items: [
      {
        ...question,
        answered: true,
        feedback: {
          submitted_answer: "apple",
          accepted_answers: ["apple"],
          is_correct: true
        }
      }
    ],
    pagination: { total_pages: 1, total: 45 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText("已完成 20 个词，共作答 45 题")).toBeVisible();
  expect(screen.getByText("独立通过")).toBeVisible();
  expect(screen.getByText("练习后通过")).toBeVisible();
  expect(
    await screen.findByRole("link", { name: "再练薄弱词" })
  ).toHaveAttribute(
    "href",
    "/student/practice/new?wordlist=list&source=owned&weakFrom=run"
  );
});

const adaptiveRun = {
  ...run,
  practice_mode: "adaptive_v1",
  adaptive: {
    round: 1,
    round_size: 2,
    total: 2,
    remaining: 2,
    independent: 0,
    corrected: 0,
    partial: 0,
    weak: 0,
    insufficient: 0,
    spoken: 0
  }
};

it.each(["手", "不确定"])(
  "自动换题时连点「%s」不会误答下一个词",
  async (action) => {
    const first = {
      ...question,
      prompt: null,
      meaning_choice: { spelling: "hand", options: pairs }
    };
    const second = {
      ...first,
      id: "q2",
      position: 1,
      meaning_choice: { spelling: "work", options: pairs }
    };
    const pagination = { total_pages: 1, total: 2 };
    mocks.run.mockResolvedValue(adaptiveRun);
    mocks.questions.mockResolvedValue({ items: [first, second], pagination });
    mocks.answer.mockImplementationOnce(async () => {
      const graded = { ...first, answered: true, feedback_pending: true };
      const advanced = { ...adaptiveRun, answered_count: 1 };
      mocks.run.mockResolvedValue(advanced);
      mocks.questions.mockResolvedValue({
        items: [graded, second],
        pagination
      });
      return { question: graded, question_id: first.id, run: advanced };
    });
    renderWithProviders(<LearningPractice id="run" />);
    const tap = { detail: 1, clientX: 220, clientY: 450 };
    fireEvent.click(await screen.findByRole("button", { name: action }), tap);
    if (action === "手")
      fireEvent.click(screen.getByRole("button", { name: "提交" }), tap);
    await screen.findByText("work");
    const next = screen.getByRole("button", { name: "不确定" });
    await waitFor(() => expect(next).toBeEnabled());
    fireEvent.click(next, { ...tap, detail: 2 });
    expect(mocks.answer).toHaveBeenCalledOnce();
    fireEvent.click(next, { detail: 0 });
    expect(mocks.answer.mock.calls[1]![1]).toMatchObject({
      question_id: "q2",
      answer: "不确定"
    });
  }
);

it("自适应跟读两个回合按一个词结算", async () => {
  mocks.run.mockResolvedValue({
    ...adaptiveRun,
    state: "completed",
    answered_count: 2,
    adaptive: {
      ...adaptiveRun.adaptive,
      total: 1,
      round: 2,
      round_size: 1,
      remaining: 0,
      insufficient: 1
    }
  });
  mocks.questions.mockResolvedValue({
    items: [skippedReadAloud, { ...skippedReadAloud, id: "q2", position: 1 }],
    pagination: { total_pages: 1, total: 2 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  expect(await screen.findByText("已完成 1 个词，共作答 2 题")).toBeVisible();
  expect(screen.getByText("证据不足")).toBeVisible();
});

it("先考拼写时不把混练误标为单选题缺少材料", async () => {
  mocks.run.mockResolvedValue({
    ...adaptiveRun,
    question_type: "choice_en_to_zh"
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");
  expect(screen.queryByText(/本题没有合适的单选选项/)).toBeNull();
});
it("自适应首轮跳过翻译不会承诺立即显示参考句", async () => {
  mocks.run.mockResolvedValue(adaptiveRun);
  mocks.questions.mockResolvedValue({
    items: [
      {
        ...question,
        prompt: null,
        translation: {
          clues: [{ text: "把画放在墙面正中央。", style: "balanced_fluency" }],
          stage: "answer",
          can_retry: false
        }
      }
    ],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文译文");
  fireEvent.change(input, { target: { value: "Put" } });
  fireEvent.click(screen.getByRole("button", { name: "跳过本题" }));
  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "当前译文不会保存"
  );
  expect(screen.queryByText(/跳过后会显示参考句/)).toBeNull();
});

it("强弱读只在主动请求提示后按发音显示，缺失音频不提供播放", async () => {
  mocks.questions.mockResolvedValue({
    items: [{ ...question, form_spelling: true }],
    pagination: { total_pages: 1 }
  });
  mocks.audio.mockResolvedValue({
    phonetic: "/kæn/",
    audio: null,
    readings: [
      { style: "strong", phonetic: "kæn", audio: null },
      { style: "weak", phonetic: "/kən/", audio: null }
    ]
  });
  renderWithProviders(<LearningPractice id="run" />);
  const hint = await screen.findByRole("button", { name: "显示发音提示" });
  expect(mocks.audio).not.toHaveBeenCalled();
  fireEvent.click(hint);
  expect(await screen.findByText("强读")).toBeVisible();
  expect(screen.getByText("弱读")).toBeVisible();
  expect(screen.getAllByText("/kæn/")).toHaveLength(1);
  expect(screen.getByText("/kən/")).toBeVisible();
  expect(screen.queryByRole("button", { name: /弱读/ })).toBeNull();
});

it("显示发音提示后强读结束才播放弱读，复用同一次授权的音频", async () => {
  const players: { url: string; onended?: () => void }[] = [];
  vi.stubGlobal(
    "Audio",
    class {
      onended?: () => void;
      constructor(public url: string) {
        players.push(this);
      }
      play() {
        return Promise.resolve();
      }
      pause() {}
    }
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  mocks.questions.mockResolvedValue({
    items: [{ ...question, form_spelling: true }],
    pagination: { total_pages: 1 }
  });
  mocks.audio.mockResolvedValue({
    audio: null,
    readings: ["strong", "weak"].map((style) => ({
      style,
      phonetic: style === "strong" ? "kæn" : "kən",
      audio: {
        asset_id: style,
        url: "/" + style,
        expires_at: new Date(Date.now() + 60000).toISOString()
      }
    }))
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: "显示发音提示" }));
  await waitFor(() => expect(players.map((p) => p.url)).toEqual(["/strong"]));
  await act(async () => players[0]?.onended?.());
  await waitFor(() =>
    expect(players.map((p) => p.url)).toEqual(["/strong", "/weak"])
  );
  expect(mocks.audio).toHaveBeenCalledOnce();
});

function controlViewportFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let next = 0;
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
    queue.set(++next, frame);
    return next;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    queue.delete(id);
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return () => {
    const callbacks = [...queue.values()];
    queue.clear();
    act(() => {
      for (const callback of callbacks) callback(performance.now());
    });
  };
}

it("横屏拼写按实际可见区域露出提交按钮，收键盘后恢复被遮挡的题头", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 400,
    pageTop: 180,
    offsetTop: 180,
    scale: 1
  });
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("innerHeight", 990);

  const scroll = vi.fn();
  vi.stubGlobal("scrollBy", scroll);
  const layout = controlViewportFrames();
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  vi.stubGlobal("scrollY", 180);
  const header = document.querySelector("header")!;
  const actions = screen.getByRole("button", {
    name: "提交答案"
  }).parentElement!;
  vi.spyOn(header, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, -60, 800, 50)
  );
  vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 330, 380, 48)
  );
  vi.spyOn(actions, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 400, 380, 48)
  );
  act(() => input.focus());
  fireEvent(window, new Event("resize"));
  layout();
  expect(scroll).toHaveBeenCalledWith({ top: 56, behavior: "instant" });
  scroll.mockClear();
  input.blur();
  Object.assign(viewport, { height: 990, offsetTop: 0 });
  viewport.dispatchEvent(new Event("resize"));
  layout();
  expect(scroll.mock.calls[0]?.[0].top).toBeLessThan(0);
});

it("点提交期间输入失焦不提前恢复大布局，取消触摸不提交，首次有效点击只写一次", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 390,
    offsetTop: 0,
    pageTop: 0,
    scale: 1
  });
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("innerHeight", 820);
  const layout = controlViewportFrames();
  mocks.answer.mockReturnValue(new Promise(() => {}));
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "apple" } });
  const button = screen.getByRole("button", { name: "提交答案" });
  act(() => input.focus());
  fireEvent(window, new Event("resize"));
  layout();
  expect(input.closest("[data-compact]")).not.toBeNull();
  fireEvent.pointerDown(button);
  fireEvent.pointerCancel(button);
  expect(mocks.answer).not.toHaveBeenCalled();
  fireEvent.pointerDown(button);
  input.blur();
  viewport.height = 820;
  viewport.dispatchEvent(new Event("resize"));
  layout();
  expect(input.closest("[data-compact]")).not.toBeNull();
  fireEvent.pointerUp(button);
  fireEvent.click(button);
  fireEvent.click(button);
  expect(mocks.answer).toHaveBeenCalledOnce();
  expect(mocks.answer.mock.calls[0]?.[1]).toMatchObject({
    answer: "apple",
    question_id: "q1"
  });
});

it("多选提交后原位连点不会跳过反馈，下一次独立操作可以继续", async () => {
  const multi_select = {
    text: "a seed",
    highlight_start: 2,
    highlight_end: 6,
    options: [
      { option_id: "a", definition: "种子" },
      { option_id: "b", definition: "萌芽" }
    ]
  };
  const first = { ...question, prompt: null, multi_select };
  const next = { ...question, id: "q2", position: 1 };
  const graded = {
    ...first,
    answered: true,
    feedback: {
      is_correct: false,
      selected_option_ids: ["a"],
      correct_option_ids: ["a", "b"],
      submitted_answer: "",
      accepted_answers: ["种子", "萌芽"]
    }
  };
  const page = { items: [first, next], pagination: { total_pages: 1 } };
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "multi_select_en_to_zh"
  });
  mocks.questions.mockResolvedValue(page);
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({ ...page, items: [graded, next] });
    return { question: graded, question_id: first.id };
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("checkbox", { name: "种子" }));
  const point = { detail: 1, clientX: 343, clientY: 653 };
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }), point);
  const advance = await screen.findByRole("button", { name: "下一题" });
  fireEvent.click(advance, { ...point, detail: 2 });
  expect(screen.getByText(/漏选：/)).toHaveTextContent("萌芽");
  fireEvent.click(advance, { detail: 0 });
  expect(await screen.findByLabelText("英文拼写")).toBeVisible();
  expect(mocks.answer).toHaveBeenCalledOnce();
});

it.each([true, false])(
  "每日详情区分当天练习与整体确认进度（当日=%s）",
  async (today) => {
    const plan = sourceRepairPlan();
    plan.task.task_type = "daily";
    plan.task.daily_question_count = 10;
    plan.status = "ready";
    plan.can_start = true;
    plan.today_available_count = 3;
    plan.current_run = {
      ...run,
      state: "active",
      business_day: today ? plan.business_day : "2026-10-29",
      answered_count: 2,
      target_count: 5
    } as LearningPlan["current_run"];
    mocks.plansDetail.mockResolvedValue(plan);
    renderWithProviders(<LearningTaskPage id="task" />);
    const bar = await screen.findByRole("progressbar", { name: "今日进度" });
    expect(bar).toHaveAttribute("aria-valuenow", today ? "2" : "0");
    expect(bar).toHaveAttribute("aria-valuemax", today ? "5" : "3");
    expect(
      screen.getByRole("progressbar", { name: "跨天确认进度" })
    ).toHaveAttribute("aria-valuenow", "1");
  }
);

it("从今日重点直接续练，不新开轮次，并展示按任务计数的进度", async () => {
  mocks.overview.mockResolvedValue({
    business_day: "2026-12-18",
    server_time: "2026-12-18T00:00:00Z",
    next_day_at: "2026-12-18T20:00:00Z",
    today: { total: 5, completed: 2 },
    featured: {
      id: "p",
      name: "续练计划",
      kind: "daily",
      source: "personal",
      action: "resume",
      run_id: "already-open",
      value: 3,
      total: 5,
      unit: "question",
      status: "ready"
    },
    upcoming: [],
    upcoming_total: 0
  });
  mocks.studyTasks.mockResolvedValue({
    items: [],
    pagination: { page: 1, page_size: 12, total: 0, total_pages: 0 }
  });
  renderWithProviders(<LearningTaskList />);
  expect(await screen.findByRole("link", { name: /继续练习/ })).toHaveAttribute(
    "href",
    "/student/practice/already-open?from=tasks"
  );
  expect(screen.getByText(/2\s*\/\s*5/)).toBeInTheDocument();
  expect(mocks.plansList).not.toHaveBeenCalled();
});

it("长期多选一批完成后允许启动下一批", async () => {
  const plan = sourceRepairPlan();
  mocks.plansDetail.mockResolvedValue({
    ...plan,
    mode: "coverage_v1",
    mastery: undefined,
    task: { ...plan.task, question_type: "multi_select_en_to_zh" },
    status: "ready",
    can_start: true,
    current_run: {
      ...run,
      state: "completed",
      task_type: "longterm",
      answered_count: 2
    }
  });
  renderWithProviders(<LearningTaskPage id="task" />);
  expect(
    await screen.findByRole("button", { name: "开始下次练习" })
  ).toBeVisible();
});
it("掌握进度满额的到期任务仍可复习，不能把本轮差值当成本次题量", async () => {
  mocks.overview.mockResolvedValue({
    today: { total: 0, completed: 0 },
    upcoming: [],
    featured: {
      source: "personal",
      kind: "longterm",
      unit: "meaning",
      action: "review",
      value: 10,
      total: 10,
      status: "ready",
      name: "到期词义",
      id: "m"
    }
  });
  mocks.studyTasks.mockResolvedValue({
    items: [],
    pagination: { total: 0, total_pages: 0 }
  });
  renderWithProviders(<LearningTaskList />);
  expect(await screen.findByRole("button", { name: "开始复习" })).toBeVisible();
  expect(screen.queryByText(/剩余 0/)).toBeNull();
});

it.each(["home", "tasks", "starter"] as const)(
  "直接从 %s 开练，退出时回到发起页面",
  async (origin) => {
    renderWithProviders(<LearningPractice id="run" origin={origin} />);
    expect(
      await screen.findByRole("link", { name: "退出练习" })
    ).toHaveAttribute(
      "href",
      origin === "tasks" ? "/student/practice" : "/student/home?panel=tasks"
    );
  }
);

it("打卡完成后，长期任务属于可选练习", async () => {
  const item = {
    name: "长期复习",
    source: "personal",
    kind: "longterm",
    action: "start",
    status: "ready",
    value: 0,
    total: 5,
    unit: "question"
  };
  mocks.overview.mockResolvedValue({
    today: { completed: 3, total: 3 },
    featured: { ...item, id: "a" },
    upcoming: [{ ...item, id: "b" }],
    upcoming_total: 1
  });
  mocks.studyTasks.mockResolvedValue({
    items: [],
    pagination: { total: 0, total_pages: 0 }
  });
  renderWithProviders(<LearningTaskList />);
  expect(await screen.findByText("今天的任务已完成")).toBeVisible();
  expect(screen.getByRole("heading", { name: /可选练习/ })).toBeVisible();
});

it("scheduled skill spelling in a mixed plan is not a single-choice fallback", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    question_type: "choice_en_to_zh",
    practice_mode: "skill_v1"
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");
  expect(screen.queryByText(/已自动改为拼写练习/)).not.toBeInTheDocument();
});

it("distinguishes skill counts from word meanings and keeps the fixed main budget", () => {
  renderWithProviders(
    <PlanCoverage
      plan={{ ...sourceRepairPlan(), mode: "skill_v1" }}
      userId="learner-a"
      refresh={vi.fn()}
    />
  );
  expect(
    screen.getByText("同一考点的辨义和拼写分别记录进度。")
  ).toBeInTheDocument();
  expect(screen.getByText("未学习").parentElement).toHaveTextContent("3");
  expect(screen.getByText("已确认").parentElement).toHaveTextContent("1");
  expect(screen.queryByText(/含错题重练最多 30/)).toBeNull();
});

it("能力任务零到期且无下一复习日期时展示服务器的暂停原因", async () => {
  const plan = sourceRepairPlan();
  plan.mode = "skill_v1";
  plan.reasons = ["单选材料已用完，请重新确认来源"];
  mocks.plansDetail.mockResolvedValue(plan);
  renderWithProviders(<LearningTaskPage id="task" />);
  expect(await screen.findByText(plan.reasons[0]!)).toBeVisible();
});

it("新任务概览按能力统计长期考点，不能把跨天进度当成剩余题数", async () => {
  mocks.overview.mockResolvedValue({
    today: { total: 0, completed: 0 },
    upcoming: [],
    featured: {
      source: "personal",
      kind: "longterm",
      unit: "skill",
      action: "resume",
      run_id: "practice",
      value: 2,
      total: 8,
      status: "ready",
      name: "按考点练习",
      id: "skills"
    }
  });
  mocks.studyTasks.mockResolvedValue({
    items: [],
    pagination: { total: 0, total_pages: 0 }
  });
  renderWithProviders(<LearningTaskList />);
  expect(await screen.findByText(/2 \/ 8 项能力/)).toBeVisible();
  expect(screen.queryByText(/剩余 6/)).toBeNull();
});

it.each([true, false])(
  "技能单选标明辨义依据并按字符突出完整短语（例句=%s）",
  async (isSentence) => {
    mocks.run.mockResolvedValue({ ...run, practice_mode: "skill_v1" });
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...question,
          prompt: null,
          skill_kind: "single_choice",
          meaning_choice: {
            spelling: "look up",
            usage: {
              text: "📚 look up a word",
              highlight_start: 2,
              highlight_end: 9,
              is_sentence: isSentence
            },
            options: [{ option_id: "a", definition: "查阅" }]
          }
        }
      ],
      pagination: { total_pages: 1 }
    });
    renderWithProviders(<LearningPractice id="run" />);
    const heading = await screen.findByRole("heading", { name: /look up/ });
    expect(heading.querySelector("mark")).toHaveTextContent("look up");
    expect(
      screen.getByText(isSentence ? /根据例句/ : /根据结构/)
    ).toBeVisible();
  }
);

it("技能自定义单选在作答、反馈及历史中均不访问平台音频或讲解", async () => {
  const item = {
    ...question,
    prompt: null,
    skill_kind: "single_choice",
    meaning_choice: {
      spelling: "workshop",
      custom: true,
      options: [{ option_id: "a", definition: "工作坊" }]
    }
  };
  const graded = {
    ...item,
    answered: true,
    feedback: {
      ...recoveredQuestion.feedback,
      correct_option_id: "a",
      submitted_answer: "a",
      accepted_answers: ["工作坊"]
    }
  };
  mocks.run.mockResolvedValue({
    ...run,
    target_count: 1,
    practice_mode: "skill_v1"
  });
  mocks.capabilities.mockResolvedValue({
    practice_features: ["choice_explanation_v1"]
  });
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.answer.mockImplementationOnce(async () => {
    mocks.run.mockResolvedValue({
      ...run,
      target_count: 1,
      answered_count: 1,
      correct_count: 1,
      state: "completed",
      practice_mode: "skill_v1"
    });
    mocks.questions.mockResolvedValue({
      items: [graded],
      pagination: { total_pages: 1 }
    });
    return { question: graded };
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: /工作坊/ }));
  fireEvent.click(screen.getByRole("button", { name: "提交" }));
  const next = await screen.findByRole("button", { name: /查看本轮总结/ });
  expect(
    screen.queryByRole("button", { name: /展开解析|查看解析/ })
  ).toBeNull();
  fireEvent.click(next);
  await screen.findByRole("group", { name: "筛选本页记录" });
  expect(mocks.audio).not.toHaveBeenCalled();
  expect(mocks.choiceExplanation).not.toHaveBeenCalled();
});

it("技能结构拼写仅答后展示完整结构并请求当前目标的读音", async () => {
  const item = {
    ...question,
    skill_kind: "spelling",
    prompt: { part_of_speech: "phrase_verb", definition: "查阅 · ___ a word" }
  };
  const graded = {
    ...item,
    answered: true,
    form_spelling: true,
    feedback: {
      ...recoveredQuestion.feedback,
      submitted_answer: "look up",
      accepted_answers: ["look up"],
      full_structure: "look up a word"
    }
  };
  mocks.run.mockResolvedValue({ ...run, practice_mode: "skill_v1" });
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.answer.mockImplementationOnce(async () => {
    mocks.questions.mockResolvedValue({
      items: [graded, { ...question, id: "q2", position: 1 }],
      pagination: { total_pages: 1 }
    });
    return { question: graded };
  });
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  expect(screen.queryByText("look up a word")).toBeNull();
  expect(screen.getByText("动词短语")).toBeVisible();
  expect(screen.queryByRole("button", { name: /显示发音提示/ })).toBeNull();
  expect(mocks.audio).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: "look up" } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  expect(await screen.findByText("look up a word")).toBeVisible();
  expect(screen.queryByText("根据释义写出原形")).toBeNull();
  expect(screen.getByText("按提示写出英文")).toBeVisible();
  await waitFor(() =>
    expect(mocks.audio).toHaveBeenCalledWith(
      "run",
      item.id,
      "uk",
      expect.anything()
    )
  );
});

it("技能混练按可判首答统计，恢复后区分翻译改写的译意与提示用词", async () => {
  const translation = {
    ...question,
    prompt: null,
    answered: true,
    skill_kind: "translation",
    translation: {
      stage: "complete",
      can_retry: false,
      clues: [{ text: "打开门。", style: "balanced_fluency" }],
      first_answer: "Unlock the door.",
      first_assessment: { meaning: "correct", target_usage: "needs_work" },
      rewrite_answer: "Open the door.",
      rewrite_assessment: { meaning: "correct", target_usage: "correct" },
      reference: "Open the door."
    },
    feedback: { ...recoveredQuestion.feedback, is_correct: true }
  };
  const ungraded = {
    ...translation,
    id: "q2",
    position: 1,
    translation: {
      stage: "complete",
      can_retry: false,
      clues: [{ text: "关上门。", style: "balanced_fluency" }],
      first_answer: "Shut the door.",
      first_assessment: { meaning: "uncertain", target_usage: "uncertain" },
      reference: "Close the door."
    },
    feedback: { ...recoveredQuestion.feedback, is_correct: false }
  };
  const spelling = { ...recoveredQuestion, id: "q3", position: 2 };
  mocks.run.mockResolvedValue({
    ...run,
    target_count: 3,
    answered_count: 3,
    correct_count: 2,
    state: "completed",
    practice_mode: "skill_v1",
    skill_progress: {
      main_total: 3,
      main_answered: 3,
      graded_count: 2,
      ungraded_count: 1,
      first_correct: 2,
      independent_correct: 1,
      remedy_count: 0,
      remedy_remaining: 0,
      corrected_count: 0,
      goal_count: 3,
      covered_goals: 3,
      mastered_skills: 0,
      meaning_correct: 1,
      independent_use: 0,
      assisted_use: 1
    },
    translation_summary: {
      question_count: 2,
      meaning_correct_count: 1,
      meaning_needs_work_count: 0,
      skipped_count: 0,
      uncertain_count: 1,
      independent_count: 0,
      assisted_count: 1
    }
  });
  mocks.questions.mockResolvedValue({
    items: [translation, ungraded, spelling],
    pagination: { total_pages: 1 }
  });
  renderWithProviders(<LearningPractice id="run" />);
  await screen.findByRole("group", { name: "筛选本页记录" });
  expect(screen.getByText("正确率 100%")).toBeVisible();
  expect(screen.getByText(/独立答对 1\/2/)).toBeVisible();
  expect(
    screen.getByText(/首答达意 1.*独立用词 0.*提示后用词 1/)
  ).toBeVisible();
  expect(screen.getByText(/暂未判定 1/)).toBeVisible();
  expect(screen.getByRole("button", { name: "回答有误 (0)" })).toBeVisible();
});

it("技能翻译明确不会计入可判首答，刷新后可从错误筛选查看记录", async () => {
  const item = {
    ...question,
    prompt: null,
    skill_kind: "translation",
    translation: {
      stage: "answer",
      can_retry: false,
      clues: [{ text: "把画挂起来。", style: "word_for_word" }]
    }
  };
  const active = { ...run, target_count: 1, practice_mode: "skill_v1" };
  const graded = {
    ...item,
    answered: true,
    translation: {
      ...item.translation,
      stage: "complete",
      reference: "Hang the picture."
    },
    feedback: {
      ...recoveredQuestion.feedback,
      is_correct: false,
      submitted_answer: "",
      accepted_answers: ["Hang the picture."]
    }
  };
  mocks.run.mockResolvedValue(active);
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.translation.mockResolvedValueOnce({
    run: {
      ...active,
      state: "completed",
      answered_count: 1,
      skill_progress: {
        main_total: 1,
        main_answered: 1,
        first_correct: 0,
        independent_correct: 0,
        graded_count: 1,
        ungraded_count: 0,
        meaning_correct: 0,
        independent_use: 0,
        assisted_use: 0,
        goal_count: 1,
        covered_goals: 1,
        remedy_count: 0,
        corrected_count: 0,
        remedy_remaining: 0,
        mastered_skills: 0
      }
    },
    question: graded
  });
  renderWithProviders(<LearningPractice id="run" />);
  fireEvent.click(await screen.findByRole("button", { name: /不会.*参考句/ }));
  expect(mocks.translation.mock.calls[0]?.[2]).toMatchObject({
    action: "reveal"
  });
  fireEvent.click(await screen.findByRole("button", { name: "查看本轮总结" }));
  fireEvent.click(await screen.findByRole("button", { name: "回答有误 (1)" }));
  expect(screen.getByText("Hang the picture.")).toBeVisible();
  expect(screen.queryByText("已跳过")).toBeNull();
});

it("完成技能混练后可按题目身份重新打开早先单选的授权例句", async () => {
  const usage = {
    text: "👋 My hand.",
    highlight_start: 5,
    highlight_end: 9,
    is_sentence: true
  };
  const choice = {
    ...question,
    prompt: null,
    answered: true,
    skill_kind: "single_choice",
    meaning_choice: {
      spelling: "hand",
      usage,
      options: pairs.map(({ option_id, definition }) => ({
        option_id,
        definition
      }))
    },
    feedback: {
      ...recoveredQuestion.feedback,
      submitted_answer: "a",
      accepted_answers: ["手"],
      correct_option_id: "a"
    }
  };
  mocks.capabilities.mockResolvedValue({
    practice_features: ["choice_explanation_v1"]
  });
  mocks.questions.mockResolvedValue({
    items: [choice, { ...recoveredQuestion, id: "q2", position: 1 }],
    pagination: { total_pages: 1 }
  });
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    answered_count: 2,
    correct_count: 2,
    practice_mode: "skill_v1"
  });
  mocks.choiceExplanation.mockResolvedValueOnce({
    question_id: choice.id,
    options: [...pairs].reverse(),
    example: { ...usage, translation: "我的手。" }
  });
  renderWithProviders(<LearningPractice id="run" />);
  const open = await screen.findByRole("button", { name: "查看解析" });
  expect(mocks.choiceExplanation).not.toHaveBeenCalled();
  fireEvent.click(open);
  expect(await screen.findByText("我的手。")).toBeVisible();
  expect(screen.getByText("hand", { selector: "mark" })).toBeVisible();
  expect(mocks.choiceExplanation).toHaveBeenCalledWith(
    "run",
    "q1",
    expect.anything()
  );
  fireEvent.click(screen.getByRole("button", { name: "收起解析" }));
  expect(screen.queryByText("我的手。")).toBeNull();
});

it("恢复未评测的技能翻译可重试，仍无结论时结束并保留参考句，正确率不显示零分", async () => {
  const review = {
    ...question,
    prompt: null,
    skill_kind: "translation",
    translation: {
      stage: "review",
      can_retry: true,
      first_answer: "I had a seat.",
      clues: [{ text: "我坐下了。", style: "balanced_fluency" }],
      first_assessment: { meaning: "uncertain", target_usage: "uncertain" }
    }
  };
  const active = { ...run, target_count: 1, practice_mode: "skill_v1" };
  const final = {
    ...review,
    answered: true,
    translation: {
      ...review.translation,
      stage: "complete",
      can_retry: false,
      reference: "I sat down."
    },
    feedback: {
      ...recoveredQuestion.feedback,
      is_correct: false,
      submitted_answer: "I had a seat.",
      accepted_answers: ["I sat down."]
    }
  };
  mocks.run.mockResolvedValue(active);
  mocks.questions.mockResolvedValue({
    items: [review],
    pagination: { total_pages: 1 }
  });
  mocks.translation
    .mockResolvedValueOnce({
      run: active,
      question: {
        ...review,
        translation: { ...review.translation, can_retry: false }
      }
    })
    .mockResolvedValueOnce({
      run: {
        ...active,
        state: "completed",
        answered_count: 1,
        skill_progress: {
          main_total: 1,
          main_answered: 1,
          first_correct: 0,
          independent_correct: 0,
          graded_count: 0,
          ungraded_count: 1,
          meaning_correct: 0,
          independent_use: 0,
          assisted_use: 0,
          goal_count: 1,
          covered_goals: 1,
          remedy_count: 0,
          corrected_count: 0,
          remedy_remaining: 0,
          mastered_skills: 0
        }
      },
      question: final
    });
  renderWithProviders(<LearningPractice id="run" />);
  const retry = await screen.findByRole("button", { name: "重试判定" });
  fireEvent.click(retry);
  fireEvent.click(retry);
  await waitFor(() => expect(retry).not.toBeInTheDocument());
  expect(screen.queryByText("I sat down.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "结束本题并看参考句" }));
  expect(await screen.findByText("I sat down.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "查看本轮总结" }));
  expect(mocks.translation.mock.calls.map((args) => args[2].action)).toEqual([
    "retry",
    "reveal"
  ]);
  expect(screen.getByText("暂无可判结果")).toBeVisible();
  expect(screen.getByRole("button", { name: "回答有误 (0)" })).toBeVisible();
  expect(screen.queryByText(/独立答对 0\/0/)).toBeNull();
});

it("听写播放失败可重试，成功后才允许作答，重播保留输入", async () => {
  const play = vi
    .fn()
    .mockRejectedValueOnce(new Error("blocked"))
    .mockResolvedValue(undefined);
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
  const item = {
    ...question,
    skill_kind: "dictation",
    prompt: { definition: "I ____ every day.", part_of_speech: "verb" }
  };
  mocks.run.mockResolvedValue({ ...run, practice_mode: "skill_v1" });
  mocks.questions.mockResolvedValue({
    items: [item],
    pagination: { total_pages: 1 }
  });
  mocks.audio.mockResolvedValue({
    policy_version: "dictation_v1",
    audio: {
      accent_group: "uk",
      url: "/audio",
      expires_at: new Date(Date.now() + 60000).toISOString()
    }
  });
  renderWithProviders(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  fireEvent.change(input, { target: { value: "read" } });
  await waitFor(() => expect(play).toHaveBeenCalledOnce());
  const button = screen.getByRole("button", { name: "提交答案" });
  expect(button).toBeDisabled();
  expect(screen.queryByRole("button", { name: /显示发音提示/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "播放听写录音" }));
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
  await waitFor(() => expect(play).toHaveBeenCalledTimes(3));
  expect(input).toHaveValue("read");
  expect(mocks.answer).not.toHaveBeenCalled();
  expect(mocks.audio).toHaveBeenCalledWith(
    "run",
    item.id,
    "uk",
    expect.anything()
  );
});

it("长期听写计划显示听写规则，不显示辨义和拼写的规则", () => {
  renderWithProviders(
    <PlanCoverage
      plan={{
        ...sourceRepairPlan(),
        mode: "skill_v1",
        question_types: ["dictation"]
      }}
      userId="learner-a"
      refresh={vi.fn()}
    />
  );
  expect(screen.getByText(/听写进度单独记录/)).toBeVisible();
  expect(screen.queryByText(/辨义和拼写分别记录/)).toBeNull();
});
it("听写历史由学生主动播放已答原题录音", async () => {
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
  mocks.run.mockResolvedValue({
    ...run,
    practice_mode: "skill_v1",
    target_count: 1,
    answered_count: 1,
    state: "completed",
    correct_count: 1
  });
  mocks.questions.mockResolvedValue({
    items: [
      {
        ...recoveredQuestion,
        skill_kind: "dictation",
        prompt: { definition: "an ____", part_of_speech: "noun" }
      }
    ],
    pagination: { total_pages: 1 }
  });
  mocks.audio.mockResolvedValue({
    policy_version: "dictation_v1",
    audio: {
      accent_group: "uk",
      url: "/audio",
      expires_at: new Date(Date.now() + 60000).toISOString()
    }
  });
  renderWithProviders(<LearningPractice id="run" />);
  const button = await screen.findByRole("button", { name: "播放听写录音" });
  expect(mocks.audio).not.toHaveBeenCalled();
  fireEvent.click(button);
  await screen.findByRole("button", { name: "重播听写录音" });
  expect(mocks.audio).toHaveBeenCalledWith(
    "run",
    recoveredQuestion.id,
    "uk",
    expect.anything()
  );
});

it("首次打开任务页时概览和列表并行读取，概览返回后不重复请求", async () => {
  let resolveOverview!: (value: unknown) => void;
  mocks.overview.mockReturnValueOnce(
    new Promise((resolve) => {
      resolveOverview = resolve;
    })
  );
  mocks.studyTasks.mockResolvedValue({
    items: [],
    pagination: { page: 1, page_size: 12, total: 0, total_pages: 0 }
  });
  renderWithProviders(<LearningTaskList />);
  await waitFor(() => expect(mocks.studyTasks).toHaveBeenCalledTimes(1));
  expect(mocks.overview).toHaveBeenCalledTimes(1);
  resolveOverview({
    business_day: "2026-12-18",
    server_time: "2026-12-18T00:00:00Z",
    next_day_at: "2026-12-18T20:00:00Z",
    today: { total: 5, completed: 2 },
    featured: null,
    upcoming: [],
    upcoming_total: 0
  });
  expect(await screen.findByText(/2\s*\/\s*5/)).toBeVisible();
  expect(mocks.studyTasks).toHaveBeenCalledTimes(1);
});

it("概览失败后次日重试时重新读取列表，不展示前一天的任务", async () => {
  mocks.overview
    .mockRejectedValueOnce(new HttpError(500, "failed"))
    .mockResolvedValueOnce({
      business_day: "2026-12-19",
      server_time: "2026-12-19T00:00:00Z",
      next_day_at: "2026-12-19T20:00:00Z",
      today: { total: 0, completed: 0 },
      featured: null,
      upcoming: [],
      upcoming_total: 0
    });
  const empty = {
    items: [],
    pagination: { page: 1, page_size: 12, total: 0, total_pages: 0 }
  };
  mocks.studyTasks
    .mockResolvedValueOnce({
      ...empty,
      pagination: { ...empty.pagination, total: 9 }
    })
    .mockResolvedValueOnce(empty);
  renderWithProviders(<LearningTaskList />);
  fireEvent.click(await screen.findByRole("button", { name: "重试" }));
  await waitFor(() => expect(mocks.studyTasks).toHaveBeenCalledTimes(2));
  expect(
    await screen.findByRole("heading", { name: /全部任务\s*0/ })
  ).toBeVisible();
});

it.each(["answer", "rewrite"])(
  "翻译草稿 %s 取消退出和翻页后保留，确认后可翻页",
  async (stage) => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    onTestFinished(() => confirm.mockRestore());
    mocks.questions.mockResolvedValue({
      items: [
        {
          ...question,
          prompt: null,
          translation: {
            clues: [],
            stage,
            first_answer: stage === "rewrite" ? "First." : undefined
          }
        }
      ],
      pagination: { total_pages: 2 }
    });
    renderWithProviders(<LearningPractice id="run" />);
    const field = await screen.findByRole("textbox");
    fireEvent.change(field, { target: { value: "New draft." } });
    const exit = screen.getByRole("link", { name: "退出练习" });
    expect(fireEvent.click(exit)).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    expect(field).toHaveFocus();
    const next = screen.getByRole("button", { name: "下一页" });
    fireEvent.click(next);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(field).toHaveValue("New draft.");
    expect(mocks.questions).toHaveBeenCalledTimes(1);
    confirm.mockReturnValue(true);
    fireEvent.click(next);
    await screen.findByText("2 / 2");
    expect(screen.getByRole("textbox")).not.toHaveValue("New draft.");
  }
);

it("个人任务末页越界时重新读取最后有效页", async () => {
  mocks.overview.mockResolvedValue({
    today: { total: 0, completed: 0 },
    featured: null,
    upcoming: [],
    upcoming_total: 0
  });
  mocks.studyTasks
    .mockResolvedValueOnce({
      items: [],
      pagination: { total: 13, total_pages: 2 }
    })
    .mockResolvedValueOnce({
      items: [],
      pagination: { total: 12, total_pages: 1 }
    })
    .mockResolvedValue({
      items: [
        {
          id: "p",
          name: "剩余计划",
          kind: "daily",
          source: "personal",
          action: "start",
          status: "ready",
          value: 0,
          total: 5,
          unit: "question"
        }
      ],
      pagination: { total: 12, total_pages: 1 }
    });
  const { QueryClient, QueryClientProvider } =
    await import("@tanstack/react-query");
  const { browserQueryDefaults } = await import("@tsz/shared");
  const { render } = await import("@testing-library/react");
  const client = new QueryClient({ defaultOptions: browserQueryDefaults });
  render(
    <QueryClientProvider client={client}>
      <LearningTaskList />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole("button", { name: "下一页" }));
  await screen.findAllByText("剩余计划");
  expect(mocks.studyTasks.mock.calls.map(([q]) => q.page)).toEqual([1, 2, 1]);
  expect(screen.queryByText("2 / 1")).toBeNull();
});

async function openReadyPlan() {
  mocks.plansDetail.mockResolvedValue({
    ...sourceRepairPlan(),
    status: "ready",
    can_start: true
  });
  const view = renderWithProviders(<LearningTaskPage id="task" />);
  const start = await screen.findByRole("button", { name: "开始练习" });
  mocks.plansDetail.mockClear();
  fireEvent.click(start);
  return view;
}

it("开练后直接显示首题，答题后回读进度、题目和详情，再次进入重新取题", async () => {
  mocks.plansStart.mockResolvedValueOnce({
    ...run,
    initial_questions: {
      items: [question],
      pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 }
    }
  });
  const view = await openReadyPlan();
  await waitFor(() => expect(mocks.plansStart).toHaveBeenCalledTimes(1));
  view.rerender(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  expect(mocks.run).not.toHaveBeenCalled();
  expect(mocks.questions).not.toHaveBeenCalled();
  expect(mocks.plansDetail).not.toHaveBeenCalled();
  mocks.run.mockResolvedValue({ ...run, answered_count: 1 });
  mocks.answer.mockResolvedValue({});
  fireEvent.change(input, { target: { value: "apple" } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await waitFor(() => expect(mocks.plansDetail).toHaveBeenCalledTimes(1));
  expect(mocks.run).toHaveBeenCalledTimes(1);
  expect(mocks.questions).toHaveBeenCalledTimes(1);
  view.rerender(<div />);
  view.rerender(<LearningPractice id="run" />);
  await waitFor(() => expect(mocks.questions).toHaveBeenCalledTimes(2));
  expect(mocks.run).toHaveBeenCalledTimes(2);
});

it("忙碌时可取消等待，再次点击使用同一请求键", async () => {
  const busy = Object.assign(
    new HttpError(429, "busy", [], "learning_start_busy"),
    { retryAfterSeconds: 1 }
  );
  mocks.plansStart
    .mockRejectedValueOnce(busy)
    .mockResolvedValueOnce({ id: "run" });
  await openReadyPlan();
  fireEvent.click(await screen.findByRole("button", { name: "取消等待" }));
  const start = screen.getByRole("button", { name: "开始练习" });
  await waitFor(() => expect(start).toBeEnabled());
  expect(mocks.plansStart).toHaveBeenCalledTimes(1);
  fireEvent.click(start);
  await waitFor(() => expect(mocks.plansStart).toHaveBeenCalledTimes(2));
  expect(mocks.plansStart.mock.calls[1]![1]).toEqual(
    mocks.plansStart.mock.calls[0]![1]
  );
});

it.each(["旧服务", "已有进度", "切换账号", "首批过期"])(
  "%s 时必须重新向服务器读题",
  async (kind) => {
    mocks.plansStart.mockResolvedValueOnce({
      ...run,
      answered_count: kind === "已有进度" ? 1 : 0,
      ...(kind === "旧服务"
        ? {}
        : {
            initial_questions: {
              items: [question],
              pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 }
            }
          })
    });
    const view = await openReadyPlan();
    await waitFor(() => expect(mocks.plansStart).toHaveBeenCalledTimes(1));
    if (kind === "切换账号")
      mocks.user = { id: "learner-b", roles: ["student"] };
    if (kind === "首批过期") {
      const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 11_000);
      onTestFinished(() => clock.mockRestore());
    }
    view.rerender(<LearningPractice id="run" />);
    await screen.findByLabelText("英文拼写");
    expect(mocks.run).toHaveBeenCalledTimes(1);
    expect(mocks.questions).toHaveBeenCalledTimes(1);
    expect(mocks.plansDetail).toHaveBeenCalledTimes(1);
  }
);

it("开练仍在限流时允许手动恢复，不立刻追加详情请求", async () => {
  mocks.plansStart.mockRejectedValueOnce(
    Object.assign(new HttpError(429, "busy", [], "learning_start_busy"), {
      retryAfterSeconds: 20
    })
  );
  await openReadyPlan();
  await screen.findByRole("alert");
  expect(screen.getByRole("button", { name: "开始练习" })).toBeEnabled();
  expect(mocks.plansDetail).not.toHaveBeenCalled();
});

it("开练响应耗时和路由切换接近日界时重新读取进度与题目", async () => {
  let now = Date.now();
  const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
  onTestFinished(() => clock.mockRestore());
  mocks.plansStart.mockImplementationOnce(async () => {
    now += 3000;
    return {
      ...run,
      server_time: "2026-12-20T19:59:55Z",
      expires_at: "2026-12-20T20:00:00Z",
      initial_questions: {
        items: [question],
        pagination: { page: 1, page_size: 50, total: 1, total_pages: 1 }
      }
    };
  });
  const view = await openReadyPlan();
  await waitFor(() => expect(mocks.plansStart).toHaveBeenCalledTimes(1));
  now += 1500;
  view.rerender(<LearningPractice id="run" />);
  await screen.findByLabelText("英文拼写");
  expect(mocks.run).toHaveBeenCalledTimes(1);
  expect(mocks.questions).toHaveBeenCalledTimes(1);
});

it.each([
  "确认",
  "跨端超前",
  "另一端归档",
  "完成",
  "回执错题",
  "技能",
  "多页",
  "提交冲突",
  "取题失败"
])(
  "掌握练习始终回读进度和题目，只跳过普通答题的详情请求（%s）",
  async (kind) => {
    const initial = {
      ...run,
      practice_mode: kind === "技能" ? "skill_v1" : "mastery_v1",
      question_type: "spelling_zh_to_en",
      task_revision: 2
    };
    const second = { ...question, id: "q2", position: 1 };
    const pagination = {
      page: 1,
      page_size: 50,
      total: 2,
      total_pages: kind === "多页" ? 2 : 1
    };
    const finished = kind === "完成" || kind === "跨端超前";
    const active = {
      ...initial,
      answered_count: 1,
      correct_count: 1
    };
    const completed = { ...active, state: "completed", answered_count: 2 };
    mocks.plansDetail.mockResolvedValue(sourceRepairPlan());
    mocks.run.mockResolvedValue(initial);
    mocks.questions.mockResolvedValue({
      items: [question, second],
      pagination
    });
    mocks.answer.mockImplementationOnce(async () => {
      mocks.run.mockResolvedValue(
        finished
          ? completed
          : kind === "另一端归档"
            ? { ...active, state: "cancelled" }
            : active
      );
      mocks.questions.mockResolvedValue({
        items: [recoveredQuestion, { ...second, answered: finished }],
        pagination
      });
      if (kind === "提交冲突") throw new HttpError(409, "conflict");
      if (kind === "取题失败")
        mocks.questions.mockRejectedValueOnce(new Error("offline"));
      return {
        run: kind === "完成" ? completed : active,
        question: recoveredQuestion,
        question_id: kind === "回执错题" ? "other" : "q1",
        answer_id: "saved-answer",
        is_correct: true
      };
    });
    renderWithProviders(<LearningPractice id="run" />);
    const input = await screen.findByLabelText("英文拼写");
    await waitFor(() => expect(mocks.plansDetail).toHaveBeenCalledOnce());
    mocks.plansDetail.mockClear();
    mocks.run.mockClear();
    mocks.questions.mockClear();
    fireEvent.change(input, { target: { value: "apple" } });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    if (kind === "确认") {
      const next = await screen.findByRole("button", { name: "下一题" });
      await waitFor(() => expect(next).toBeEnabled());
      expect(mocks.run).toHaveBeenCalledOnce();
      expect(mocks.plansDetail).not.toHaveBeenCalled();
      expect(mocks.questions).toHaveBeenCalledOnce();
      fireEvent.click(next);
      await screen.findByRole("heading", { name: /第 2 题/ });
      expect(mocks.run).toHaveBeenCalledTimes(2);
      expect(mocks.questions).toHaveBeenCalledTimes(2);
      expect(mocks.plansDetail).not.toHaveBeenCalled();
    } else {
      if (kind === "另一端归档") {
        expect(await screen.findByText(/已取消/)).toBeVisible();
        expect(screen.queryByRole("button", { name: "下一题" })).toBeNull();
        expect(screen.queryByLabelText("英文拼写")).toBeNull();
      }
      await waitFor(() => expect(mocks.plansDetail).toHaveBeenCalledOnce());
      expect(mocks.run).toHaveBeenCalledOnce();
      expect(mocks.questions).toHaveBeenCalledOnce();
      if (finished)
        expect(
          await screen.findByRole("button", { name: "查看本轮总结" })
        ).toBeEnabled();
    }
    expect(mocks.answer).toHaveBeenCalledOnce();
  }
);

it.each(["正常", "已取消", "下一题时取消", "已完成", "返回其他轮次"])(
  "使用题目同事务的进度，答题和拼写换题不再单独读进度（%s）",
  async (kind) => {
    const initial = {
      ...run,
      practice_mode: "mastery_v1",
      question_type: "spelling_zh_to_en",
      task_revision: 2
    };
    const active = { ...initial, answered_count: 1, correct_count: 1 };
    const cancelled = { ...active, state: "cancelled" };
    const completed = { ...active, state: "completed", answered_count: 2 };
    const second = { ...question, id: "q2", position: 1 };
    const pagination = { page: 1, page_size: 50, total: 2, total_pages: 1 };
    mocks.plansDetail.mockResolvedValue(sourceRepairPlan());
    mocks.run.mockResolvedValue(initial);
    mocks.questions.mockResolvedValue({
      items: [question, second],
      pagination
    });
    mocks.answer.mockImplementationOnce(async () => {
      mocks.run.mockResolvedValue(cancelled);
      mocks.questions.mockImplementation(async (_id, _query, options) => {
        const current_run =
          kind === "已完成"
            ? completed
            : kind === "已取消" ||
                (kind === "下一题时取消" &&
                  mocks.questions.mock.calls.length === 2)
              ? cancelled
              : kind === "返回其他轮次"
                ? { ...active, id: "other" }
                : active;
        return {
          items: [
            recoveredQuestion,
            { ...second, answered: kind === "已完成" }
          ],
          pagination,
          ...(options.includeCurrentRun ? { current_run } : {})
        };
      });
      return {
        question_id: "q1",
        question: recoveredQuestion,
        run: kind === "已完成" ? completed : active
      };
    });
    renderWithProviders(<LearningPractice id="run" />);
    const input = await screen.findByLabelText("英文拼写");
    await waitFor(() => expect(mocks.plansDetail).toHaveBeenCalledOnce());
    mocks.run.mockClear();
    mocks.questions.mockClear();
    mocks.plansDetail.mockClear();
    fireEvent.change(input, { target: { value: "apple" } });
    fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
    const next = kind === "正常" || kind === "下一题时取消";
    if (next) {
      const button = await screen.findByRole("button", { name: "下一题" });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
    }
    if (kind === "正常") {
      await screen.findByRole("heading", { name: /第 2 题/ });
      expect(mocks.plansDetail).not.toHaveBeenCalled();
    } else if (kind === "已完成") {
      expect(
        await screen.findByRole("button", { name: "查看本轮总结" })
      ).toBeEnabled();
    } else {
      await screen.findByText(/已取消/);
      expect(screen.queryByLabelText("英文拼写")).toBeNull();
    }
    expect(mocks.questions).toHaveBeenCalledTimes(next ? 2 : 1);
    expect(mocks.run).toHaveBeenCalledTimes(kind === "返回其他轮次" ? 1 : 0);
  }
);

it.each([false, true])(
  "单选采用题页进度，遇到并发归档时不回退为进行中（并发=%s）",
  async (concurrent) => {
    const { QueryClient, QueryClientProvider } =
      await import("@tanstack/react-query");
    const { render } = await import("@testing-library/react");
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    const initial = {
      ...run,
      practice_mode: "mastery_v1",
      question_type: "choice_zh_to_en"
    };
    const active = { ...initial, answered_count: 1 };
    const cancelled = { ...active, state: "cancelled" };
    const first = {
      ...question,
      options: pairs.map(({ option_id, spelling }) => ({ option_id, spelling }))
    };
    const second = { ...first, id: "q2", position: 1 };
    const graded = {
      ...first,
      answered: true,
      feedback: {
        ...recoveredQuestion.feedback,
        is_correct: false,
        submitted_answer: "不确定",
        correct_option_id: "a"
      }
    };
    const pagination = { page: 1, page_size: 50, total: 2, total_pages: 1 };
    mocks.plansDetail.mockResolvedValue(sourceRepairPlan());
    mocks.run.mockResolvedValueOnce(initial).mockResolvedValue(cancelled);
    mocks.questions
      .mockResolvedValueOnce({ items: [first, second], pagination })
      .mockImplementationOnce(async (_id, _query, options) => {
        if (concurrent)
          client.setQueryData(
            ["learning", "learner-a", "run", "run"],
            cancelled
          );
        return {
          items: [graded, second],
          pagination,
          ...(options.includeCurrentRun ? { current_run: active } : {})
        };
      });
    mocks.answer.mockResolvedValueOnce({
      question: graded,
      question_id: "q1",
      run: active
    });
    render(
      <QueryClientProvider client={client}>
        <LearningPractice id="run" />
      </QueryClientProvider>
    );
    fireEvent.click(await screen.findByRole("button", { name: "不确定" }));
    if (concurrent) await screen.findByText(/已取消/);
    else
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "下一题" })).toBeEnabled()
      );
    expect(mocks.run).toHaveBeenCalledTimes(concurrent ? 2 : 1);
    expect(mocks.questions).toHaveBeenCalledTimes(2);
    expect(mocks.answer).toHaveBeenCalledOnce();
  }
);

it("两题首屏显示完整题量，首次提交后一次读回完整页和进度", async () => {
  const initial = {
    ...run,
    target_count: 3,
    practice_mode: "mastery_v1",
    question_type: "spelling_zh_to_en"
  };
  const second = { ...question, id: "q2", position: 1 };
  const third = { ...question, id: "q3", position: 2 };
  mocks.plansStart.mockResolvedValueOnce({
    ...initial,
    initial_questions: {
      items: [question, second],
      pagination: { page: 1, page_size: 2, total: 3, total_pages: 2 }
    }
  });
  const view = await openReadyPlan();
  await waitFor(() => expect(mocks.plansStart).toHaveBeenCalledOnce());
  view.rerender(<LearningPractice id="run" />);
  const input = await screen.findByLabelText("英文拼写");
  expect(mocks.questions).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "下一页" })).toBeNull();
  expect(screen.getByRole("progressbar", { name: "本次进度" })).toHaveAttribute(
    "aria-valuemax",
    "3"
  );
  const active = { ...initial, answered_count: 1, correct_count: 1 };
  mocks.answer.mockResolvedValueOnce({
    question_id: "q1",
    question: recoveredQuestion,
    run: active
  });
  mocks.questions.mockResolvedValue({
    items: [recoveredQuestion, second, third],
    pagination: { page: 1, page_size: 50, total: 3, total_pages: 1 },
    current_run: active
  });
  fireEvent.change(input, { target: { value: "apple" } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "下一题" })).toBeEnabled()
  );
  expect(mocks.questions).toHaveBeenCalledTimes(1);
  expect(mocks.questions).toHaveBeenCalledWith(
    "run",
    { page: 1, page_size: 50 },
    expect.objectContaining({ includeCurrentRun: true })
  );
  expect(mocks.run).not.toHaveBeenCalled();
});

it("启蒙课完成后返回课程面板", async () => {
  mocks.run.mockResolvedValue({
    ...run,
    state: "completed",
    answered_count: 2,
    correct_count: 1
  });
  renderWithProviders(<LearningPractice id="run" origin="starter" />);
  expect(await screen.findByRole("link", { name: "返回课程" })).toHaveAttribute(
    "href",
    "/student/home?panel=tasks"
  );
});
