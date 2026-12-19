import type { TaskPreviewMembersInput } from "@tsz/types";
import { expect, it, vi } from "vitest";
import { createEndpoints } from "./endpoints";
import { createHttpClient } from "./http";

it("联想保留学校筛选和取消信号，并校验名称响应", async () => {
  const controller = new AbortController();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: ["三年级一班"] }))
    .mockImplementationOnce(async (_url, request) => {
      controller.abort();
      request.signal.throwIfAborted();
      return Response.json({ items: [] });
    })
    .mockResolvedValueOnce(Response.json({ items: [{ name: "三年级一班" }] }));
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
    await expect(
      api.teacherClasses.suggestNames({
        kind: "class",
        q: "三年",
        school_name: "A & B"
      })
    ).resolves.toEqual({ items: ["三年级一班"] });
    const [url] = fetch.mock.calls[0]!;
    expect(url).toBe(
      "/api/v1/teacher/classes/name-suggestions?kind=class&q=%E4%B8%89%E5%B9%B4&school_name=A+%26+B"
    );
    await expect(
      api.teacherClasses.suggestNames(
        { kind: "school", q: "三年" },
        { signal: controller.signal }
      )
    ).rejects.toMatchObject({ name: "AbortError" });
    await expect(
      api.teacherClasses.suggestNames({ kind: "school", q: "三年" })
    ).rejects.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("不支持 URLSearchParams.size 的设备也保留班级搜索词和页码", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(Response.json({ items: [], total: 0 }));
  const original = Object.getOwnPropertyDescriptor(
    URLSearchParams.prototype,
    "size"
  );
  vi.stubGlobal("fetch", fetch);
  try {
    Reflect.deleteProperty(URLSearchParams.prototype, "size");
    const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
    await api.teacherClasses.list({ q: "A & B", page: 2, page_size: 6 });
    expect(fetch.mock.calls[0]![0]).toBe(
      "/api/v1/teacher/classes?q=A+%26+B&page=2&page_size=6"
    );
  } finally {
    if (original)
      Object.defineProperty(URLSearchParams.prototype, "size", original);
    vi.unstubAllGlobals();
  }
});

it("清空校区提交显式 null 并接受保存后的空校区", async () => {
  const id = "01234567-89ab-4def-8123-456789abcde1";
  const saved = {
    id,
    name: "一班",
    campus_name: null,
    code: "ABC123",
    created_at: "2026-12-14T00:00:00Z",
    member_count: 1,
    missing_settings: 0,
    pending_count: 0,
    task_count: 0,
    wordlist_count: 0
  };
  const fetch = vi.fn().mockResolvedValue(Response.json(saved));
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
    await expect(api.teacherClasses.updateCampus(id, null)).resolves.toEqual(
      saved
    );
    expect(fetch.mock.calls[0]!.slice(0, 2)).toEqual([
      `/api/v1/teacher/classes/${id}`,
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ campus_name: null })
      })
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("学情按任务和成员关系隔离，审核与作答只提交约定字段", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        member: {
          id: "01234567-89ab-4def-8123-456789abcde1",
          class_id: "01234567-89ab-4def-8123-456789abcde2",
          student_name: "小林",
          avatar_url: "",
          cefr_level: "A1",
          english_variant: "BrE",
          joined_at: "2026-12-14T00:00:00Z",
          progress: { covered: 0, total: 2, answered: 0, correct: 0, graded: 0 }
        },
        wordlists: []
      })
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ correct: true, answer: "apple" }));
  vi.stubGlobal("fetch", fetch);
  try {
    const c = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" })
    ).teacherClasses;
    await c.study("a/b", "m?", "x&y");
    await c.review("c", "r", false);
    const input = {
      question_id: "q",
      answer: "apple",
      idempotency_key: "nonce"
    };
    await c.answer("t", input);
    expect(fetch.mock.calls[0]![0]).toBe(
      "/api/v1/teacher/classes/a%2Fb/members/m%3F?task_id=x%26y"
    );
    expect(fetch.mock.calls[1]!.slice(0, 2)).toEqual([
      "/api/v1/teacher/classes/c/applications/r",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ approve: false })
      })
    ]);
    expect(fetch.mock.calls[2]!.slice(0, 2)).toEqual([
      "/api/v1/me/class-tasks/t/answers",
      expect.objectContaining({ method: "POST", body: JSON.stringify(input) })
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("班级任务响应缺少进度时明确拒绝，避免误报空列表", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ items: [{ id: "incomplete" }], total: 1 })
      )
  );
  try {
    const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
    await expect(api.teacherClasses.work()).rejects.toThrow(/ClassWorks/);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("班级任务分页保留页码、每页数量和可选历史筛选", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () =>
    Response.json({ items: [], total: 0 })
  );
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(createHttpClient({ baseUrl: "/api/v1" }));
    await api.teacherClasses.work(undefined, { page: 2, page_size: 8 });
    expect(fetch.mock.calls[0]![0]).toBe(
      "/api/v1/me/class-tasks?page=2&page_size=8"
    );
    await api.teacherClasses.work(undefined, { history: false });
    expect(fetch.mock.calls[1]![0]).toBe(
      "/api/v1/me/class-tasks?history=false"
    );
    await api.teacherClasses.tasks({ history: true, page: 1 });
    expect(fetch.mock.calls[2]![0]).toBe(
      "/api/v1/teacher/tasks?history=true&page=1"
    );
  } finally {
    vi.unstubAllGlobals();
  }
});

it("学生按班级读取排名，退班只提交本次关系", async () => {
  const board = {
    items: [],
    total: 0,
    has_task: true,
    my_page: 2,
    my_rank: 12,
    my_tied: false
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(board))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  try {
    const c = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" })
    ).teacherClasses;
    expect(
      await c.studentMembers("a/b", { sort: "accuracy", q: "A&B", page: 2 })
    ).toEqual(board);
    await c.leave("a/b", "episode");
    expect(fetch.mock.calls[0]![0]).toBe(
      "/api/v1/me/classes/a%2Fb/members?sort=accuracy&q=A%26B&page=2"
    );
    expect(fetch.mock.calls[1]!.slice(0, 2)).toEqual([
      "/api/v1/me/classes/a%2Fb/leave",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ membership_id: "episode" })
      })
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("教师目录展开与按词表查班保持查询范围和请求体", async () => {
  const id = "01234567-89ab-4def-8123-456789abcde1";
  const selection = { node_ids: [id], expected_version: "v1" };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ version: "v1", wordlists: [] }))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" })
    ).teacherClasses;
    await api.wordlistSelection(selection);
    await api.wordlistMatches({ wordlist_ids: [id] }, { q: "A & B", page: 2 });
    expect(
      fetch.mock.calls.map(([url, init]) => [
        url,
        init.method,
        JSON.parse(init.body)
      ])
    ).toEqual([
      ["/api/v1/teacher/classes/wordlist-selection", "POST", selection],
      [
        "/api/v1/teacher/classes/wordlist-matches?q=A+%26+B&page=2",
        "POST",
        { wordlist_ids: [id] }
      ]
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("师生按会话独立协商班级版本，旧服务未声明时仍用 v1", async () => {
  let session = 1;
  const fetch = vi.fn<typeof globalThis.fetch>(async (url) => {
    if (String(url).endsWith("/me/learning-capabilities"))
      return Response.json({
        question_types: ["spelling_zh_to_en"],
        practice_features: session === 1 ? ["class_task_v2"] : []
      });
    if (String(url).endsWith("/teacher/task-question-types"))
      return Response.json({ question_types: ["spelling"] });
    return Response.json({ items: [], total: 0 });
  });
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" }),
      () => session
    );
    await api.teacherClasses.work();
    await api.teacherClasses.tasks();
    session++;
    await api.teacherClasses.work();
    expect(
      fetch.mock.calls.map(([url, init]) => [
        url,
        new Headers(init?.headers).get("x-tsz-class-task-types")
      ])
    ).toEqual([
      ["/api/v1/me/learning-capabilities", "v2"],
      ["/api/v1/me/class-tasks", "v2"],
      ["/api/v1/teacher/task-question-types", "v2"],
      ["/api/v1/teacher/tasks", "v1"],
      ["/api/v1/me/learning-capabilities", "v2"],
      ["/api/v1/me/class-tasks", "v1"]
    ]);
    expect(
      new Headers(fetch.mock.calls[0]![1]?.headers).get(
        "X-TSZ-Learning-Capabilities"
      )
    ).toContain("class-task-v2");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("v2 校验题型能力与预览名单，绝不把缺字段的 v2 当成旧版", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ assignment_version: 2, question_types: ["spelling"] })
    )
    .mockResolvedValueOnce(
      Response.json({
        assignment_version: 2,
        question_types: ["spelling", "dictation"],
        business_day: "2027-04-18",
        max_daily_count: 999,
        max_classes: 100,
        max_wordlists: 5
      })
    )
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
  vi.stubGlobal("fetch", fetch);
  try {
    const c = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" })
    ).teacherClasses;
    await expect(c.taskQuestionTypes()).rejects.toThrow();
    await expect(c.taskQuestionTypes()).resolves.toMatchObject({
      assignment_version: 2,
      question_types: ["spelling", "dictation"]
    });
    const request: TaskPreviewMembersInput = {
      draft: {
        mode: "estimate",
        target_type: "members",
        kind: "longterm",
        member_ids: ["m"],
        class_ids: [],
        wordlist_ids: ["s"],
        question_type: "configured",
        question_types: ["dictation"],
        minimum_counts: { dictation: 1 },
        daily_count: null
      },
      preview_revision: "a",
      page: 1,
      page_size: 8,
      excluded_only: true
    };
    await c.previewMembers(request);
    expect(fetch.mock.calls[2]![0]).toBe(
      "/api/v1/teacher/tasks/preview/members"
    );
    expect(JSON.parse(fetch.mock.calls[2]![1].body)).toEqual(request);
    expect(
      new Headers(fetch.mock.calls[2]![1].headers).get("x-tsz-class-task-types")
    ).toBe("v2");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("能力发现遇到故障不走旧协议，重新请求可恢复且不携带上次会话结果", async () => {
  let generation = 1;
  let resolve!: (value: Response) => void;
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementationOnce(
      () =>
        new Promise<Response>((accept) => {
          resolve = accept;
        })
    )
    .mockResolvedValueOnce(
      Response.json({
        question_types: ["spelling_zh_to_en"],
        practice_features: ["class_task_v2"]
      })
    )
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" }),
      () => generation
    );
    await expect(api.teacherClasses.work()).rejects.toMatchObject({
      status: 503
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    const pending = api.teacherClasses.work();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    generation++;
    resolve(Response.json({ question_types: ["spelling_zh_to_en"] }));
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    await api.teacherClasses.work();
    expect(
      new Headers(fetch.mock.calls[3]![1].headers).get("x-tsz-class-task-types")
    ).toBe("v2");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("未知发布协议不作为 v2 解码", async () => {
  const fetch = vi.fn().mockResolvedValue(
    Response.json({
      assignment_version: 3,
      question_types: ["spelling"],
      business_day: "2027-04-18",
      max_daily_count: 999,
      max_classes: 100,
      max_wordlists: 5
    })
  );
  vi.stubGlobal("fetch", fetch);
  try {
    const c = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" })
    ).teacherClasses;
    await expect(c.taskQuestionTypes()).rejects.toThrow(/assignment_version/);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("教师词表查班和校区更新按已协商的 v2 返回任务计数", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        assignment_version: 2,
        question_types: ["spelling"],
        business_day: "2027-04-18",
        max_daily_count: 999,
        max_classes: 100,
        max_wordlists: 5
      })
    )
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
    .mockResolvedValueOnce(
      Response.json({
        id: "01234567-89ab-4def-8123-456789abcde1",
        name: "一班",
        campus_name: "北校区",
        code: "ABC123",
        created_at: "2026-12-14T00:00:00Z",
        member_count: 1,
        missing_settings: 0,
        pending_count: 0,
        task_count: 1,
        wordlist_count: 0
      })
    );
  vi.stubGlobal("fetch", fetch);
  try {
    const c = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" }),
      () => 1
    ).teacherClasses;
    await c.wordlistMatches({ wordlist_ids: ["s"] });
    await c.updateCampus("a", "北校区");
    expect(
      fetch.mock.calls.map(([, init]) =>
        new Headers(init.headers).get("x-tsz-class-task-types")
      )
    ).toEqual(["v2", "v2", "v2"]);
  } finally {
    vi.unstubAllGlobals();
  }
});

const currentTeacher = {
  assignment_version: 2,
  question_types: ["spelling", "dictation"],
  business_day: "2027-04-18",
  max_daily_count: 999,
  max_classes: 100,
  max_wordlists: 5
};
const currentStudent = {
  question_types: ["spelling_zh_to_en"],
  practice_features: ["class_task_v2"]
};

it("显式发现新服务后同一会话的师生列表随各自能力更新，回退也生效", async () => {
  let upgraded = false;
  const sent: string[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async (url, opts) => {
    if (String(url).endsWith("/teacher/task-question-types"))
      return Response.json(
        upgraded ? currentTeacher : { question_types: ["spelling"] }
      );
    if (String(url).endsWith("/me/learning-capabilities"))
      return Response.json(
        upgraded ? currentStudent : { question_types: ["spelling_zh_to_en"] }
      );
    sent.push(
      String(url) +
        " " +
        new Headers(opts?.headers).get("x-tsz-class-task-types")
    );
    return Response.json({ items: [], total: 0 });
  });
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" }),
      () => 1
    );
    await api.teacherClasses.tasks();
    await api.teacherClasses.work();
    upgraded = true;
    await api.teacherClasses.taskQuestionTypes();
    await api.teacherClasses.tasks();
    await api.teacherClasses.work();
    await api.learning.capabilities();
    await api.teacherClasses.work();
    upgraded = false;
    await api.teacherClasses.taskQuestionTypes();
    await api.teacherClasses.tasks();
    expect(sent).toEqual([
      "/api/v1/teacher/tasks v1",
      "/api/v1/me/class-tasks v1",
      "/api/v1/teacher/tasks v2",
      "/api/v1/me/class-tasks v1",
      "/api/v1/me/class-tasks v2",
      "/api/v1/teacher/tasks v1"
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("迟到的旧会话发现不能覆盖新用户的版本", async () => {
  let generation = 1;
  let release!: (value: Response) => void;
  const fetch = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        })
    )
    .mockResolvedValueOnce(Response.json(currentTeacher))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
  vi.stubGlobal("fetch", fetch);
  try {
    const api = createEndpoints(
      createHttpClient({ baseUrl: "/api/v1" }),
      () => generation
    );
    const previous = api.teacherClasses.taskQuestionTypes();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    generation++;
    await api.teacherClasses.taskQuestionTypes();
    release(Response.json({ question_types: ["spelling"] }));
    await expect(previous).rejects.toMatchObject({ name: "AbortError" });
    await api.teacherClasses.tasks();
    expect(
      new Headers(fetch.mock.calls[2]![1].headers).get("x-tsz-class-task-types")
    ).toBe("v2");
  } finally {
    vi.unstubAllGlobals();
  }
});
