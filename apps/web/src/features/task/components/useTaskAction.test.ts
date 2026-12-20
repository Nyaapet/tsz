import { renderHook } from "@testing-library/react";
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
  const first = renderHook(() => useTaskAction("student"));
  start
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ id: "run" });
  await expect(first.result.current(task)).rejects.toThrow("offline");
  const original = start.mock.calls[0]![1];
  await first.result.current({ ...task, id: "task-b", revision: 3 });
  expect(start.mock.calls[1]![1].expected_revision).toBe(3);
  expect(start.mock.calls[1]![1].idempotency_key).not.toBe(
    original.idempotency_key
  );
  first.unmount();
  const second = renderHook(() => useTaskAction("student"));
  await second.result.current(task);
  expect(start.mock.calls[2]![1]).toEqual(original);
  second.unmount();
  const third = renderHook(() => useTaskAction("student"));
  await third.result.current(task);
  expect(start.mock.calls[3]![1].idempotency_key).not.toBe(
    original.idempotency_key
  );
  await third.result.current({ ...task, revision: 4, run_id: "run" });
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
