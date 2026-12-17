import { browserQueryDefaults } from "@tsz/shared";
import { HttpError } from "@tsz/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { InterfaceI18nProvider } from "@tsz/shared/i18n/react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor
} from "@testing-library/react";
import type { FollowAlongRun } from "@tsz/types";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { site } from "@/lib/site";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { recordFollowAlong } from "../follow-along-recording";
import { WordFollowAlong } from "./WordFollowAlong";
import { WordFollowAlongStart } from "./WordFollowAlongStart";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

vi.mock("@/lib/request", () => ({
  api: {
    followAlong: {
      availability: vi.fn(),
      start: vi.fn(),
      run: vi.fn(),
      audio: vi.fn(),
      assess: vi.fn(),
      cancel: vi.fn(),
      advance: vi.fn(),
      finish: vi.fn()
    }
  }
}));

vi.mock("../follow-along-recording", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../follow-along-recording")>()),
  recordFollowAlong: vi.fn()
}));

const firstQuestion = {
  id: "question-1",
  position: 1,
  word: "centre",
  part_of_speech: "noun",
  ipa: "/ˈsentə/",
  locale: "en-GB" as const,
  meanings: [{ text: "中心", cefr: "A2" }],
  content_available: true
};
const firstRun: FollowAlongRun = {
  id: "run",
  wordlist_id: "list",
  state: "active",
  total_count: 2,
  handled_count: 0,
  confirmed_count: 0,
  uncertain_count: 0,
  skipped_count: 0,
  unpracticed_count: 0,
  current_question: firstQuestion
};
const secondQuestion = {
  ...firstQuestion,
  id: "question-2",
  position: 2,
  word: "hour"
};
const wav = new Blob(["test audio"], { type: "audio/wav" });

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  vi.resetAllMocks();
  useUserStore.setState({
    user: {
      id: "student",
      display_name: "student",
      avatar_url: "",
      roles: ["student"],
      active_role: "student"
    }
  });
  vi.mocked(api.followAlong.run).mockResolvedValue(firstRun);
  vi.mocked(api.followAlong.cancel).mockResolvedValue(undefined);
  vi.mocked(recordFollowAlong).mockImplementation(async (signal, onStart) => {
    const recording = deferred<Blob>();
    signal.addEventListener("abort", () => recording.reject(signal.reason), {
      once: true
    });
    onStart(() => recording.resolve(wav));
    return recording.promise;
  });
});

function open(
  child = <WordFollowAlong id="run" owned={false} />,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  return render(
    <QueryClientProvider client={client}>
      <InterfaceI18nProvider locale="zh-Hans">{child}</InterfaceI18nProvider>
    </QueryClientProvider>
  );
}

async function record(name = "开始录音") {
  fireEvent.click(await screen.findByRole("button", { name }));
  const stop = await screen.findByRole("button", { name: "停止录音" });
  expect(screen.getByRole("button", { name: "播放英音示范" })).toBeDisabled();
  fireEvent.click(stop);
}

function stubPlayback() {
  class Player {
    pause = vi.fn();
    play = vi.fn().mockResolvedValue(undefined);
    ended = false;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;

    constructor() {
      players.push(this);
    }
  }
  const players: Player[] = [];
  vi.stubGlobal("Audio", Player);
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:recording";
      static revokeObjectURL = vi.fn();
    }
  );
  vi.mocked(api.followAlong.assess).mockImplementation(
    async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "confirmed"
    })
  );
  return players;
}

it("点击音标和录音文字即可操作，最后一题明确保存并完成", async () => {
  vi.mocked(api.followAlong.run).mockResolvedValue({
    ...firstRun,
    total_count: 1
  });
  vi.mocked(api.followAlong.audio).mockResolvedValue({
    url: "demo",
    expires_at: ""
  });
  const players = stubPlayback();
  open();
  fireEvent.click(await screen.findByText(firstQuestion.ipa));
  await screen.findByText("正在播放示范");
  fireEvent.click(screen.getByText("开始录音"));
  fireEvent.click(await screen.findByText("停止录音"));
  const finish = await screen.findByRole("button", { name: "完成练习" });
  expect(players[0]!.pause).toHaveBeenCalled();
  expect(finish).toHaveAccessibleDescription(/完成练习/);
  expect(api.followAlong.advance).not.toHaveBeenCalled();
  fireEvent.click(finish);
  expect(api.followAlong.advance).toHaveBeenCalledWith(
    "run",
    expect.objectContaining({
      attempt_id: vi.mocked(api.followAlong.assess).mock.calls[0]![2]
    }),
    expect.anything()
  );
});

it("键盘停止录音后焦点移到下一题，回放失败时可以重试", async () => {
  const players = stubPlayback();
  open();
  fireEvent.click(await screen.findByRole("button", { name: "开始录音" }));
  const stop = await screen.findByRole("button", { name: "停止录音" });
  stop.focus();
  fireEvent.click(stop);
  expect(await screen.findByRole("button", { name: "下一题" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "听我的录音" }));
  act(() => players[0]!.onerror!());
  expect(screen.getByRole("alert")).toHaveTextContent(/无法回放/);
  fireEvent.click(screen.getByRole("button", { name: "听我的录音" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(players).toHaveLength(2);
});

it("聚焦重新录音后可以用同一个键停止重录", async () => {
  stubPlayback();
  open();
  await record();
  const again = await screen.findByRole("button", { name: "重新录音" });
  again.focus();
  fireEvent.click(again, { detail: 0 });
  const stop = await screen.findByRole("button", { name: "停止录音" });
  expect(stop).toHaveFocus();
  fireEvent.click(stop, { detail: 0 });
  expect(await screen.findByRole("button", { name: "下一题" })).toHaveFocus();
});

it("自动播放只在开启和进入新题时触发，录音后不重播也不开麦", async () => {
  const players = stubPlayback();
  vi.mocked(api.followAlong.audio).mockResolvedValue({
    url: "demo",
    expires_at: ""
  });
  vi.mocked(api.followAlong.advance).mockResolvedValue({
    ...firstRun,
    handled_count: 1,
    current_question: secondQuestion
  });
  open();
  const auto = await screen.findByRole("switch", { name: "自动播放示范" });
  expect(auto).not.toBeChecked();
  expect(api.followAlong.audio).not.toHaveBeenCalled();
  fireEvent.click(auto);
  await screen.findByText("正在播放示范");
  expect(recordFollowAlong).not.toHaveBeenCalled();
  await record();
  fireEvent.click(await screen.findByRole("button", { name: "下一题" }));
  await screen.findByRole("heading", { name: /hour/ });
  await screen.findByText("正在播放示范");
  expect(players).toHaveLength(2);
  expect(recordFollowAlong).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("switch", { name: "自动播放示范" }));
  expect(players[1]!.pause).toHaveBeenCalled();
});

it("快速连点跳过不会误跳新题，键盘操作仍可推进", async () => {
  vi.mocked(api.followAlong.advance).mockResolvedValue({
    ...firstRun,
    handled_count: 1,
    current_question: secondQuestion
  });
  open();
  const tap = { detail: 1, clientX: 310, clientY: 688 };
  fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }), tap);
  await screen.findByRole("heading", { name: /hour/ });
  const skip = screen.getByRole("button", { name: "跳过本题" });
  fireEvent.click(skip, tap);
  expect(api.followAlong.advance).toHaveBeenCalledTimes(1);
  fireEvent.click(skip, { detail: 0 });
  expect(api.followAlong.advance).toHaveBeenCalledTimes(2);
});

it("refreshes the preview when a student reopens the same wordlist", async () => {
  const client = new QueryClient({ defaultOptions: browserQueryDefaults });
  const page = <WordFollowAlongStart wordlistId="list" owned />;
  vi.mocked(api.followAlong.availability)
    .mockResolvedValueOnce({ available: true, eligible_count: 8 })
    .mockResolvedValueOnce({ available: true, eligible_count: 3 });

  const first = open(page, client);
  await screen.findByText(/8/);
  first.unmount();
  open(page, client);
  expect(await screen.findByText(/3/)).toBeInTheDocument();
});

it("shows the selected accent and no start or retry action for an empty list", async () => {
  vi.mocked(api.followAlong.availability).mockResolvedValue({
    available: true,
    eligible_count: 0,
    readiness: { state: "empty", locale: "en-US" }
  });
  open(<WordFollowAlongStart wordlistId="list" owned />);

  expect(
    await screen.findByText("这张词表暂时没有可跟读的美式示范音。")
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "学习偏好" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "开始跟读" })).toBeNull();
  expect(screen.queryByRole("button", { name: "重试" })).toBeNull();
  expect(api.followAlong.start).not.toHaveBeenCalled();
});

it("录音权限分区下独立跟读直接打开新文档并保留来源", async () => {
  const previous = site.url;
  Object.assign(site, { url: "https://test.tianshengzhi.com" });
  onTestFinished(() => {
    Object.assign(site, { url: previous });
  });
  const assign = vi.fn();
  vi.stubGlobal("location", { ...location, assign });
  const id = "01a24a5e-f11d-7256-aa2f-85f821109b4e";
  vi.mocked(api.followAlong.availability).mockResolvedValue({
    available: true,
    eligible_count: 2
  });
  vi.mocked(api.followAlong.start).mockResolvedValue({ ...firstRun, id });
  open(<WordFollowAlongStart wordlistId="list" owned={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "开始跟读" }));
  await waitFor(() =>
    expect(assign).toHaveBeenCalledWith(
      `/student/follow-along/${id}?source=public`
    )
  );
  expect(push).not.toHaveBeenCalled();
  vi.mocked(api.followAlong.availability).mockResolvedValue({
    available: true,
    eligible_count: 2,
    readiness: { state: "resume", locale: "en-GB" }
  });
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect(await screen.findByRole("button", { name: "继续跟读" })).toBeEnabled();
  expect(api.followAlong.start).toHaveBeenCalledOnce();
});

it("offers to continue a round with its saved accent when new sessions are unavailable", async () => {
  vi.mocked(api.followAlong.availability).mockResolvedValue({
    available: false,
    eligible_count: 0,
    readiness: { state: "resume", locale: "en-GB" }
  });
  vi.mocked(api.followAlong.start).mockResolvedValue(firstRun);
  open(<WordFollowAlongStart wordlistId="list" owned />);
  fireEvent.click(await screen.findByRole("button", { name: "继续跟读" }));
  expect(screen.getByText("本轮口音：英式")).toBeVisible();
  expect(screen.queryByText("本轮有 0 个词条可跟读。")).not.toBeInTheDocument();
  await waitFor(() =>
    expect(push).toHaveBeenCalledWith("/student/follow-along/run?source=owned")
  );
});

it("refreshes readiness after a definite shortage instead of retrying the obsolete start", async () => {
  vi.mocked(api.followAlong.availability)
    .mockResolvedValueOnce({
      available: true,
      eligible_count: 1,
      readiness: { state: "start", locale: "en-US" }
    })
    .mockResolvedValue({
      available: true,
      eligible_count: 0,
      readiness: { state: "empty", locale: "en-US" }
    });
  vi.mocked(api.followAlong.start).mockRejectedValue(
    new HttpError(409, "empty", [], "learning_insufficient_questions")
  );
  const client = new QueryClient({ defaultOptions: browserQueryDefaults });
  open(<WordFollowAlongStart wordlistId="list" owned />, client);
  fireEvent.click(await screen.findByRole("button", { name: "开始跟读" }));
  expect(
    await screen.findByText("这张词表暂时没有可跟读的美式示范音。")
  ).toBeVisible();
  await waitFor(() =>
    expect(api.followAlong.availability).toHaveBeenCalledTimes(2)
  );
  expect(screen.queryByRole("button", { name: "重试" })).toBeNull();
  expect(api.followAlong.start).toHaveBeenCalledOnce();

  vi.mocked(api.followAlong.availability).mockResolvedValue({
    available: true,
    eligible_count: 1,
    readiness: { state: "start", locale: "en-GB" }
  });
  await act(() =>
    client.invalidateQueries({
      queryKey: ["follow-along", "student", "availability"]
    })
  );
  expect(await screen.findByRole("button", { name: "开始跟读" })).toBeVisible();
  expect(screen.getByText("本轮口音：英式")).toBeVisible();
});

it("resumes an earlier round even after no new words are eligible", async () => {
  vi.mocked(api.followAlong.availability).mockResolvedValue({
    available: true,
    eligible_count: 0
  });
  vi.mocked(api.followAlong.start).mockResolvedValue(firstRun);
  open(<WordFollowAlongStart wordlistId="list" owned />);

  fireEvent.click(await screen.findByRole("button", { name: "开始跟读" }));

  expect(api.followAlong.start).toHaveBeenCalledWith(
    "list",
    { operation_id: expect.any(String) },
    { signal: expect.any(AbortSignal) }
  );
  await waitFor(() =>
    expect(push).toHaveBeenCalledWith("/student/follow-along/run?source=owned")
  );
});

it("stops the playing demonstration when recording starts", async () => {
  const pause = vi.fn();
  const audio = {
    pause,
    play: vi.fn().mockResolvedValue(undefined),
    ended: false
  };
  vi.stubGlobal(
    "Audio",
    vi.fn(function () {
      return audio;
    })
  );
  vi.mocked(api.followAlong.audio).mockResolvedValue({
    url: "https://audio.local/sample",
    expires_at: "2100-01-01T00:00:00Z"
  });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "播放英音示范" }));
  await screen.findByText("正在播放示范");

  fireEvent.click(screen.getByRole("button", { name: "开始录音" }));
  await screen.findByRole("button", { name: "停止录音" });

  expect(pause).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "播放英音示范" })).toBeDisabled();
});

it("stops the other player when switching between the demonstration and recording", async () => {
  const players = stubPlayback();
  vi.mocked(api.followAlong.audio).mockResolvedValue({
    url: "https://audio.local/sample",
    expires_at: "2100-01-01T00:00:00Z"
  });
  open();
  await record();
  const playMine = await screen.findByRole("button", { name: "听我的录音" });
  const playDemo = screen.getByRole("button", { name: "播放英音示范" });
  fireEvent.click(playDemo);
  await screen.findByText("正在播放示范");

  fireEvent.click(playMine);
  expect(players[0]!.pause).toHaveBeenCalledBefore(players[1]!.play);

  fireEvent.click(playDemo);
  await screen.findByText("正在播放示范");
  expect(players[1]!.pause).toHaveBeenCalledBefore(players[2]!.play);
  expect(screen.getByRole("button", { name: "听我的录音" })).toBeEnabled();
});

it("clears playback when re-recording and ignores callbacks from the old recording", async () => {
  const players = stubPlayback();
  open();
  await record();
  fireEvent.click(await screen.findByRole("button", { name: "听我的录音" }));
  const oldEnded = players[0]!.onended;

  await record("重新录音");
  const replay = await screen.findByRole("button", { name: "听我的录音" });
  fireEvent.click(replay);
  act(() => oldEnded?.());

  expect(screen.getByRole("button", { name: "停止回放" })).toBeEnabled();
});

it("checks the published audio again after the source is withdrawn", async () => {
  const plays = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal(
    "Audio",
    vi.fn(function () {
      return { pause: vi.fn(), play: plays, ended: false };
    })
  );
  vi.mocked(api.followAlong.audio)
    .mockResolvedValueOnce({
      url: "https://audio.local/sample",
      expires_at: "2100-01-01T00:00:00Z"
    })
    .mockRejectedValueOnce(
      new HttpError(
        409,
        "The source was withdrawn",
        [],
        "learning_run_unavailable"
      )
    );
  vi.mocked(api.followAlong.run)
    .mockResolvedValueOnce(firstRun)
    .mockResolvedValueOnce({
      ...firstRun,
      current_question: { ...firstQuestion, word: "", content_available: false }
    });
  open();

  const play = await screen.findByRole("button", { name: "播放英音示范" });
  fireEvent.click(play);
  await screen.findByText("正在播放示范");
  fireEvent.click(play);

  expect(await screen.findByRole("button", { name: "下一题" })).toBeEnabled();
  expect(plays).toHaveBeenCalledTimes(1);
});

it("announces each result and records only the latest attempt on Next", async () => {
  vi.mocked(api.followAlong.assess)
    .mockImplementationOnce(async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "confirmed"
    }))
    .mockImplementationOnce(async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "uncertain"
    }));
  vi.mocked(api.followAlong.advance).mockResolvedValue({
    ...firstRun,
    handled_count: 1,
    uncertain_count: 1,
    current_question: secondQuestion
  });
  open();
  await record();

  const confirmed = await screen.findByText("已识别到 centre");
  expect(confirmed.closest('[role="status"]')).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "下一题" })
  ).toHaveAccessibleDescription("点「下一题」记录本题结果。");
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  expect(api.followAlong.advance).not.toHaveBeenCalled();

  await record("重新录音");
  const uncertain = await screen.findByText("这次跟读未确认");
  expect(uncertain.closest('[role="status"]')).toBeInTheDocument();
  expect(screen.queryByText("已识别到 centre")).not.toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  expect(api.followAlong.advance).not.toHaveBeenCalled();

  const next = screen.getByRole("button", { name: "下一题" });
  expect(next).toHaveAccessibleDescription("点「下一题」记录本题结果。");
  fireEvent.click(next);
  fireEvent.click(next);

  const attempt = vi.mocked(api.followAlong.assess).mock.calls[1]![2];
  expect(api.followAlong.advance).toHaveBeenCalledTimes(1);
  expect(api.followAlong.advance).toHaveBeenCalledWith(
    "run",
    {
      operation_id: expect.any(String),
      question_id: "question-1",
      attempt_id: attempt
    },
    { signal: expect.any(AbortSignal) }
  );
  expect(await screen.findByRole("heading", { name: /hour/ })).toHaveFocus();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
});

it("retries with the same audio and attempt after the assessment response is lost", async () => {
  vi.mocked(api.followAlong.assess)
    .mockRejectedValueOnce(new TypeError("Network response lost"))
    .mockImplementationOnce(async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "confirmed"
    }));
  open();
  await record();
  fireEvent.click(await screen.findByRole("button", { name: "重试评测" }));

  await screen.findByRole("button", { name: "下一题" });
  const [initial, retried] = vi.mocked(api.followAlong.assess).mock.calls;
  expect(initial?.slice(0, 4)).toEqual([
    "run",
    "question-1",
    expect.any(String),
    wav
  ]);
  expect(retried?.slice(0, 4)).toEqual(initial?.slice(0, 4));
});

it("keeps the same recording available after reaching the assessment rate limit", async () => {
  vi.mocked(api.followAlong.assess)
    .mockRejectedValueOnce(
      new HttpError(429, "Too many requests", [], "speech_rate_limited")
    )
    .mockImplementationOnce(async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "confirmed"
    }));
  open();
  await record();
  await screen.findByText("刚刚评测次数较多，请稍后重试。");

  fireEvent.click(screen.getByRole("button", { name: "重试评测" }));
  await screen.findByText("已识别到 centre");
  const [initial, retry] = vi.mocked(api.followAlong.assess).mock.calls;
  expect(retry?.slice(0, 4)).toEqual(initial?.slice(0, 4));
});

it("ignores an assessment that completes after cancellation and advancing", async () => {
  const response =
    deferred<Awaited<ReturnType<typeof api.followAlong.assess>>>();
  vi.mocked(api.followAlong.assess).mockReturnValue(response.promise);
  vi.mocked(api.followAlong.advance).mockResolvedValue({
    ...firstRun,
    handled_count: 1,
    skipped_count: 1,
    current_question: secondQuestion
  });
  open();
  await record();
  fireEvent.click(await screen.findByRole("button", { name: "取消评测" }));

  await screen.findByRole("button", { name: "开始录音" });
  const attempt = vi.mocked(api.followAlong.assess).mock.calls[0]!;
  expect(attempt[4]?.signal?.aborted).toBe(true);
  expect(api.followAlong.cancel).toHaveBeenCalledWith(
    "run",
    "question-1",
    attempt[2],
    { signal: expect.any(AbortSignal) }
  );
  fireEvent.click(screen.getByRole("button", { name: "跳过本题" }));
  await screen.findByRole("heading", { name: /hour/ });
  await act(async () =>
    response.resolve({ attempt_id: attempt[2], outcome: "confirmed" })
  );

  expect(screen.getByRole("button", { name: "开始录音" })).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "下一题" })
  ).not.toBeInTheDocument();
});

it("reloads the next question if another tab advances while this tab cancels", async () => {
  const response =
    deferred<Awaited<ReturnType<typeof api.followAlong.assess>>>();
  vi.mocked(api.followAlong.assess).mockReturnValue(response.promise);
  vi.mocked(api.followAlong.run)
    .mockResolvedValueOnce(firstRun)
    .mockResolvedValueOnce({
      ...firstRun,
      handled_count: 1,
      skipped_count: 1,
      current_question: secondQuestion
    });
  vi.mocked(api.followAlong.cancel).mockRejectedValueOnce(
    new HttpError(409, "The question changed", [], "learning_task_conflict")
  );
  open();

  await record();
  fireEvent.click(await screen.findByRole("button", { name: "取消评测" }));

  await screen.findByRole("heading", { name: /hour/ });
  expect(screen.getByRole("button", { name: "开始录音" })).toBeEnabled();
});

it("提交结果丢失时保留评测结果与本机录音，原请求重试后才换题", async () => {
  const players = stubPlayback();
  const saved = deferred<FollowAlongRun>();
  vi.mocked(api.followAlong.advance)
    .mockRejectedValueOnce(new TypeError("Network response lost"))
    .mockReturnValueOnce(saved.promise);
  open();
  await record();
  const next = await screen.findByRole("button", { name: "下一题" });
  fireEvent.click(next);
  const retry = await screen.findByRole("button", { name: "重试加载进度" });
  expect(screen.getByText("已识别到 centre")).toBeVisible();
  expect(screen.getByRole("button", { name: "重新录音" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "听我的录音" }));
  expect(screen.getByRole("button", { name: "停止回放" })).toBeVisible();
  fireEvent.click(retry);
  expect(players[0]!.pause).toHaveBeenCalledOnce();
  saved.resolve({
    ...firstRun,
    handled_count: 1,
    confirmed_count: 1,
    current_question: secondQuestion
  });
  await screen.findByRole("heading", { name: /hour/ });
  const [first, second] = vi.mocked(api.followAlong.advance).mock.calls;
  expect(second?.[1]).toEqual(first?.[1]);
  expect(screen.queryByRole("button", { name: "停止回放" })).toBeNull();
});

it("replays a pending advance with the same operation after a lost response", async () => {
  vi.mocked(api.followAlong.advance)
    .mockRejectedValueOnce(new TypeError("Network response lost"))
    .mockResolvedValueOnce({
      ...firstRun,
      handled_count: 1,
      skipped_count: 1,
      current_question: secondQuestion
    });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }));
  fireEvent.click(await screen.findByRole("button", { name: "重试加载进度" }));

  await screen.findByRole("heading", { name: /hour/ });
  const [initial, retried] = vi.mocked(api.followAlong.advance).mock.calls;
  expect(initial?.[1]).toEqual({
    operation_id: expect.any(String),
    question_id: "question-1",
    attempt_id: null
  });
  expect(retried?.[1]).toEqual(initial?.[1]);
});

it("refreshes the current question when the assessment reports withdrawal", async () => {
  vi.mocked(api.followAlong.assess).mockRejectedValue(
    new HttpError(
      409,
      "The demonstration was withdrawn",
      [],
      "learning_run_unavailable"
    )
  );
  vi.mocked(api.followAlong.run)
    .mockResolvedValueOnce(firstRun)
    .mockResolvedValue({
      ...firstRun,
      current_question: {
        ...firstQuestion,
        content_available: false,
        word: "",
        part_of_speech: null,
        ipa: null,
        meanings: []
      }
    });
  open();
  await record();

  expect(await screen.findByRole("button", { name: "下一题" })).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "重试评测" })
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: /centre/ })
  ).not.toBeInTheDocument();
});

it("loads the next saved question after another client advances the round", async () => {
  vi.mocked(api.followAlong.advance).mockRejectedValue(
    new HttpError(
      409,
      "The current question changed",
      [],
      "learning_task_conflict"
    )
  );
  vi.mocked(api.followAlong.run)
    .mockResolvedValueOnce(firstRun)
    .mockResolvedValue({
      ...firstRun,
      handled_count: 1,
      skipped_count: 1,
      current_question: secondQuestion
    });
  open();
  fireEvent.click(await screen.findByRole("button", { name: "跳过本题" }));

  expect(await screen.findByRole("heading", { name: /hour/ })).toHaveFocus();
  expect(api.followAlong.advance).toHaveBeenCalledOnce();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
});

it("calculates the confirmation rate from assessed questions only", async () => {
  vi.mocked(api.followAlong.run).mockResolvedValue({
    ...firstRun,
    state: "completed",
    total_count: 10,
    handled_count: 7,
    confirmed_count: 2,
    uncertain_count: 1,
    skipped_count: 4,
    unpracticed_count: 3,
    current_question: null
  });
  open();
  await screen.findByRole("heading", { name: "本轮练习结束" });

  expect(screen.getByRole("img")).toHaveAccessibleName("已确认 2，未确认 1");
  expect(screen.getByText(/67%$/)).toBeInTheDocument();
  expect(screen.getByText("已跳过").nextElementSibling).toHaveTextContent(
    /^4$/
  );
  expect(screen.getByText("未练习").nextElementSibling).toHaveTextContent(
    /^3$/
  );
});

it("loads a saved result without attempting to advance a completed run", async () => {
  vi.mocked(api.followAlong.run).mockResolvedValue({
    ...firstRun,
    state: "completed",
    handled_count: 1,
    uncertain_count: 1,
    unpracticed_count: 1,
    current_question: null
  });
  open();

  expect(
    await screen.findByRole("heading", { name: "本轮练习结束" })
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "再练一轮" })).toHaveAttribute(
    "href",
    "/student/follow-along/new?wordlist=list&source=public"
  );
  expect(api.followAlong.advance).not.toHaveBeenCalled();
  expect(recordFollowAlong).not.toHaveBeenCalled();
});

it("omits the redundant recording notice in ready state while keeping assessment feedback", async () => {
  vi.mocked(api.followAlong.assess).mockImplementation(
    async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "confirmed"
    })
  );
  open();
  const start = await screen.findByRole("button", { name: "开始录音" });
  const idleStatuses = screen.getAllByRole("status");
  expect(start).not.toHaveAttribute("aria-describedby");
  expect(
    screen.queryByText("录音将发送给语音评测服务")
  ).not.toBeInTheDocument();

  fireEvent.click(start);
  const stop = await screen.findByRole("button", { name: "停止录音" });
  const liveRegion = screen.getByText("正在录音").closest('[role="status"]');
  expect(idleStatuses).toContain(liveRegion);

  fireEvent.click(stop);
  await waitFor(() => expect(liveRegion).toHaveTextContent("已识别到 centre"));
});

it("keeps skip outside the main question card and promotes next after a result", async () => {
  vi.mocked(api.followAlong.assess).mockImplementation(
    async (_run, _question, attempt_id) => ({
      attempt_id,
      outcome: "confirmed"
    })
  );
  open();
  const skip = await screen.findByRole("button", { name: "跳过本题" });
  expect(skip.closest("footer")).toBeInTheDocument();
  expect(skip.closest("section")).toBeNull();

  await record();
  const next = await screen.findByRole("button", { name: "下一题" });
  expect(next.closest("footer")).toBeInTheDocument();
  expect(next.closest("section")).toBeNull();
  expect(next).toHaveAccessibleDescription("点「下一题」记录本题结果。");
});
