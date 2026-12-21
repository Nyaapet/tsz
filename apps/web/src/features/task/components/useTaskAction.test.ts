import { QueryWrapper } from "@/test/render";
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useTaskAction } from "./useTaskAction";

const start = vi.hoisted(() => vi.fn());
vi.mock("@/lib/request", () => ({ api: { learningPlans: { start } } }));
vi.mock("@/stores/user", () => ({
  useUserStore: { getState: () => ({ user: { id: "student" } }) }
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("开练结果未知时按任务恢复原请求，成功后丢弃旧键", async () => {
  const task = { id: "task-a", revision: 2, legacy: false, run_id: null };
  const first = renderHook(() => useTaskAction("student"), {
    wrapper: QueryWrapper
  });
  start
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ id: "run" });
  await expect(first.result.current.launch(task)).rejects.toThrow("offline");
  const original = start.mock.calls[0]![1];
  await first.result.current.launch({ ...task, id: "task-b", revision: 3 });
  expect(start.mock.calls[1]![1].expected_revision).toBe(3);
  expect(start.mock.calls[1]![1].idempotency_key).not.toBe(
    original.idempotency_key
  );
  first.unmount();
  const second = renderHook(() => useTaskAction("student"), {
    wrapper: QueryWrapper
  });
  await second.result.current.launch(task);
  expect(start.mock.calls[2]![1]).toEqual(original);
  second.unmount();
  const third = renderHook(() => useTaskAction("student"), {
    wrapper: QueryWrapper
  });
  await third.result.current.launch(task);
  expect(start.mock.calls[3]![1].idempotency_key).not.toBe(
    original.idempotency_key
  );
  await third.result.current.launch({ ...task, revision: 4, run_id: "run" });
  expect(start.mock.calls[4]![1].after_run_id).toBe("run");
});

it.each([401, 403, 429])(
  "响应丢失后重试收到 %i，纯 HTTP 重新打开仍恢复同一创建键",
  async (status) => {
    const { sendLearningIntent } = await import("./learningIntent");
    const { HttpError } = await import("@tsz/api-client");
    vi.stubGlobal("crypto", {
      getRandomValues: crypto.getRandomValues.bind(crypto)
    });
    try {
      const send = vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockRejectedValueOnce(new HttpError(status, "未确认"))
        .mockResolvedValue("ok");
      const submit = (id: string) =>
        sendLearningIntent(
          "student",
          "create",
          {
            idempotency_key: id,
            preview_fingerprint: "print" + status,
            name: "相同表单"
          },
          () => true,
          send
        );
      await expect(submit("first")).rejects.toThrow("offline");
      await expect(submit("second")).rejects.toThrow();
      await submit("third");
      expect(send.mock.calls.map(([b]) => b.idempotency_key)).toEqual([
        "first",
        "first",
        "first"
      ]);
      await submit("fourth");
      expect(send.mock.calls[3]![0].idempotency_key).toBe("fourth");
    } finally {
      vi.unstubAllGlobals();
    }
  }
);

it("只在明确开练繁忙时按建议时间错峰，同键重试最多三次", async () => {
  const { HttpError } = await import("@tsz/api-client");
  const busy = Object.assign(
    new HttpError(429, "busy", [], "learning_start_busy"),
    { retryAfterSeconds: 1 }
  );
  const task = {
    id: "plan-overload",
    revision: 1,
    legacy: false,
    run_id: null
  };
  const hook = renderHook(() => useTaskAction("student"), {
    wrapper: QueryWrapper
  });
  start.mockReset().mockRejectedValue(busy);
  vi.useFakeTimers();
  const jitter = vi.spyOn(Math, "random").mockReturnValue(0.5);
  try {
    const result = hook.result.current
      .launch(task)
      .catch((error: unknown) => error);
    for (const [i, ms] of [1500, 2000, 3000].entries()) {
      await act(() => vi.advanceTimersByTimeAsync(ms - 1));
      expect(start).toHaveBeenCalledTimes(i + 1);
      await act(() => vi.advanceTimersByTimeAsync(1));
    }
    expect(await result).toBe(busy);
    expect(start).toHaveBeenCalledTimes(4);
    expect(
      new Set(start.mock.calls.map(([, body]) => body.idempotency_key)).size
    ).toBe(1);
    for (const error of [
      new HttpError(429, "rate limit"),
      new HttpError(429, "busy", [], "learning_start_busy"),
      Object.assign(new HttpError(429, "busy", [], "learning_start_busy"), {
        retryAfterSeconds: 15
      })
    ]) {
      start.mockReset().mockRejectedValue(error);
      await expect(hook.result.current.launch(task)).rejects.toBe(error);
      expect(start).toHaveBeenCalledTimes(1);
    }
  } finally {
    jitter.mockRestore();
    vi.useRealTimers();
    hook.unmount();
  }
});

it("离开页面即停止等待，重复点击不会另起请求，重新打开恢复同键", async () => {
  const { HttpError } = await import("@tsz/api-client");
  const task = { id: "aborted", revision: 1, legacy: false, run_id: null };
  const hook = renderHook(() => useTaskAction("student"), {
    wrapper: QueryWrapper
  });
  start
    .mockReset()
    .mockRejectedValueOnce(
      Object.assign(new HttpError(429, "busy", [], "learning_start_busy"), {
        retryAfterSeconds: 1
      })
    )
    .mockResolvedValue({ id: "run" });
  vi.useFakeTimers();
  try {
    const pending = hook.result.current.launch(task);
    await act(() => vi.advanceTimersByTimeAsync(0));
    await hook.result.current.launch(task);
    hook.unmount();
    await vi.advanceTimersByTimeAsync(10000);
    await pending;
    expect(start).toHaveBeenCalledTimes(1);
    const next = renderHook(() => useTaskAction("student"), {
      wrapper: QueryWrapper
    });
    await next.result.current.launch(task);
    expect(start.mock.calls[1]![1]).toEqual(start.mock.calls[0]![1]);
    next.unmount();
  } finally {
    vi.useRealTimers();
  }
});

it.each([
  ["/student/tasks/plan", false],
  ["/student/practice", false],
  ["/student/practice/01a24a5e-f11d-7256-aa2f-85f821109b4e", true]
] as const)(
  "启用录音文档边界后从 %s 开练只在可复用文档时请求首题",
  async (path, include) => {
    const { site } = await import("@/lib/site");
    const previous = site.url;
    const original = window.location.href;
    try {
      Object.assign(site, { url: "https://test.tianshengzhi.com" });
      history.replaceState(null, "", path);
      const hook = renderHook(() => useTaskAction("student"), {
        wrapper: QueryWrapper
      });
      start.mockReset().mockResolvedValue({ id: "run" });
      await hook.result.current.launch({
        id: "task",
        revision: 1,
        legacy: false,
        run_id: null
      });
      expect(start.mock.calls[0]![2].includeInitialQuestions).toBe(include);
      hook.unmount();
    } finally {
      Object.assign(site, { url: previous });
      history.replaceState(null, "", original);
    }
  }
);
