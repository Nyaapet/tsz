import { useEffect, useRef, useState } from "react";
import { FormField } from "@nyaapet/ui/components";
import { Button, Input } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import { isAuthCode, isPhone, PASSWORD_MIN_LENGTH } from "@tsz/shared";
import { useWebText } from "@/i18n/client";
import { webAuthAccess } from "@/i18n/messages/auth/access";
import { passwordLengthError, WEB_PASSWORD_HINT } from "../shared";
import { PasswordVisibilityIcon } from "./PasswordVisibilityIcon";

const COOLDOWN_MS = 60_000;
const loginKey = (phone: string) => "tsz:login-code-cooldown:" + phone;

// 仅登录保留原有跨刷新冷却。注册和重置各自在当前表单内按目标计时。
export function useCodeTimer(identifier: string, login = false) {
  const deadlines = useRef(new Map<string, number>());
  const [countdown, setCountdown] = useState(0);
  function restore(target: string) {
    let deadline = deadlines.current.get(target) ?? 0;
    if (login && isPhone(target)) {
      try {
        const saved = Number(sessionStorage.getItem(loginKey(target)));
        if (Number.isFinite(saved)) deadline = Math.max(deadline, saved);
      } catch {
        /* 存储不可用时沿用本页计时 */
      }
    }
    setCountdown(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  }
  function start() {
    const deadline = Date.now() + COOLDOWN_MS;
    deadlines.current.set(identifier, deadline);
    if (login) {
      try {
        sessionStorage.setItem(loginKey(identifier), String(deadline));
      } catch {
        /* 仍有内存计时 */
      }
    }
    setCountdown(COOLDOWN_MS / 1000);
  }
  useEffect(() => {
    if (!countdown) return;
    const timer = setTimeout(
      () => setCountdown((value) => Math.max(0, value - 1)),
      1000
    );
    return () => clearTimeout(timer);
  }, [countdown]);
  return { countdown, restore, start };
}

type CodeProps = {
  id: string;
  value: string;
  identifier: string;
  countdown: number;
  sending: boolean;
  disabled: boolean;
  readOnly?: boolean;
  canSend: boolean;
  onSend: () => Promise<boolean>;
  onChange: (value: string) => void;
};
export function AuthCodeField({
  id,
  value,
  identifier,
  countdown,
  sending,
  disabled,
  readOnly,
  canSend,
  onSend,
  onChange
}: CodeProps) {
  const t = useWebText(webAuthAccess);
  const input = useRef<HTMLInputElement>(null);
  const [blurred, setBlurred] = useState(false);
  const [sent, setSent] = useState<{ target: string }>();
  const [retry, setRetry] = useState("");
  const error =
    blurred && value && !isAuthCode(value)
      ? t("webAuthAccess:enter_the_6_digit_verification_code")
      : undefined;
  const masked = isPhone(identifier)
    ? identifier.slice(0, 3) + "****" + identifier.slice(-4)
    : identifier.slice(0, 1) +
      "***" +
      identifier.slice(identifier.indexOf("@"));
  const sentHere = sent?.target === identifier;
  const hint = sentHere
    ? t("webAuthAccess:sent_to", { v0: masked })
    : undefined;
  async function request() {
    const ok = await onSend();
    if (ok) {
      setSent({ target: identifier });
      setBlurred(false);
    }
    setRetry(identifier);
  }
  useEffect(() => {
    if (sent) input.current?.focus();
  }, [sent]);
  return (
    <FormField
      htmlFor={id}
      label={t("webAuthAccess:verification_code")}
      error={error}
      hint={hint}
    >
      <div className="flex gap-2.5">
        <Input
          ref={input}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder={t("webAuthAccess:six_digits")}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          onBlur={() => setBlurred(true)}
          onChange={(e) => {
            setBlurred(false);
            onChange(e.target.value);
          }}
          className="min-w-0 flex-1"
          aria-invalid={!!error}
          aria-describedby={error || hint ? id + "-message" : undefined}
        />
        <Button
          type="button"
          variant="default"
          disabled={!canSend}
          onClick={request}
          className="h-12 shrink-0 rounded-[14px] border-transparent bg-primary/10 px-3 text-primary sm:px-4"
        >
          {sending
            ? t("webAuthAccess:sending")
            : countdown
              ? t("webAuthAccess:resend_in_v0_s", { v0: countdown })
              : retry && retry === identifier
                ? t("webAuthAccess:resend_code")
                : t("webAuthAccess:get_code")}
        </Button>
      </div>
    </FormField>
  );
}

export function NewPasswordField({
  id,
  value,
  onChange,
  disabled,
  locked,
  reset = false
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  locked: boolean;
  reset?: boolean;
}) {
  const t = useWebText(webAuthAccess);
  const [visible, setVisible] = useState(false);
  if (visible && locked) setVisible(false);
  const [blurred, setBlurred] = useState(false);
  const remaining = PASSWORD_MIN_LENGTH - Array.from(value).length;
  const lengthError = value ? passwordLengthError(value) : null;
  const error = blurred && lengthError ? t(lengthError) : undefined;
  const hint = !value
    ? t(WEB_PASSWORD_HINT)
    : remaining > 0
      ? t("webAuthAccess:remaining", { v0: remaining })
      : lengthError
        ? t(lengthError)
        : t("webAuthAccess:length_ok");
  return (
    <FormField
      htmlFor={id}
      label={t(
        reset ? "webAuthAccess:new_password" : "webAuthAccess:set_password"
      )}
      hint={hint}
      error={error}
    >
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          placeholder={t(
            reset
              ? "webAuthAccess:enter_a_new_password"
              : "webAuthAccess:enter_your_sign_in_password"
          )}
          value={value}
          disabled={disabled}
          autoComplete="new-password"
          onBlur={() => setBlurred(true)}
          onChange={(e) => {
            setBlurred(false);
            onChange(e.target.value);
          }}
          className="pr-14"
          aria-invalid={!!error}
          aria-describedby={id + "-message"}
        />
        <Button
          type="button"
          variant="ghost"
          onClick={() => setVisible(!visible)}
          disabled={locked}
          className="absolute right-1 top-1/2 size-11 -translate-y-1/2"
          aria-label={t(
            visible
              ? "webAuthAccess:hide_password"
              : "webAuthAccess:show_password"
          )}
        >
          <PasswordVisibilityIcon visible={visible} />
        </Button>
      </div>
    </FormField>
  );
}
