import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { useUserStore } from "@/stores/user";
import {
  act,
  fireEvent,
  render as mount,
  screen,
  waitFor
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MeResponse, User } from "@tsz/types";
import { ProfileHub } from "./ProfileHub";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";

const mockBack = vi.fn();
const mockReplace = vi.fn();
let client: QueryClient;
function render(ui: ReactElement) {
  return mount(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
  });
}

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace })
}));

vi.mock("@/features/teacher-certification/TeacherIdentityProvider", () => ({
  useTeacherIdentity: vi.fn()
}));

vi.mock("@/lib/request", () => ({
  api: {
    coins: { wallet: vi.fn(async () => ({ balance: "33" })) },
    wordList: { mine: vi.fn(async () => ({ pagination: { total: 12 } })) },
    auth: {
      me: vi.fn(),
      updateEnglishVariant: vi.fn(),
      accountDeletion: vi.fn()
    }
  }
}));

import { api } from "@/lib/request";
const mockMe = vi.mocked(api.auth.me);

function userWith(overrides: Partial<User> = {}): User {
  return {
    id: "u-123",
    phone: "18266668888",
    display_name: "Along",
    roles: ["student"],
    avatar_url: "",
    active_role: "student",
    ...overrides
  };
}

function meResponse(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    user: userWith(),
    active_role: "student",
    learning_settings: { cefr_level: "A1", english_variant: "BrE" },
    onboarded: true,
    ...overrides
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useUserStore.setState({ user: userWith() });
  mockBack.mockReset();
  mockReplace.mockReset();
  vi.mocked(useTeacherIdentity).mockReturnValue({
    identity: "student",
    verified: false,
    ready: true,
    error: false,
    select: vi.fn()
  });
  mockMe.mockResolvedValue(meResponse());
  vi.mocked(api.auth.accountDeletion).mockResolvedValue({
    request: null,
    coin_balance: "0",
    consent_text: "",
    consent_version: "v1",
    server_time: "2026-12-17T00:00:00Z"
  });
});

describe("ProfileHub — 渲染", () => {
  it.each([
    ["alice", "A"],
    ["中文昵称", "中"],
    ["😀😃", "😀"],
    ["", "用"],
    ["   ", "用"]
  ])("默认头像展示完整首码点：%j → %s", async (displayName, initial) => {
    mockMe.mockResolvedValue(
      meResponse({ user: userWith({ display_name: displayName }) })
    );
    render(<ProfileHub />);

    expect(
      await screen.findByText(initial, { selector: "span" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(displayName.trim() || "用户", { selector: "p" })
    ).toBeInTheDocument();
  });

  it("展示昵称 / 联系方式 / ID / 偏好面板 / 编辑资料入口", async () => {
    render(<ProfileHub />);

    expect(await screen.findByText("Along")).toBeInTheDocument();
    expect(
      screen.getByText(
        userWith().phone!.slice(0, 3) + "****" + userWith().phone!.slice(-4)
      )
    ).toBeVisible();
    expect(screen.queryByText(userWith().phone!)).toBeNull();
    expect(screen.getByText("ID:u-123")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /学习偏好/ })).toHaveTextContent(
      "A1"
    );
    expect(screen.getByRole("button", { name: /学习偏好/ })).toHaveTextContent(
      "英式"
    );
    const editLink = screen.getByRole("link", { name: "编辑资料" });
    expect(editLink).toHaveAttribute("href", "/account/profile");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /学习偏好/ }));
    expect(
      await screen.findByRole("radio", { name: "英式英语" })
    ).toBeChecked();
    await user.keyboard("{Escape}");
    expect(await screen.findByText("12 个词表")).toBeVisible();
    expect(await screen.findByText("33 天生币")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /外观与语言/ }));
    expect(
      await screen.findByRole("button", { name: "跟随系统" })
    ).toBeVisible();
  });

  it("资产请求失败不影响其他入口，也不冒充零余额", async () => {
    vi.mocked(api.coins.wallet).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(api.wordList.mine).mockRejectedValueOnce(new Error("offline"));
    render(<ProfileHub />);
    expect(await screen.findByText("余额暂不可用")).toBeVisible();
    expect(screen.getByText("我的词表")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /我的词表/ })
    ).not.toBeInTheDocument();
    expect(screen.queryByText("暂无词表")).toBeNull();
  });

  it("保留长昵称，邮箱脱敏，手机可展开完整 ID", async () => {
    const displayName = "认真学英语的同学今天也要坚持练习";
    const email = "a-long-learning-account@example.com";
    const id = "01a0e092-58a0-79c3-a195-2449bc94ed78";
    mockMe.mockResolvedValue(
      meResponse({
        user: userWith({
          display_name: displayName,
          phone: undefined,
          email,
          id
        })
      })
    );
    useUserStore.setState({ user: userWith({ id }) });
    render(<ProfileHub />);

    expect(await screen.findByText(displayName)).not.toHaveClass("truncate");
    expect(screen.queryByText(email)).toBeNull();
    expect(screen.getByText("a***@example.com")).toBeVisible();
    const toggle = screen.getByRole("button", { name: "查看完整 ID" });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    fireEvent.click(screen.getByRole("button", { name: "复制 ID" }));
    await screen.findByText("已复制");
    expect(writeText).toHaveBeenCalledWith(id);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent(`ID:${id}`);
  });

  it("learning_settings 为 null → 允许补全配置并返回个人中心", async () => {
    mockMe.mockResolvedValue(meResponse({ learning_settings: null }));
    render(<ProfileHub />);
    await screen.findByText("Along");
    expect(screen.queryByText("A1")).not.toBeInTheDocument();
    expect(screen.queryByText("英式")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "学习偏好" }));
    expect(
      await screen.findByRole("link", { name: "完成学习设置" })
    ).toHaveAttribute("href", "/onboarding?redirect=%2Faccount");
  });

  it("已就绪入口跳对应路由", async () => {
    render(<ProfileHub />);
    await screen.findByText("Along");
    expect(screen.getByRole("link", { name: /我的天生币/ })).toHaveAttribute(
      "href",
      "/account/coins"
    );
    expect(screen.getByRole("link", { name: /账号安全/ })).toHaveAttribute(
      "href",
      "/account/security"
    );
    expect(screen.getByText("我的词表")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /我的词表/ })
    ).not.toBeInTheDocument();
  });

  it("不重复暴露导航已有的入口，邀请提供真实入口", async () => {
    render(<ProfileHub />);
    await screen.findByText("Along");
    expect(screen.queryByText("申请成为老师")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /邀请好友/ })).toHaveAttribute(
      "href",
      "/account/invitations"
    );
    expect(screen.queryByText("设置")).not.toBeInTheDocument();
  });

  it("拉取失败 → 兜底文案", async () => {
    mockMe.mockRejectedValue(new Error("boom"));
    render(<ProfileHub />);
    expect(
      await screen.findByText("资料加载失败,请刷新重试。")
    ).toBeInTheDocument();
  });

  it("没有手机号时联系方式退到邮箱", async () => {
    mockMe.mockResolvedValue(
      meResponse({
        user: userWith({ phone: undefined, email: "along@example.com" })
      })
    );
    render(<ProfileHub />);

    expect(await screen.findByText("a***@example.com")).toBeInTheDocument();
  });

  it("手机与邮箱都没有时不渲染联系方式，页面照常可用", async () => {
    mockMe.mockResolvedValue(
      meResponse({ user: userWith({ phone: undefined, email: undefined }) })
    );
    render(<ProfileHub />);

    expect(await screen.findByText("Along")).toBeInTheDocument();
    expect(screen.queryByText("18266668888")).not.toBeInTheDocument();
  });

  it("回访显示本人缓存并刷新，账号切换时不沿用旧资料", async () => {
    client.setQueryData(
      ["student-home", "u-123", "profile"],
      meResponse({ user: userWith({ display_name: "旧昵称" }) })
    );
    const view = render(<ProfileHub />);
    expect(screen.getByText("旧昵称")).toBeVisible();
    await screen.findByText("Along");
    mockMe.mockReturnValue(new Promise(() => {}));
    act(() => useUserStore.setState({ user: userWith({ id: "second" }) }));
    expect(screen.queryByText("Along")).toBeNull();
    view.unmount();
  });

  it("组件卸载后响应才到达：不抛错", async () => {
    let settle!: (value: MeResponse) => void;
    mockMe.mockReturnValue(
      new Promise<MeResponse>((resolve) => {
        settle = resolve;
      })
    );
    const { unmount } = render(<ProfileHub />);
    unmount();
    settle(meResponse());

    await waitFor(() => expect(mockMe).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Along")).not.toBeInTheDocument();
  });

  it("组件卸载后请求才失败：不留下未处理拒绝", async () => {
    let fail!: (reason: unknown) => void;
    mockMe.mockReturnValue(
      new Promise<MeResponse>((_, reject) => {
        fail = reject;
      })
    );
    const { unmount } = render(<ProfileHub />);
    unmount();
    fail(new Error("boom"));

    await waitFor(() => expect(mockMe).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByText("资料加载失败,请刷新重试。")
    ).not.toBeInTheDocument();
  });

  it("有头像 → 渲染图片;加载失败 → 回退昵称首字母", async () => {
    mockMe.mockResolvedValue(
      meResponse({
        user: userWith({ avatar_url: "https://example.com/a.png" })
      })
    );
    render(<ProfileHub />);
    await screen.findByText("Along");

    const img = screen.getByRole("img", { name: "Along" });
    expect(img).toHaveAttribute("src", "https://example.com/a.png");
    expect(img).toHaveClass("bg-white");

    fireEvent.error(img);
    expect(
      screen.queryByRole("img", { name: "Along" })
    ).not.toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});

describe("ProfileHub — 交互", () => {
  it("点击复制 ID → 写剪贴板并提示已复制", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    // 在 userEvent.setup() 之后覆盖,避免其内置 clipboard stub 抢占。
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    render(<ProfileHub />);
    await screen.findByText("Along");

    await user.click(screen.getByRole("button", { name: "复制 ID" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("u-123");
      expect(screen.getByText("已复制")).toBeInTheDocument();
    });
  });

  it("复制失败 → 提示手动复制", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    render(<ProfileHub />);
    await screen.findByText("Along");

    await user.click(screen.getByRole("button", { name: "复制 ID" }));
    await waitFor(() => {
      expect(screen.getByText("复制失败")).toBeInTheDocument();
    });
  });

  it("身份查询失败可重新核验，恢复后返回已确认的教师工作台", async () => {
    vi.mocked(useTeacherIdentity).mockReturnValue({
      identity: "student",
      verified: false,
      ready: false,
      error: true,
      select: vi.fn()
    });
    const mockInvalidate = vi.spyOn(client, "invalidateQueries");
    const { rerender } = render(<ProfileHub />);
    await screen.findByText("Along");
    const user = userEvent.setup();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "暂时无法确认工作台身份"
    );
    expect(screen.getByRole("button", { name: "返回工作台" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "重新核验身份" }));
    expect(mockInvalidate).toHaveBeenCalledWith({
      queryKey: ["teacher-certification", "u-123"]
    });

    vi.mocked(useTeacherIdentity).mockReturnValue({
      identity: "teacher",
      verified: true,
      ready: true,
      error: false,
      select: vi.fn()
    });
    rerender(<ProfileHub />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const back = screen.getByRole("button", { name: "返回教学工作台" });
    expect(back).toBeEnabled();
    await user.click(back);
    expect(mockReplace).toHaveBeenCalledWith("/teacher/classes");
  });

  it("身份加载期间禁止返回，确认教师身份后再返回教师工作台", async () => {
    vi.mocked(useTeacherIdentity).mockReturnValue({
      identity: "student",
      verified: false,
      ready: false,
      error: false,
      select: vi.fn()
    });
    const { rerender } = render(<ProfileHub />);
    await screen.findByText("Along");
    const user = userEvent.setup();
    const back = screen.getByRole("button", { name: "返回工作台" });

    expect(back).toBeDisabled();
    await user.click(back);
    expect(mockReplace).not.toHaveBeenCalled();

    vi.mocked(useTeacherIdentity).mockReturnValue({
      identity: "teacher",
      verified: true,
      ready: true,
      error: false,
      select: vi.fn()
    });
    rerender(<ProfileHub />);
    expect(back).toBeEnabled();
    await user.click(back);
    expect(mockReplace).toHaveBeenCalledWith("/teacher/classes");
    expect(mockBack).not.toHaveBeenCalled();
  });

  it.each([
    ["student", false, "/student/home"],
    ["teacher", true, "/teacher/classes"]
  ] as const)(
    "%s 身份返回对应工作台，不使用浏览器后退",
    async (identity, verified, destination) => {
      vi.mocked(useTeacherIdentity).mockReturnValue({
        identity,
        verified,
        ready: true,
        error: false,
        select: vi.fn()
      });
      render(<ProfileHub />);
      await screen.findByText("Along");
      const user = userEvent.setup();

      expect(Boolean(screen.queryByText("已认证教师"))).toBe(verified);
      await user.click(
        screen.getByRole("button", {
          name: verified ? "返回教学工作台" : "返回学习工作台"
        })
      );
      expect(mockReplace).toHaveBeenCalledWith(destination);
      expect(mockBack).not.toHaveBeenCalled();
    }
  );
});

it("待注销时在个人中心显示具体期限并可直达撤销页", async () => {
  vi.mocked(api.auth.accountDeletion).mockResolvedValueOnce({
    server_time: "2026-12-17T00:00:00Z",
    coin_balance: "0",
    consent_text: "",
    consent_version: "v1",
    request: {
      id: "d1",
      status: "pending",
      requested_at: "2026-12-17T00:00:00Z",
      effective_at: "2026-12-20T00:00:00Z",
      confirmed_balance: "0",
      waive_balance: false,
      consent_text: "",
      consent_version: "v1",
      completed_at: null,
      cancelled_at: null
    }
  });
  render(<ProfileHub />);
  const link = await screen.findByRole("link", { name: /撤销注销/ });
  expect(link).toHaveAttribute("href", "/account/delete");
  expect(link.querySelector("time")).toHaveAttribute(
    "datetime",
    "2026-12-20T00:00:00Z"
  );
});

it("安全入口按绑定情况展示摘要，学习偏好失败后保留选择并可重试", async () => {
  const save = vi.mocked(api.auth.updateEnglishVariant);
  save.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
    learning_settings: { cefr_level: "A1", english_variant: "AmE" },
    onboarded: true
  });
  const user = userEvent.setup();
  render(<ProfileHub />);
  expect(
    await screen.findByRole("link", { name: /账号安全.*未绑定邮箱/ })
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: /学习偏好/ }));
  await user.click(await screen.findByRole("radio", { name: "美式英语" }));
  await user.click(screen.getByRole("button", { name: "保存学习偏好" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/保存失败/);
  expect(screen.getByRole("radio", { name: "美式英语" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "保存学习偏好" }));
  expect(await screen.findByText("英美偏好已保存")).toBeVisible();
  expect(save).toHaveBeenLastCalledWith({ english_variant: "AmE" });
  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: /学习偏好/ })).toHaveTextContent(
    /A1.*美式/
  );
});
