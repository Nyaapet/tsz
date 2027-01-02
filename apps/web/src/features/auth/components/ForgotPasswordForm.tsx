"use client";

import { localText, type WebNotice } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webAuthAccess as webAuth } from "@/i18n/messages/auth/access";

import { isAuthCode, isEmail, isPhone, isRegisterPassword } from "@tsz/shared";
import { FormField } from "@nyaapet/ui/components";
import { Button, Input } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import { useState, type FormEvent } from "react";
import { useAuthReloadProtection } from "../hooks/useAuthReloadProtection";
import { ArrowLeft } from "@/icons";
import { useRouter } from "next/navigation";
import { api } from "@/lib/request";
import { AuthCodeField, useCodeTimer, NewPasswordField } from "./AuthFields";
import { useAuthAccount, recoveryPath } from "./AuthFlow";
import { AuthShell } from "./AuthShell";

import { securityErrorMessage } from "../shared";

export function ForgotPasswordForm({
  redirect,
  invite
}: { redirect?: string; invite?: string } = {}) {
  const uiText = useWebText(webAuth);
  const flow = useAuthAccount();
  const [account, setAccount] = useState(flow.account);
  const [blurred, setBlurred] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<WebNotice>("");

  const router = useRouter();

  const identifier = account.trim().toLowerCase();
  const accountValid = isEmail(identifier) || isPhone(identifier);
  const timer = useCodeTimer(identifier);
  const { countdown } = timer;
  const codeValid = isAuthCode(code);
  const passwordValid = isRegisterPassword(password);
  const accountError =
    blurred && account && !accountValid
      ? localText(
          webAuth,
          "webAuthAccess:invalid_phone_number_or_email_check_and_try_again"
        )
      : undefined;
  const busy = sending || loading;
  const canInteract = useAuthReloadProtection(
    Boolean(account || code || password),
    busy
  );
  const canSendCode = accountValid && countdown === 0 && !busy;
  const canSubmit = accountValid && codeValid && passwordValid && !busy;

  function back(success = false) {
    flow.remember(identifier);
    router.push(recoveryPath("/login", redirect, invite, success));
  }

  async function handleSendCode() {
    if (!canSendCode) return false;
    setError("");
    setSending(true);
    try {
      await api.auth.forgotPassword(identifier);
      setCode("");
      timer.start();
      return true;
    } catch (e: unknown) {
      setError(securityErrorMessage(e));
      return false;
    } finally {
      setSending(false);
    }
  }

  async function handleReset(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      await api.auth.resetPassword(identifier, code, password);
      // 重置成功后服务端已吊销所有会话，需用新密码重新登录。
      back(true);
    } catch (e: unknown) {
      setError(securityErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <button
        type="button"
        disabled={busy}
        onClick={() => back()}
        className="mb-6 inline-flex items-center gap-2.5 rounded-sm text-sm text-foreground-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
      >
        <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.5} />
        {uiText("webAuthAccess:back_to_sign_in")}
      </button>
      <h1 className="mb-3 text-[26px] leading-[1.35] font-bold tracking-tight sm:text-[28px] text-foreground">
        {uiText("webAuthAccess:reset_password")}
      </h1>
      <p className="mb-5 text-sm leading-6 text-foreground-muted">
        {uiText(
          "webAuthAccess:verify_your_identity_using_the_phone_number_or_email_bound_to_your_accou"
        )}
      </p>

      <form
        noValidate
        className="space-y-5"
        data-tsz-reload-pending={canInteract ? undefined : ""}
        onSubmit={(event) => {
          if (!canInteract) event.preventDefault();
          else void handleReset(event);
        }}
      >
        {/* 账号 */}
        <FormField
          htmlFor="reset-account"
          label={uiText("webAuthAccess:phone_number_or_email")}
          error={uiText(accountError)}
        >
          <Input
            id="reset-account"
            type="text"
            autoComplete="username"
            onBlur={() => setBlurred(true)}
            placeholder={uiText(
              "webAuthAccess:enter_your_phone_number_or_email"
            )}
            value={account}
            disabled={!canInteract || busy}
            onChange={(e) => {
              const next = e.target.value;
              const normalized = next.trim().toLowerCase();
              if (normalized !== identifier) {
                timer.restore(normalized);
                setCode("");
              }
              setBlurred(false);
              setAccount(next);
              setError("");
            }}
            aria-invalid={Boolean(accountError)}
            aria-describedby={
              accountError ? "reset-account-message" : undefined
            }
          />
        </FormField>

        {/* 验证码 */}
        <AuthCodeField
          id="reset-code"
          identifier={identifier}
          value={code}
          countdown={countdown}
          sending={sending}
          disabled={!canInteract || busy}
          canSend={canInteract && canSendCode}
          onSend={handleSendCode}
          onChange={setCode}
        />
        <NewPasswordField
          id="reset-password"
          value={password}
          onChange={setPassword}
          disabled={!canInteract || busy}
          locked={busy}
          reset
        />
        {error && (
          <p role="alert" className="mx-4 text-sm leading-5 text-danger">
            {uiText(error)}
          </p>
        )}

        <Button
          variant="primary"
          type="submit"
          disabled={!canInteract || !canSubmit}
          className="min-h-12 w-full text-base font-semibold"
        >
          {loading
            ? uiText("webAuthAccess:resetting")
            : uiText("webAuthAccess:reset_password_2")}
        </Button>
      </form>
    </AuthShell>
  );
}
