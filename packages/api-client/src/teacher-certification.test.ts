import type { UserNotification } from "@tsz/types";
import snapshot from "./openapi.snapshot.json";
import { afterEach, expect, it, vi } from "vitest";
import { createHttpClient } from "./http";
import { createEndpoints } from "./endpoints";
import { createAdminEndpoints } from "./admin";

afterEach(() => vi.unstubAllGlobals());

it("submits the complete certification payload to the implemented endpoint", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
  vi.stubGlobal("fetch", fetch);
  const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
  expect(api).toHaveProperty("teacherCertification");
  const payload = {
    real_name: "姓名",
    contact: "a@example.test",
    statement: "说明",
    id_front: "front",
    id_back: "back",
    education_files: ["degree"],
    language_files: ["language"]
  };
  await api.teacherCertification.submit(payload);
  expect(fetch.mock.calls[0]![0]).toBe(
    "/api/v1/me/teacher-certification/applications"
  );
  expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual(payload);
});

it("keeps admin review endpoints separate from applicant endpoints", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("{}"));
  vi.stubGlobal("fetch", fetch);
  const api = createAdminEndpoints(
    createHttpClient({ baseUrl: "/api/v1/admin" })
  );
  expect(api).toHaveProperty("teacherCertification");
  await api.teacherCertification.review(
    "application-1",
    "reject",
    "资料不清晰"
  );
  expect(fetch.mock.calls[0]![0]).toBe(
    "/api/v1/admin/teacher-applications/application-1/review"
  );
  expect(JSON.parse(fetch.mock.calls[0]![1].body)).toEqual({
    decision: "reject",
    reason: "资料不清晰"
  });
});

it("keeps wordlist notification metadata optional in the backend contract", () => {
  const schema = snapshot.schemas.UserNotification;
  for (const field of [
    "wordlist_id",
    "wordlist_name",
    "actor_name",
    "amount"
  ]) {
    expect(schema.properties).toHaveProperty(field);
    expect(schema.required).not.toContain(field);
  }
  expect(schema.properties.amount.pattern).toBe("^[1-9][0-9]{0,18}$");
  expect(schema.properties.wordlist_id.format).toBe("uuid");
});

it.each(["wordlist_liked", "wordlist_tipped"] as const)(
  "reads and marks %s notifications without converting wire data",
  async (kind) => {
    const item: UserNotification = {
      id: "n1",
      application_id: null,
      kind,
      reason: null,
      wordlist_id: "list-1",
      wordlist_name: "四级词汇",
      actor_name: "小明",
      ...(kind === "wordlist_tipped" ? { amount: "9007199254740993" } : {}),
      created_at: "2026-10-15T00:00:00Z",
      read_at: null
    };
    const page = { items: [item], total: 1, unread_count: 1 };
    const read = { ...item, read_at: "2026-10-15T01:00:00Z" };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(page)))
      .mockResolvedValueOnce(new Response(JSON.stringify(read)));
    vi.stubGlobal("fetch", fetch);
    const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
    expect(await api.teacherCertification.notifications(2, 10)).toEqual(page);
    expect(fetch.mock.calls[0]![0]).toBe(
      "/api/v1/me/notifications?page=2&page_size=10"
    );
    expect(await api.teacherCertification.readNotification("n1")).toEqual(read);
    expect(fetch.mock.calls[1]![0]).toBe("/api/v1/me/notifications/n1/read");
    expect(fetch.mock.calls[1]![1].method).toBe("PATCH");
  }
);

it("accepts optional localized output and rejects a malformed nested contract", async () => {
  const item: UserNotification = {
    id: "n1",
    application_id: null,
    kind: "teacher_rejected",
    reason: "保留原文",
    created_at: "2026-11-09T00:00:00Z",
    read_at: null,
    localized: { locale: "zh-Hant", title: "教師申請已駁回", body: "" }
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ items: [item], total: 1, unread_count: 1 }))
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...item,
          localized: { ...item.localized, locale: "unknown" }
        })
      )
    );
  vi.stubGlobal("fetch", fetcher);
  const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
  expect((await api.teacherCertification.notifications()).items[0]).toEqual(
    item
  );
  await expect(api.teacherCertification.readNotification("n1")).rejects.toThrow(
    "通知本地化响应不符合接口契约"
  );
  expect(snapshot.schemas).toHaveProperty("LocalizedNotification");
  expect(snapshot.schemas.UserNotification.required).not.toContain("localized");
});

it("requests unread pages and sends the original server cutoff unchanged", async () => {
  const read_before = "2026-12-18T01:02:03.123456Z";
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ items: [], total: 0, unread_count: 0, read_before })
    )
    .mockResolvedValueOnce(Response.json({ updated: 2 }));
  vi.stubGlobal("fetch", fetch);
  const api = createEndpoints(
    createHttpClient({ baseUrl: "/api/v1" })
  ).teacherCertification;
  const list = await api.notifications(2, 20, true);
  expect(fetch.mock.calls[0]![0]).toBe(
    "/api/v1/me/notifications?page=2&page_size=20&status=unread"
  );
  await api.readAllNotifications(list.read_before!);
  expect(fetch.mock.calls[1]![0]).toBe("/api/v1/me/notifications/read-all");
  expect(fetch.mock.calls[1]![1]).toMatchObject({
    method: "PATCH",
    body: JSON.stringify({ read_before })
  });
});

it("reads only complete notification signals over the authenticated stream", async () => {
  const chunks = [
    ": ping\n\ndata: rea",
    "dy\r",
    "\n\r\ndata: changed\n\ndata: unexpected\n\ndata: chan",
    "ged"
  ];
  const fetch = vi.fn().mockResolvedValue(
    new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of chunks)
            controller.enqueue(new TextEncoder().encode(chunk));
          controller.close();
        }
      }),
      { headers: { "Content-Type": "text/event-stream; charset=utf-8" } }
    )
  );
  vi.stubGlobal("fetch", fetch);
  const api = createEndpoints(
    createHttpClient({ baseUrl: "/api/v1", getToken: () => "local-test" })
  );
  const signals = vi.fn();
  await api.teacherCertification.watchNotifications(
    signals,
    new AbortController().signal
  );
  expect(fetch.mock.calls[0]![0]).toBe("/api/v1/me/notifications/events");
  expect(fetch.mock.calls[0]![1].headers.get("Authorization")).toBe(
    "Bearer local-test"
  );
  expect(signals.mock.calls).toEqual([["ready"], ["changed"]]);
});

it("ends a connected stream after missing heartbeats without timing out healthy 30s streams", async () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("data: ready\n\n"));
    },
    cancel
  });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(stream, {
        headers: { "Content-Type": "text/event-stream" }
      })
    )
  );
  const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
  const receive = vi.fn();
  try {
    const read = api.teacherCertification.watchNotifications(
      receive,
      new AbortController().signal
    );
    await vi.advanceTimersByTimeAsync(31000);
    expect(receive.mock.calls).toEqual([["ready"]]);
    expect(cancel).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10000);
    await read;
    expect(cancel).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
