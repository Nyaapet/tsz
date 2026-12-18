import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { HttpError } from "@tsz/api-client";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush })
}));

vi.mock("@/lib/request", () => ({
  api: {
    auth: {
      forgotPassword: vi.fn(),
      resetPassword: vi.fn()
    }
  }
}));

import { api } from "@/lib/request";
const mockForgot = vi.mocked(api.auth.forgotPassword);
const mockReset = vi.mocked(api.auth.resetPassword);

const VALID_PHONE = "13800138000";
const VALID_CODE = "000000";
const VALID_PASSWORD = " Mixed!密码🙂 river cloud ";

beforeEach(() => {
  vi.clearAllMocks();
  mockPush.mockReset();
});

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  { phone = VALID_PHONE, code = VALID_CODE, password = VALID_PASSWORD } = {}
) {
  await user.type(screen.getByPlaceholderText("请输入手机号或邮箱"), phone);
  await user.type(screen.getByLabelText("验证码"), code);
  await user.type(screen.getByPlaceholderText("请输入新密码"), password);
}

// ── 按钮状态 ──────────────────────────────────────────
describe("ForgotPasswordForm — 按钮状态", () => {
  beforeEach(() => {
    renderWithProviders(<ForgotPasswordForm />);
  });

  it("切换真实邮箱目标可立即发码，同一归一化目标保持冷却", async () => {
    mockForgot.mockResolvedValue({ status: "ok" });
    const account = screen.getByPlaceholderText("请输入手机号或邮箱");
    fireEvent.change(account, { target: { value: "first@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "获取验证码" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /后重发/ })).toBeDisabled()
    );
    fireEvent.change(account, { target: { value: "FIRST@example.com" } });
    expect(screen.getByRole("button", { name: /后重发/ })).toBeDisabled();
    fireEvent.change(account, { target: { value: "second@example.com" } });
    expect(screen.getByRole("button", { name: "获取验证码" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "获取验证码" }));
    await waitFor(() =>
      expect(mockForgot).toHaveBeenLastCalledWith("second@example.com")
    );
  });

  it("初始状态下重置按钮禁用", () => {
    expect(screen.getByRole("button", { name: "重置密码" })).toBeDisabled();
  });

  it("仅填手机号 → 重置按钮仍禁用", async () => {
    const user = userEvent.setup();
    await user.type(
      screen.getByPlaceholderText("请输入手机号或邮箱"),
      VALID_PHONE
    );
    expect(screen.getByRole("button", { name: "重置密码" })).toBeDisabled();
  });

  it("手机号+验证码+合法新密码 → 按钮可用", async () => {
    const user = userEvent.setup();
    await fillForm(user);
    expect(screen.getByRole("button", { name: "重置密码" })).toBeEnabled();
  });

  it("新密码不满足 15–128 个字符 → 按钮禁用", async () => {
    const user = userEvent.setup();
    await fillForm(user, { password: "short1" });
    expect(screen.getByRole("button", { name: "重置密码" })).toBeDisabled();
  });

  it("非法手机号的错误关联输入框，修正后移除错误", async () => {
    const user = userEvent.setup();
    const account = screen.getByLabelText("手机号或邮箱");
    await user.type(account, "123");
    expect(account).toHaveAttribute("aria-invalid", "false");
    await user.tab();
    expect(account).toHaveAttribute("aria-invalid", "true");
    expect(account).toHaveAccessibleDescription(
      "手机号或邮箱格式错误，请检查后重试"
    );
    await user.clear(account);
    await user.type(account, VALID_PHONE);
    expect(account).toHaveAttribute("aria-invalid", "false");
    expect(account).not.toHaveAttribute("aria-describedby");
    expect(
      screen.queryByText("手机号或邮箱格式错误，请检查后重试")
    ).not.toBeInTheDocument();
  });
});

// ── 获取验证码 ────────────────────────────────────────
describe("ForgotPasswordForm — 获取验证码", () => {
  it("非法手机号时获取验证码按钮禁用", () => {
    renderWithProviders(<ForgotPasswordForm />);
    expect(screen.getByRole("button", { name: "获取验证码" })).toBeDisabled();
  });

  it("合法手机号 → 调用 forgotPassword 并进入倒计时", async () => {
    mockForgot.mockResolvedValueOnce({ status: "sent" });
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(
      screen.getByPlaceholderText("请输入手机号或邮箱"),
      VALID_PHONE
    );
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    await waitFor(() => {
      expect(mockForgot).toHaveBeenCalledWith(VALID_PHONE);
      expect(screen.getByRole("button", { name: /后重发/ })).toBeDisabled();
    });
  });

  it("发送过程中按钮显示「发送中...」", async () => {
    // 用一个挂起的 promise 留住中间态，断言后再放行。
    let release!: (v: { status: string }) => void;
    mockForgot.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      })
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(
      screen.getByPlaceholderText("请输入手机号或邮箱"),
      VALID_PHONE
    );
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    expect(
      await screen.findByRole("button", { name: "发送中..." })
    ).toBeDisabled();
    release({ status: "sent" });
  });

  it("发送过于频繁(429) → 显示中文文案", async () => {
    mockForgot.mockRejectedValueOnce(
      new HttpError(429, "changed detail", [], "otp_rate_limited")
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(
      screen.getByPlaceholderText("请输入手机号或邮箱"),
      VALID_PHONE
    );
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    await waitFor(() => {
      expect(
        screen.getByText("验证码发送过于频繁，请稍后再试")
      ).toBeInTheDocument();
    });
  });
});

// ── 重置流程 ──────────────────────────────────────────
describe("ForgotPasswordForm — 重置流程", () => {
  it("重置成功 → 原样提交大小写、符号、中文与空格并跳转 /login?reset=success", async () => {
    mockReset.mockResolvedValueOnce({ status: "reset" });
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await fillForm(user, { password: " Mixed!密码🙂 river cloud " });
    await user.click(screen.getByRole("button", { name: "重置密码" }));

    await waitFor(() => {
      expect(mockReset).toHaveBeenCalledWith(
        VALID_PHONE,
        VALID_CODE,
        " Mixed!密码🙂 river cloud "
      );
      expect(mockPush).toHaveBeenCalledWith("/login?reset=success");
    });
  });

  it("验证码错误/失效 → 显示中文提示且不跳转", async () => {
    mockReset.mockRejectedValueOnce(
      new HttpError(401, "changed detail", [], "invalid_otp_code")
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "重置密码" }));

    await waitFor(() => {
      expect(
        screen.getByText("验证码错误或已失效，请重新获取所需的全部验证码")
      ).toBeInTheDocument();
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("账号被禁用 → 显示中文提示", async () => {
    mockReset.mockRejectedValueOnce(
      new HttpError(403, "changed detail", [], "account_disabled")
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "重置密码" }));

    await waitFor(() => {
      expect(
        screen.getByText("账号已停用，请联系平台客服")
      ).toBeInTheDocument();
    });
  });

  it("非 Error 类型异常 → 显示兜底文案", async () => {
    mockReset.mockRejectedValueOnce("boom");
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "重置密码" }));

    await waitFor(() => {
      expect(screen.getByText("网络异常，请稍后重试")).toBeInTheDocument();
    });
  });

  it("邮箱重置 → forgot/reset 均以邮箱为 identifier", async () => {
    mockForgot.mockResolvedValueOnce({ status: "sent" });
    mockReset.mockResolvedValueOnce({ status: "reset" });
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    const email = "alice@example.com";
    await user.type(screen.getByPlaceholderText("请输入手机号或邮箱"), email);
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    await waitFor(() => expect(mockForgot).toHaveBeenCalledWith(email));

    await user.type(screen.getByLabelText("验证码"), VALID_CODE);
    await user.type(
      screen.getByPlaceholderText("请输入新密码"),
      " Mixed!密码🙂 river cloud "
    );
    await user.click(screen.getByRole("button", { name: "重置密码" }));

    await waitFor(() => {
      expect(mockReset).toHaveBeenCalledWith(
        email,
        VALID_CODE,
        " Mixed!密码🙂 river cloud "
      );
      expect(mockPush).toHaveBeenCalledWith("/login?reset=success");
    });
  });
});

// ── 交互细节 ──────────────────────────────────────────
describe("ForgotPasswordForm — 交互细节", () => {
  it("点击「返回登录」→ 跳转 /login", async () => {
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    const back = screen.getByRole("button", { name: "返回登录" });
    expect(back.querySelector("svg")).toHaveAttribute("data-icon", "ArrowLeft");
    await user.click(back);

    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("信息不全时提交表单被拦下，不触发重置请求", () => {
    const { container } = renderWithProviders(<ForgotPasswordForm />);

    // 直接提交未填完整的表单：handleReset 应 preventDefault 并在 canSubmit 为 false 时拦下。
    fireEvent.submit(container.querySelector("form")!);

    expect(mockReset).not.toHaveBeenCalled();
  });

  it("切换显示密码 → 输入框类型在 password / text 间切换", async () => {
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();
    const input = screen.getByPlaceholderText("请输入新密码");

    expect(input).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "显示密码" }));
    expect(input).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "隐藏密码" }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("发送验证码失败(非 Error)→ 显示兜底文案", async () => {
    mockForgot.mockRejectedValueOnce("boom");
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(
      screen.getByPlaceholderText("请输入手机号或邮箱"),
      VALID_PHONE
    );
    await user.click(screen.getByRole("button", { name: "获取验证码" }));

    await waitFor(() => {
      expect(screen.getByText("网络异常，请稍后重试")).toBeInTheDocument();
    });
  });
});

describe("ForgotPasswordForm — 安全边界", () => {
  it("五位验证码无效，修改目标清空旧码", async () => {
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();
    await fillForm(user, { code: "12345" });
    expect(screen.getByRole("button", { name: "重置密码" })).toBeDisabled();
    await user.type(screen.getByLabelText("验证码"), "6");
    expect(screen.getByRole("button", { name: "重置密码" })).toBeEnabled();
    await user.clear(screen.getByPlaceholderText("请输入手机号或邮箱"));
    expect(screen.getByLabelText("验证码")).toHaveValue("");
  });

  it("邮箱发码与重置使用同一规范化值", async () => {
    mockForgot.mockResolvedValueOnce({ status: "ok" });
    mockReset.mockResolvedValueOnce({ status: "ok" });
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();
    fireEvent.change(screen.getByPlaceholderText("请输入手机号或邮箱"), {
      target: { value: "Alice@EXAMPLE.com" }
    });
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    expect(mockForgot).toHaveBeenCalledWith("alice@example.com");
    await user.type(screen.getByLabelText("验证码"), VALID_CODE);
    await user.type(
      screen.getByPlaceholderText("请输入新密码"),
      VALID_PASSWORD
    );
    await user.click(screen.getByRole("button", { name: "重置密码" }));
    expect(mockReset).toHaveBeenCalledWith(
      "alice@example.com",
      VALID_CODE,
      VALID_PASSWORD
    );
  });

  it("发码进行中锁定输入和重置，避免使用过期目标", async () => {
    let release!: (value: { status: string }) => void;
    mockForgot.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      })
    );
    const { container } = renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    expect(screen.getByPlaceholderText("请输入手机号或邮箱")).toBeDisabled();
    expect(screen.getByLabelText("验证码")).toBeDisabled();
    expect(screen.getByPlaceholderText("请输入新密码")).toBeDisabled();
    expect(screen.getByRole("button", { name: "返回登录" })).toBeDisabled();
    fireEvent.submit(container.querySelector("form")!);
    expect(mockReset).not.toHaveBeenCalled();
    release({ status: "ok" });
    await waitFor(() =>
      expect(screen.getByPlaceholderText("请输入手机号或邮箱")).toBeEnabled()
    );
    expect(screen.getByRole("button", { name: "返回登录" })).toBeEnabled();
    expect(screen.getByLabelText("验证码")).toHaveValue("");
  });

  it("重置进行中重复submit不重发，发码与账号也锁定", async () => {
    let release!: (value: { status: string }) => void;
    mockReset.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      })
    );
    const { container } = renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "重置密码" }));
    fireEvent.submit(container.querySelector("form")!);
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "获取验证码" })).toBeDisabled();
    release({ status: "ok" });
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/login?reset=success")
    );
  });
});

it("跨渠道切换清除验证码，恢复原目标的倒计时", async () => {
  mockForgot.mockResolvedValue({ status: "ok" });
  renderWithProviders(<ForgotPasswordForm />);
  const account = screen.getByLabelText("手机号或邮箱");
  const code = screen.getByLabelText("验证码");
  fireEvent.change(account, { target: { value: VALID_PHONE } });
  fireEvent.click(screen.getByRole("button", { name: "获取验证码" }));
  await waitFor(() => expect(code).toHaveFocus());
  fireEvent.change(code, { target: { value: VALID_CODE } });
  fireEvent.change(account, { target: { value: "test@example.com" } });
  expect(code).toHaveValue("");
  expect(screen.getByRole("button", { name: "获取验证码" })).toBeEnabled();
  fireEvent.change(account, { target: { value: VALID_PHONE } });
  expect(screen.getByRole("button", { name: /后重发/ })).toBeDisabled();
});
it("重置完成后保留安全的回跳目标与邀请信息", async () => {
  mockReset.mockResolvedValue({ status: "ok" });
  renderWithProviders(
    <ForgotPasswordForm redirect="/student/practice" invite="ABC" />
  );
  const user = userEvent.setup();
  await fillForm(user);
  await user.click(screen.getByRole("button", { name: "重置密码" }));
  await waitFor(() =>
    expect(mockPush).toHaveBeenCalledWith(
      "/login?reset=success&redirect=%2Fstudent%2Fpractice&invite=ABC"
    )
  );
});
