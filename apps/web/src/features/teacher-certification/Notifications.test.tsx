import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { api } from "@/lib/request";
import { Notifications } from "./Notifications";

vi.mock("@/lib/request", () => ({
  api: {
    teacherCertification: {
      notifications: vi.fn(),
      readAllNotifications: vi.fn(),
      readNotification: vi.fn()
    }
  }
}));
vi.mock("@/stores/user", () => ({
  useUserStore: (select: (state: unknown) => unknown) =>
    select({ user: { id: "student-1" } })
}));
const notification = {
  id: "n1",
  application_id: "old-application",
  kind: "teacher_rejected" as const,
  reason: "证件不清晰",
  created_at: "2026-09-28T00:00:00Z",
  read_at: null
};
const show = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
          }
        })
      }
    >
      <Notifications />
    </QueryClientProvider>
  );
beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(null, "", "/account/notifications");
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [notification],
    total: 1,
    unread_count: 1
  });
});
it("displays the reason and links to the specific historical application", async () => {
  show();
  expect(await screen.findByText("证件不清晰")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "查看对应申请" })).toHaveAttribute(
    "href",
    "/account/teacher-applications/old-application"
  );
});
it("marks a notification read and refreshes the unread count", async () => {
  vi.mocked(api.teacherCertification.readNotification).mockResolvedValue({
    ...notification,
    read_at: "2026-09-28T01:00:00Z"
  });
  show();
  await screen.findByText("证件不清晰");
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [{ ...notification, read_at: "2026-09-28T01:00:00Z" }],
    total: 1,
    unread_count: 0
  });
  fireEvent.click(screen.getByRole("button", { name: "标为已读" }));
  expect(await screen.findByText("暂无未读通知")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "标为已读" })
  ).not.toBeInTheDocument();
});
it("offers a retry after a failed request", async () => {
  vi.mocked(api.teacherCertification.notifications).mockRejectedValueOnce(
    new Error("连接失败")
  );
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("连接失败");
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  expect(await screen.findByText("证件不清晰")).toBeInTheDocument();
});

it("shows wordlist likes and tips with author links and exact amounts", async () => {
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [
      {
        ...notification,
        id: "like",
        application_id: null,
        reason: null,
        kind: "wordlist_liked",
        actor_name: "小明",
        wordlist_id: "list-1",
        wordlist_name: "四级词汇"
      },
      {
        ...notification,
        id: "tip",
        application_id: null,
        reason: null,
        kind: "wordlist_tipped",
        actor_name: "小红",
        wordlist_id: "list-1",
        wordlist_name: "四级词汇",
        amount: "9007199254740993"
      }
    ],
    total: 2,
    unread_count: 2
  });
  show();

  expect(
    await screen.findByRole("heading", {
      name: "小明赞了你的词表「四级词汇」。"
    })
  ).toBeInTheDocument();
  expect(
    screen.getByText(/小红向你的词表.*9,007,199,254,740,993/)
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "小明赞了你的词表「四级词汇」。" })
  ).toHaveAttribute("href", "/account/wordlists/list-1");
  expect(screen.getByRole("link", { name: "查看收币记录" })).toHaveAttribute(
    "href",
    "/account/wordlist-tips"
  );
  expect(
    screen.queryByRole("link", { name: "查看对应申请" })
  ).not.toBeInTheDocument();
});

it("shows deleted-source notice and links to learning tasks", async () => {
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [
      {
        ...notification,
        application_id: null,
        kind: "wordlist_deleted",
        reason:
          "词表「四级词汇」已被删除。已开始的学习轮次可在 2026-10-25 12:00（北京时间）前完成。"
      }
    ],
    total: 1,
    unread_count: 1
  });
  show();
  expect(await screen.findByText("使用中的词表已删除")).toBeInTheDocument();
  expect(screen.getByText(/可在 2026-10-25 12:00/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "查看学习任务" })).toHaveAttribute(
    "href",
    "/student/practice"
  );
  expect(
    screen.queryByRole("link", { name: "查看词表" })
  ).not.toBeInTheDocument();
});

it("keeps deleted wordlist notifications readable without a broken wordlist link", async () => {
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [
      {
        ...notification,
        application_id: null,
        reason: null,
        kind: "wordlist_tipped",
        amount: "7"
      }
    ],
    total: 1,
    unread_count: 1
  });
  show();
  expect(
    await screen.findByText(/账号已注销向你的词表.*已删除.*投了/)
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "查看词表" })
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "查看收币记录" })
  ).toBeInTheDocument();
});

it("uses a matching server template as plain text while preserving the review reason", async () => {
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [
      {
        ...notification,
        localized: {
          locale: "zh-Hans",
          title: "服务端固定标题",
          body: "原名称 <b> {{actor}}"
        }
      }
    ],
    total: 1,
    unread_count: 1
  });
  show();
  expect(
    await screen.findByRole("heading", { name: "服务端固定标题" })
  ).toBeInTheDocument();
  expect(screen.getByText("原名称 <b> {{actor}}")).toBeInTheDocument();
  expect(screen.getByText(notification.reason)).toBeInTheDocument();
  expect(document.querySelector("b")).toBeNull();
});

it("does not use a server template cached in a different language", async () => {
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [
      {
        ...notification,
        localized: {
          locale: "en-US",
          title: "Cached English title",
          body: "Cached English body"
        }
      }
    ],
    total: 1,
    unread_count: 1
  });
  show();
  expect(
    await screen.findByRole("heading", { name: "教师申请已驳回" })
  ).toBeInTheDocument();
  expect(screen.queryByText("Cached English title")).not.toBeInTheDocument();
});

it("shows word list review decisions with the list and rejection reason", async () => {
  vi.mocked(api.teacherCertification.notifications).mockResolvedValue({
    items: [
      {
        ...notification,
        id: "approved",
        application_id: null,
        kind: "wordlist_approved",
        reason: null,
        wordlist_id: "list-1",
        wordlist_name: "四级词汇"
      },
      {
        ...notification,
        id: "rejected",
        application_id: null,
        kind: "wordlist_rejected",
        reason: "请补充内容",
        wordlist_id: "list-2",
        wordlist_name: "常用词汇"
      }
    ],
    total: 2,
    unread_count: 2
  });
  show();
  expect(
    await screen.findByText("「四级词汇」已通过公开审核")
  ).toBeInTheDocument();
  expect(screen.getByText("「常用词汇」公开申请未通过")).toBeInTheDocument();
  expect(screen.getByText("请补充内容")).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "查看词表" })).toHaveLength(2);
});

it("filters on the server and marks through the displayed snapshot, leaving later arrivals unread", async () => {
  const apiClient = api.teacherCertification;
  const read_before = "2026-12-18T00:00:00Z";
  const page = {
    items: [notification],
    unread_count: 21,
    total: 22,
    read_before
  };
  vi.mocked(apiClient.notifications).mockResolvedValue(page);
  vi.mocked(apiClient.readAllNotifications).mockResolvedValue({ updated: 21 });
  show();
  fireEvent.click(await screen.findByRole("button", { name: /未读.*21/ }));
  expect(apiClient.notifications).toHaveBeenCalledWith(1, 20, true);
  vi.mocked(apiClient.notifications).mockResolvedValue({
    ...page,
    items: [{ ...notification, id: "new", reason: "后来到达" }],
    total: 1,
    unread_count: 1
  });
  const batch = screen.getByRole("button", { name: "全部标为已读" });
  await waitFor(() => expect(batch).toBeEnabled());
  fireEvent.click(batch);
  expect(await screen.findByText("后来到达")).toBeInTheDocument();
  expect(apiClient.readAllNotifications).toHaveBeenCalledWith(read_before);
});
it("keeps other rows actionable and retries only the failed notification", async () => {
  const apiClient = api.teacherCertification;
  vi.mocked(apiClient.notifications).mockResolvedValue({
    items: [notification, { ...notification, id: "n2" }],
    total: 2,
    unread_count: 2
  });
  vi.mocked(apiClient.readNotification)
    .mockRejectedValueOnce(new Error("断开连接"))
    .mockResolvedValue(notification);
  show();
  const buttons = await screen.findAllByRole("button", { name: "标为已读" });
  fireEvent.click(buttons[0]!);
  expect(buttons[1]).toBeEnabled();
  fireEvent.click(await screen.findByRole("button", { name: "重试" }));
  await waitFor(() =>
    expect(apiClient.readNotification).toHaveBeenNthCalledWith(2, "n1")
  );
});
it("marks an opened application without requiring a second click", async () => {
  vi.mocked(api.teacherCertification.readNotification).mockResolvedValue(
    notification
  );
  show();
  const link = await screen.findByRole("link", { name: "查看对应申请" });
  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  await waitFor(() =>
    expect(api.teacherCertification.readNotification).toHaveBeenCalledWith("n1")
  );
});

it("keeps the expanded reason readable after the last unread item disappears", async () => {
  window.history.replaceState(null, "", "/account/notifications?status=unread");
  const apiClient = api.teacherCertification;
  const reason = "请重新上传完整材料。".repeat(10);
  const read_before = notification.created_at;
  vi.mocked(apiClient.notifications)
    .mockResolvedValueOnce({
      items: [{ ...notification, reason }],
      total: 1,
      unread_count: 1,
      read_before
    })
    .mockResolvedValue({ items: [], total: 0, unread_count: 0, read_before });
  vi.mocked(apiClient.readNotification).mockResolvedValue({
    ...notification,
    read_at: read_before
  });
  show();
  const expand = await screen.findByRole("button", { name: "展开原因" });
  expect(screen.queryByText(reason)).not.toBeInTheDocument();
  fireEvent.click(expand);
  await screen.findByText("暂无未读通知");
  expect(screen.getByText(reason)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "收起原因" }));
  expect(await screen.findByText("你已读完所有通知")).toBeVisible();
  expect(apiClient.readNotification).toHaveBeenCalledTimes(1);
});

it("returns to page one and can reopen page two when a new unread notification arrives", async () => {
  window.history.replaceState(
    null,
    "",
    "/account/notifications?status=unread&page=2"
  );
  const apiClient = api.teacherCertification;
  const page = {
    items: [notification],
    unread_count: 21,
    total: 21,
    read_before: notification.created_at
  };
  vi.mocked(apiClient.notifications)
    .mockResolvedValueOnce(page)
    .mockResolvedValueOnce({ ...page, items: [], unread_count: 20, total: 20 })
    .mockResolvedValue({
      ...page,
      items: [
        { ...notification, id: "earlier", reason: "请提供有效的教师资格证件" }
      ],
      unread_count: 20,
      total: 20
    });
  vi.mocked(apiClient.readNotification).mockResolvedValue({
    ...notification,
    read_at: notification.created_at
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Notifications />
    </QueryClientProvider>
  );
  fireEvent.click(await screen.findByRole("button", { name: "标为已读" }));
  expect(
    await screen.findByText("请提供有效的教师资格证件")
  ).toBeInTheDocument();
  expect(apiClient.notifications).toHaveBeenLastCalledWith(1, 20, true);
  expect(window.location.search).toBe("?status=unread");

  vi.mocked(apiClient.notifications)
    .mockResolvedValueOnce(page)
    .mockResolvedValueOnce({
      ...page,
      items: [{ ...notification, id: "reopened", reason: "重新出现的第二页" }]
    });
  await act(async () => {
    await client.invalidateQueries({
      queryKey: ["notifications", "student-1"]
    });
  });
  fireEvent.click(await screen.findByRole("button", { name: "下一页" }));
  expect(await screen.findByText("重新出现的第二页")).toBeInTheDocument();
  expect(apiClient.notifications).toHaveBeenLastCalledWith(2, 20, true);
});

it("keeps the selected filter focused and hides stale rows while loading unread", async () => {
  const requests = vi.mocked(api.teacherCertification.notifications);
  requests
    .mockResolvedValueOnce({
      items: [notification],
      unread_count: 1,
      total: 1,
      read_before: notification.created_at
    })
    .mockReturnValueOnce(new Promise(() => {}));
  show();
  const tab = await screen.findByRole("button", { name: /未读.*1/ });
  tab.focus();
  fireEvent.click(tab);
  expect(tab).toHaveFocus();
  expect(screen.queryByText(notification.reason)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "全部标为已读" })).toBeDisabled();
});
