import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { TranslationQuestion } from "./TranslationQuestion";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const original = "Put the picture in the middle of the wall.";
function renderTranslation(stage: "answer" | "rewrite") {
  const onAction = vi.fn();
  renderWithProviders(
    <TranslationQuestion
      question={{
        stage,
        clues: [
          { text: "把画放在墙面正中央。", style: "balanced_fluency" },
          { text: "画居墙中。", style: "adapted_creation" },
          { text: "居中画于墙上。", style: "word_for_word" }
        ],
        ...(stage === "rewrite" && {
          first_answer: original,
          first_assessment: { meaning: "correct", target_usage: "needs_work" },
          target_word: "center",
          part_of_speech: "verb"
        }),
        can_retry: false
      }}
      busy={false}
      retrySubmission={false}
      error=""
      continueLabel="下一题"
      continueRef={null}
      onAction={onAction}
      onContinue={vi.fn()}
    />
  );
  return { input: screen.getByRole<HTMLTextAreaElement>("textbox"), onAction };
}

it("改写时按需对照原答案，不能把未修改的答案再次提交", () => {
  const { input, onAction } = renderTranslation("rewrite");
  const submit = screen.getByRole("button", { name: "提交改写" });
  expect(input).toHaveValue(original);
  expect(submit).toBeDisabled();
  fireEvent.change(input, {
    target: { value: `  ${original.replace(" ", "  ")}\n` }
  });
  fireEvent.submit(input.form!);
  expect(onAction).not.toHaveBeenCalled();
  const answer = "Center the picture on the wall.";
  fireEvent.change(input, { target: { value: answer } });
  expect(screen.queryByText(original)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "查看原答案" }));
  expect(screen.getByText(original)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "收起原答案" }));
  expect(input).toHaveValue(answer);
  fireEvent.click(submit);
  expect(onAction).toHaveBeenCalledWith({ action: "rewrite", answer });
});

it.each(["answer", "rewrite"] as const)(
  "%s 有草稿时取消查看参考句可继续编辑，未修改则直接结束",
  async (stage) => {
    const { input, onAction } = renderTranslation(stage);
    const reveal = screen.getByRole("button", {
      name: stage === "answer" ? "跳过并看参考句" : "结束改写并看参考句"
    });
    fireEvent.change(input, { target: { value: "Center the picture" } });
    fireEvent.click(reveal);
    fireEvent.click(await screen.findByRole("button", { name: "继续编辑" }));
    expect(onAction).not.toHaveBeenCalled();
    expect(input).toHaveValue("Center the picture");
    expect(input).toHaveFocus();
    fireEvent.change(input, {
      target: { value: stage === "rewrite" ? original : "" }
    });
    fireEvent.click(reveal);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onAction).toHaveBeenCalledWith({ action: "reveal" });
  }
);

it("keeps the focused rewrite field and submit button above the soft keyboard after viewport changes", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 820,
    offsetTop: 0,
    pageTop: 0,
    scale: 1
  });
  const scroll = vi.fn();
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("innerHeight", 820);
  vi.stubGlobal("scrollBy", scroll);
  const { input } = renderTranslation("rewrite");
  const submit = screen.getByRole("button", { name: "提交改写" });
  const field = vi
    .spyOn(input, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(20, 480, 300, 98));
  const actions = vi
    .spyOn(submit.parentElement!, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(20, 594, 300, 56));

  act(() => input.focus());
  act(() => {
    Object.assign(viewport, { height: 500, offsetTop: 80, pageTop: 80 });
    viewport.dispatchEvent(new Event("resize"));
  });
  await waitFor(() =>
    expect(scroll).toHaveBeenLastCalledWith({ top: 78, behavior: "instant" })
  );

  // On iPad Safari, offsetTop can include the document scroll already
  // reflected in the field and action row's client rectangles.
  field.mockReturnValue(new DOMRect(20, 357, 300, 98));
  actions.mockReturnValue(new DOMRect(20, 472, 300, 56));
  act(() => {
    vi.stubGlobal("scrollY", 215);
    Object.assign(viewport, { height: 402, offsetTop: 215, pageTop: 215 });
    window.dispatchEvent(new Event("resize"));
  });
  await waitFor(() =>
    expect(scroll).toHaveBeenLastCalledWith({ top: 134, behavior: "instant" })
  );
  // Scrolling back to read the prompt must not snap back to Submit.
  scroll.mockClear();
  viewport.dispatchEvent(new Event("scroll"));
  await new Promise(requestAnimationFrame);
  expect(scroll).not.toHaveBeenCalled();
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await waitFor(() =>
    expect(scroll).toHaveBeenCalledWith({ top: 134, behavior: "instant" })
  );
  // Safari has already panned to the caret, but pageTop is one frame behind.
  scroll.mockClear();
  field.mockReturnValue(new DOMRect(20, 176, 300, 98));
  actions.mockReturnValue(new DOMRect(20, 291, 300, 56));
  vi.stubGlobal("scrollY", 396);
  viewport.pageTop = 113;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise(requestAnimationFrame);
  expect(scroll).not.toHaveBeenCalled();
  expect(input).toHaveFocus();
  expect(input).toHaveValue("Put the picture in the middle of the wall.");
});

it("即使旧数据含多条也只显示一条提示，作答前不展示原句", () => {
  renderTranslation("answer");
  expect(
    screen.getAllByRole("listitem").map((item) => item.textContent)
  ).toEqual(["中阶 语句通顺把画放在墙面正中央。"]);
  expect(screen.queryByText(original)).toBeNull();
});

it("键盘将中文题干推到屏幕外时，保留输入焦点并把题干和操作区一起带回", async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 360,
    offsetTop: 120,
    pageTop: 120,
    scale: 1
  });
  const scroll = vi.fn();
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("innerHeight", 840);
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("scrollBy", scroll);
  const { input } = renderTranslation("answer");
  const prompt = screen.getByRole("list");
  const actions = screen.getByRole("button", {
    name: "提交答案"
  }).parentElement!;
  vi.spyOn(prompt, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 55, 355, 64)
  );
  vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 150, 355, 85)
  );
  vi.spyOn(actions, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 250, 355, 48)
  );
  act(() => input.focus());
  await waitFor(() =>
    expect(scroll).toHaveBeenCalledWith({ top: -73, behavior: "instant" })
  );
  expect(input).toHaveFocus();
  scroll.mockClear();
  viewport.scale = 1.5;
  fireEvent.input(input, { target: { value: "Centre" } });
  await new Promise(requestAnimationFrame);
  expect(scroll).not.toHaveBeenCalled();
  expect(input).toHaveValue("Centre");
});

it("输入法组字期间不交卷，结束后保留输入内容并正常提交", () => {
  const { input, onAction } = renderTranslation("answer");
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: "Cent" } });
  fireEvent.submit(input.form!);
  expect(onAction).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input);
  fireEvent.change(input, { target: { value: "Centre the picture." } });
  fireEvent.click(screen.getByRole("button", { name: "提交答案" }));
  expect(onAction).toHaveBeenCalledExactlyOnceWith({
    action: "submit",
    answer: "Centre the picture."
  });
});

it.each([280, 125, 72])(
  "Safari 在键盘 resize 后再次平移 %i 像素，无需输入首字就恢复题干",
  async (offset) => {
    const viewport = Object.assign(new EventTarget(), {
      height: 380,
      offsetTop: 0,
      pageTop: 0,
      scale: 1
    });
    const scroll = vi.fn();
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("scrollBy", scroll);
    vi.stubGlobal("innerHeight", 940);
    const { input } = renderTranslation("answer");
    const actions = screen.getByRole("button", {
      name: "提交答案"
    }).parentElement!;
    vi.spyOn(screen.getByRole("list"), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 75, 300, 62)
    );
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(
      new DOMRect(330, 70, 360, 90)
    );
    vi.spyOn(actions, "getBoundingClientRect").mockReturnValue(
      new DOMRect(330, 178, 360, 44)
    );
    act(() => input.focus());
    viewport.dispatchEvent(new Event("resize"));
    await new Promise(requestAnimationFrame);
    expect(scroll).not.toHaveBeenCalled();
    // iPadOS pans again using the caret's pre-layout position, without resizing.
    Object.assign(viewport, { offsetTop: offset, pageTop: offset });
    viewport.dispatchEvent(new Event("scroll"));
    await new Promise(requestAnimationFrame);
    expect(scroll).toHaveBeenCalledWith({
      top: 62 - offset,
      behavior: "instant"
    });
    scroll.mockClear();
    fireEvent.touchMove(input);
    viewport.dispatchEvent(new Event("scroll"));
    await new Promise(requestAnimationFrame);
    expect(scroll).not.toHaveBeenCalled();
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
  }
);

it("恢复结算后同时显示首答达意、改写用词、参考句和其余授权译文", () => {
  renderWithProviders(
    <TranslationQuestion
      question={{
        stage: "complete",
        first_answer: original,
        first_assessment: { meaning: "correct", target_usage: "needs_work" },
        rewrite_answer: "Center this picture on the wall.",
        rewrite_assessment: { meaning: "correct", target_usage: "correct" },
        clues: [
          { text: "把画放在墙面正中央。", style: "balanced_fluency" },
          { text: "画居墙中。", style: "adapted_creation" },
          { text: "居中画于墙上。", style: "word_for_word" }
        ],
        reference: "Center the picture on the wall.",
        can_retry: false
      }}
      busy={false}
      retrySubmission={false}
      error=""
      continueLabel="下一题"
      continueRef={null}
      onAction={vi.fn()}
      onContinue={vi.fn()}
    />
  );
  expect(screen.getByText("译意正确")).toBeVisible();
  expect(screen.getByText("改写后用词正确")).toBeVisible();
  expect(screen.getByText("Center the picture on the wall.")).toBeVisible();
  expect(screen.getByText("画居墙中。")).toBeVisible();
  expect(screen.getByText("居中画于墙上。")).toBeVisible();
  expect(screen.queryByRole("textbox")).toBeNull();
});

it("首答达意后直接结束改写，仍说明未展示目标用法", () => {
  renderWithProviders(
    <TranslationQuestion
      skillPractice
      question={{
        stage: "complete",
        can_retry: false,
        first_answer: original,
        first_assessment: { meaning: "correct", target_usage: "needs_work" },
        clues: [{ text: "把画放在墙面正中央。", style: "balanced_fluency" }],
        reference: "Center the picture on the wall.",
        target_word: "center"
      }}
      busy={false}
      retrySubmission={false}
      error=""
      continueLabel="下一题"
      continueRef={null}
      onAction={vi.fn()}
      onContinue={vi.fn()}
    />
  );
  expect(screen.getByText("译意正确")).toBeVisible();
  expect(screen.getByText(/未展示.*目标用法/)).toBeVisible();
  expect(screen.queryByText("改写后用词正确")).toBeNull();
});
