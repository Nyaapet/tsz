import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
const mocks = vi.hoisted(() => ({
  audio: vi.fn(),
  play: vi.fn(),
  pause: vi.fn()
}));
vi.mock("@/lib/request", () => ({ api: { learning: { audio: mocks.audio } } }));
vi.mock("@/lib/auth", () => ({
  authRuntime: { tokens: { getSessionGeneration: () => 1 } }
}));
import { LearningAnswerAudio } from "./LearningAnswerAudio";
const props = {
  runId: "r1",
  questionId: "q1",
  userId: "u1",
  available: true,
  accent: "uk" as const
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.play.mockResolvedValue(undefined);
  vi.stubGlobal(
    "Audio",
    class {
      play = mocks.play;
      pause = mocks.pause;
    }
  );
});
it("does not request unavailable sources and names a missing formal recording", async () => {
  const view = renderWithProviders(
    <LearningAnswerAudio {...props} available={false} />
  );
  expect(screen.getByText("暂无可用的正式音频")).toBeVisible();
  expect(mocks.audio).not.toHaveBeenCalled();
  mocks.audio.mockResolvedValue({
    policy_version: "harmonic_v1",
    occurrence: 1,
    audio: null
  });
  view.rerender(<LearningAnswerAudio {...props} />);
  await waitFor(() => expect(mocks.audio).toHaveBeenCalledTimes(1));
  expect(
    screen.queryByRole("button", { name: "播放答案发音" })
  ).not.toBeInTheDocument();
});
it("uses question-bound signing on playback and isolates a new question", async () => {
  mocks.audio.mockResolvedValue({
    policy_version: "harmonic_v1",
    occurrence: 2,
    audio: {
      asset_id: "a1",
      url: "https://audio.example.test/formal.mp3",
      expires_at: "2099-01-01T00:00:00Z"
    }
  });
  const view = renderWithProviders(<LearningAnswerAudio {...props} />);
  fireEvent.click(await screen.findByRole("button", { name: "播放答案发音" }));
  await waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(1));
  expect(mocks.audio).toHaveBeenCalledTimes(1);
  expect(mocks.audio).toHaveBeenLastCalledWith(
    "r1",
    "q1",
    "uk",
    expect.objectContaining({ signal: expect.any(AbortSignal) })
  );
  mocks.audio.mockResolvedValue({
    policy_version: "harmonic_v1",
    occurrence: 3,
    audio: null
  });
  view.rerender(<LearningAnswerAudio {...props} questionId="q2" />);
  await screen.findByText("暂无可用的正式音频");
  expect(mocks.pause).toHaveBeenCalled();
});

it("播放失败后重新获取签名地址", async () => {
  let fail: (() => void) | undefined;
  vi.stubGlobal(
    "Audio",
    class {
      set onerror(handler: () => void) {
        fail = handler;
      }
      play = mocks.play;
      pause = mocks.pause;
    }
  );
  mocks.audio.mockResolvedValue({
    audio: {
      url: "https://audio.example.test/prompt.mp3",
      expires_at: "2099-01-01T00:00:00Z"
    }
  });
  renderWithProviders(<LearningAnswerAudio {...props} />);
  const button = await screen.findByRole("button", { name: "播放答案发音" });
  fireEvent.click(button);
  await waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(1));
  act(() => fail?.());
  await screen.findByRole("alert");
  fireEvent.click(button);
  await waitFor(() => expect(mocks.audio).toHaveBeenCalledTimes(2));
});

it("历史发音滚出视口时继续播放，筛选后重试不复用失效地址", async () => {
  let changeVisibility: (visible: boolean) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        changeVisibility = (isIntersecting) =>
          callback(
            [{ isIntersecting } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          );
      }
      observe() {}
      disconnect() {}
    }
  );
  let fail: (() => void) | undefined;
  vi.stubGlobal(
    "Audio",
    class {
      set onerror(handler: () => void) {
        fail = handler;
      }
      play = mocks.play;
      pause = mocks.pause;
    }
  );
  mocks.audio.mockResolvedValue({
    audio: {
      url: "https://audio.example.test/answer.mp3",
      expires_at: "2099-01-01T00:00:00Z"
    }
  });
  const row = <LearningAnswerAudio {...props} history />;
  const view = renderWithProviders(row);
  act(() => changeVisibility(true));
  fireEvent.click(await screen.findByRole("button", { name: "播放答案发音" }));
  await waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(1));
  act(() => changeVisibility(false));
  expect(mocks.pause).not.toHaveBeenCalled();
  act(() => fail?.());
  await screen.findByRole("alert");
  view.rerender(<></>);
  view.rerender(row);
  const group = screen.getByRole("group", { name: "发音" });
  expect(group.tabIndex).toBe(0);
  act(() => group.focus());
  fireEvent.click(await screen.findByRole("button", { name: "播放答案发音" }));
  await waitFor(() => expect(mocks.play).toHaveBeenCalledTimes(2));
  expect(mocks.audio).toHaveBeenCalledTimes(2);
  vi.unstubAllGlobals();
});

it("历史记录只加载可见题目，最多并发两条，卸载时取消排队请求", async () => {
  const visible: (() => void)[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        visible.push(() =>
          callback(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          )
        );
      }
      observe() {}
      disconnect() {}
    }
  );
  const complete: (() => void)[] = [];
  mocks.audio.mockImplementation(
    () =>
      new Promise((resolve) => {
        complete.push(() => resolve({ audio: null }));
      })
  );
  const view = renderWithProviders(
    <>
      {[1, 2, 3, 4, 5].map((n) => (
        <LearningAnswerAudio
          key={n}
          {...props}
          questionId={String(n)}
          history
        />
      ))}
    </>
  );
  expect(mocks.audio).not.toHaveBeenCalled();
  expect(visible).toHaveLength(5);
  act(() => visible.slice(0, 4).forEach((show) => show()));
  await waitFor(() => expect(mocks.audio).toHaveBeenCalledTimes(2));
  await act(async () => complete[0]?.());
  await waitFor(() => expect(mocks.audio).toHaveBeenCalledTimes(3));
  view.unmount();
  await act(async () => complete.slice(1).forEach((done) => done()));
  expect(mocks.audio).toHaveBeenCalledTimes(3);
  vi.unstubAllGlobals();
});
