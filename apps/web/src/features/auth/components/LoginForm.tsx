"use client";
import { localText, type WebNotice } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webAuthAccess as webAuth } from "@/i18n/messages/auth/access";

import { isAuthCode, isPhone, isValidAccount } from "@tsz/shared";
import {
  FormField,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@nyaapet/ui/components";
import { Button, Input } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import { HttpError, type AuthResponse } from "@tsz/api-client";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import { useAuthReloadProtection } from "../hooks/useAuthReloadProtection";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/request";
import { AuthCodeField, useCodeTimer } from "./AuthFields";
import { useAuthAccount, recoveryPath } from "./AuthFlow";
import { AuthShell, authTabClass } from "./AuthShell";
import styles from "./AuthShell.module.css";
import { PasswordVisibilityIcon } from "./PasswordVisibilityIcon";
import {
  completeAuthentication,
  persistSession,
  securityErrorMessage,
  translateAuthError
} from "../shared";

gsap.registerPlugin(useGSAP);

// 后端对「账号不存在」与「密码错误」返回相同的 401，避免账号枚举。
const LOGIN_ERRORS: Record<string, WebNotice> = {
  "invalid credentials": localText(
    webAuth,
    "webAuthAccess:incorrect_account_or_password_try_again"
  ),
  "identifier is invalid": localText(
    webAuth,
    "webAuthAccess:invalid_phone_number_or_email_check_and_try_again"
  ),
  forbidden: localText(
    webAuth,
    "webAuthAccess:this_account_is_disabled_contact_support"
  )
};

export function LoginForm() {
  const uiText = useWebText(webAuth);
  const [method, setMethod] = useState<"password" | "code">("password");
  const [code, setCode] = useState("");
  const [blurred, setBlurred] = useState(false);
  const flow = useAuthAccount();
  const [sending, setSending] = useState(false);
  const pending = useRef(false);
  const [account, setAccount] = useState(flow.account);
  const passwordAccount = useRef(flow.account);
  const smsAccount = useRef("");
  const [offerSms, setOfferSms] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const canInteract = useAuthReloadProtection(
    !authenticated && Boolean(account || password || code),
    !authenticated && (loading || sending)
  );
  const [error, setError] = useState<WebNotice>("");
  const pendingRequest = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const hasMounted = useRef(false);
  useEffect(() => () => pendingRequest.current?.abort(), []);

  useGSAP(
    () => {
      if (!hasMounted.current) {
        hasMounted.current = true;
        return;
      }
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return;
      }
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        if (formRef.current) {
          gsap.fromTo(
            formRef.current,
            { y: 7 },
            {
              y: 0,
              duration: 0.24,
              ease: "power2.out",
              immediateRender: false,
              clearProps: "transform"
            }
          );
        }
      });
      return () => media.revert();
    },
    { scope: panelRef, dependencies: [method], revertOnUpdate: true }
  );

  useGSAP(
    () => {
      if (!errorRef.current) return;
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return;
      }
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        if (errorRef.current) {
          gsap.fromTo(
            errorRef.current,
            { opacity: 0, y: -4 },
            {
              opacity: 1,
              y: 0,
              duration: 0.18,
              ease: "power2.out",
              immediateRender: false,
              clearProps: "transform,opacity"
            }
          );
        }
      });
      return () => media.revert();
    },
    { scope: panelRef, dependencies: [error], revertOnUpdate: true }
  );

  const router = useRouter();
  const searchParams = useSearchParams();
  const identifier = account.includes("@")
    ? account.trim().toLowerCase()
    : account.trim();
  const codeLogin = method === "code";
  const timer = useCodeTimer(identifier, true);
  const { countdown } = timer;
  const accountError =
    blurred &&
    identifier &&
    !(codeLogin ? isPhone(identifier) : isValidAccount(identifier))
      ? uiText(
          codeLogin
            ? "webAuthAccess:invalid_phone_number"
            : "webAuthAccess:invalid_phone_number_or_email_check_and_try_again"
        )
      : undefined;
  function switchMethod(next: "password" | "code") {
    if (loading || sending || authenticated || method === next) return;
    if (codeLogin) smsAccount.current = account;
    else passwordAccount.current = account;
    const target =
      isPhone(identifier) &&
      (!codeLogin || !passwordAccount.current.includes("@"))
        ? account
        : codeLogin
          ? passwordAccount.current
          : smsAccount.current;
    setAccount(target);
    timer.restore(target.trim());
    setMethod(next);
    setShowPassword(false);
    setCode("");
    setPassword("");
    setError("");
    setBlurred(false);
    setOfferSms(false);
  }
  const canSubmit =
    (authenticated ||
      (codeLogin
        ? isPhone(identifier) && isAuthCode(code)
        : isValidAccount(identifier) && password.length > 0)) &&
    !loading &&
    !sending;
  const canSend =
    codeLogin &&
    isPhone(identifier) &&
    countdown === 0 &&
    !loading &&
    !sending &&
    !authenticated;

  async function sendCode() {
    if (!canSend || pending.current) return false;
    pending.current = true;
    const controller = new AbortController();
    pendingRequest.current = controller;
    setSending(true);
    try {
      await api.auth.sendCode(identifier, "login");
      if (!controller.signal.aborted) {
        setError("");
        // 新码会替换旧码，避免误提交之前输入的验证码。
        setCode("");
        timer.start();
        return true;
      }
      return false;
    } catch (error) {
      if (!controller.signal.aborted) setError(securityErrorMessage(error));
      return false;
    } finally {
      pending.current = false;
      if (!controller.signal.aborted) setSending(false);
      if (pendingRequest.current === controller) pendingRequest.current = null;
    }
  }

  const resetSuccess = searchParams.get("reset") === "success";
  const securitySuccess = searchParams.get("security") === "success";
  const deletedSuccess = searchParams.get("deleted") === "success";
  const registeredSuccess = searchParams.get("registered") === "success";

  function openRegistration() {
    if (loading || sending || authenticated) return;
    flow.remember(identifier);
    const params = new URLSearchParams();
    if (identifier.includes("@")) params.set("method", "email");
    const invite = searchParams.get("invite");
    if (invite) params.set("invite", invite);
    const redirect = searchParams.get("redirect");
    if (redirect) params.set("redirect", redirect);
    const query = params.toString();
    router.push(query ? `/register?${query}` : "/register");
  }

  // 登录成功后仅重试资料加载，不重复提交密码；由 GuestGuard 负责导航。
  async function loadProfile(signal: AbortSignal) {
    try {
      await completeAuthentication(signal);
    } catch {
      if (!signal.aborted)
        setError(
          localText(
            webAuth,
            "webAuthAccess:signed_in_but_account_details_could_not_be_loaded_try_again"
          )
        );
    }
  }

  async function onAuthSuccess(auth: AuthResponse, signal: AbortSignal) {
    if (signal.aborted) return;
    persistSession(auth);
    setAuthenticated(true);
    await loadProfile(signal);
  }

  async function handleLogin() {
    if (!canSubmit || pending.current) return;
    pending.current = true;
    const controller = new AbortController();
    pendingRequest.current = controller;
    const { signal } = controller;
    setError("");
    setShowPassword(false);
    setOfferSms(false);
    setLoading(true);
    try {
      if (authenticated) {
        await loadProfile(signal);
      } else {
        const auth = codeLogin
          ? await api.auth.loginWithCode(identifier, code, { signal })
          : await api.auth.login(identifier, password, { signal });
        await onAuthSuccess(auth, signal);
      }
    } catch (e: unknown) {
      if (signal.aborted) return;
      setOfferSms(
        !codeLogin &&
          isPhone(identifier) &&
          e instanceof Error &&
          ((e instanceof HttpError && e.code === "invalid_credentials") ||
            e.message.toLowerCase() === "invalid credentials")
      );
      if (codeLogin && e instanceof HttpError) {
        setError(
          e.code === "invalid_credentials"
            ? localText(
                webAuth,
                "webAuthAccess:incorrect_phone_number_or_verification_code_check_and_try_again"
              )
            : securityErrorMessage(e)
        );
        setCode("");
      } else if (
        e instanceof HttpError &&
        (e.code === "login_rate_limited" || e.code === "login_unavailable")
      ) {
        setError(securityErrorMessage(e));
      } else {
        setError(
          translateAuthError(
            e instanceof Error ? e : "",
            LOGIN_ERRORS,
            localText(
              webAuth,
              "webAuthAccess:could_not_sign_in_try_again_later"
            )
          )
        );
      }
    } finally {
      pending.current = false;
      if (!signal.aborted) setLoading(false);
      if (pendingRequest.current === controller) pendingRequest.current = null;
    }
  }

  return (
    <AuthShell>
      <div ref={panelRef} className={styles.loginContent}>
        <h1 className={styles.loginTitle}>{uiText("webAuthAccess:sign_in")}</h1>

        {securitySuccess && (
          <p
            role="status"
            className="mb-6 rounded-lg bg-success-highlight px-4 py-3 text-sm text-success"
          >
            {uiText(
              "webAuthAccess:account_security_details_updated_sign_in_again_with_your_currently_bound"
            )}
          </p>
        )}
        {resetSuccess && !codeLogin && !error && (
          <p
            role="status"
            className="mb-6 rounded-lg bg-success-highlight px-4 py-3 text-sm text-success"
          >
            {uiText(
              "webAuthAccess:password_reset_sign_in_with_your_new_password"
            )}
          </p>
        )}
        {deletedSuccess && (
          <p
            role="status"
            className="mb-6 rounded-lg bg-success-highlight px-4 py-3 text-sm text-success"
          >
            {uiText("webAuthAccess:account_deleted")}
          </p>
        )}
        {registeredSuccess && (
          <p
            role="status"
            className="mb-6 rounded-lg bg-success-highlight px-4 py-3 text-sm text-success"
          >
            {uiText(
              "webAuthAccess:account_created_sign_in_with_the_password_you_just_set"
            )}
          </p>
        )}

        <Tabs
          value={method}
          activationMode="manual"
          onValueChange={(value) => switchMethod(value as typeof method)}
        >
          <TabsList
            className={`${styles.loginTabs} mb-6`}
            aria-label={uiText("webAuthAccess:sign_in_method")}
          >
            <TabsTrigger
              className={
                authTabClass + (sending ? " disabled:opacity-100" : "")
              }
              value="password"
              disabled={loading || sending || authenticated}
            >
              {uiText("webAuthAccess:password_sign_in")}
            </TabsTrigger>
            <TabsTrigger
              className={
                authTabClass + (sending ? " disabled:opacity-100" : "")
              }
              value="code"
              disabled={loading || sending || authenticated}
            >
              {uiText("webAuthAccess:code_sign_in")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value={method === "password" ? "code" : "password"} />
          <TabsContent value={method}>
            <form
              data-tsz-reload-pending={canInteract ? undefined : ""}
              onSubmit={(e) => {
                e.preventDefault();
                if (canInteract) void handleLogin();
              }}
              className="space-y-5"
              ref={formRef}
            >
              <FormField
                htmlFor="login-account"
                error={accountError}
                label={
                  codeLogin
                    ? uiText("webAuthAccess:phone_number")
                    : uiText("webAuthAccess:phone_number_or_email")
                }
              >
                <Input
                  id="login-account"
                  aria-invalid={!!accountError}
                  aria-describedby={
                    accountError ? "login-account-message" : undefined
                  }
                  onBlur={() => setBlurred(true)}
                  type={codeLogin ? "tel" : "text"}
                  autoComplete="username"
                  className={
                    account ? "bg-primary-muted/60 text-base" : "text-base"
                  }
                  data-login-account
                  placeholder={
                    codeLogin
                      ? uiText("webAuthAccess:enter_a_phone_number")
                      : uiText("webAuthAccess:enter_your_phone_number_or_email")
                  }
                  value={account}
                  readOnly={sending}
                  disabled={!canInteract || loading || authenticated}
                  onChange={(e) => {
                    const next = e.target.value.trim();
                    if (next !== identifier) {
                      setCode("");
                      timer.restore(next);
                    }
                    setBlurred(false);
                    setAccount(e.target.value);
                    setError("");
                  }}
                />
              </FormField>
              {codeLogin ? (
                <AuthCodeField
                  id="login-code"
                  value={code}
                  identifier={identifier}
                  countdown={countdown}
                  sending={sending}
                  disabled={!canInteract || loading || authenticated}
                  readOnly={sending}
                  canSend={canInteract && canSend}
                  onSend={sendCode}
                  onChange={(value) => {
                    setCode(value);
                    setError("");
                  }}
                />
              ) : (
                <div>
                  <div className="mb-2 flex justify-between gap-2 font-medium text-sm">
                    <label htmlFor="login-password">
                      {uiText("webAuthAccess:password_2")}
                    </label>
                    <button
                      type="button"
                      className="touch-target -my-2 inline-flex min-h-11 items-center rounded-lg px-2 text-primary hover:underline disabled:opacity-50"
                      disabled={loading || sending || authenticated}
                      onClick={() => {
                        flow.remember(identifier);
                        router.push(
                          recoveryPath(
                            "/forgot-password",
                            searchParams.get("redirect"),
                            searchParams.get("invite")
                          )
                        );
                      }}
                    >
                      {uiText("webAuthAccess:forgot_password")}
                    </button>
                  </div>{" "}
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder={uiText(
                        "webAuthAccess:enter_your_sign_in_password"
                      )}
                      value={password}
                      disabled={
                        !canInteract || loading || sending || authenticated
                      }
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError("");
                      }}
                      className="pr-14 text-base"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setShowPassword((v) => !v)}
                      disabled={loading || sending || authenticated}
                      className="absolute right-1 top-1/2 size-11 -translate-y-1/2"
                      aria-label={
                        showPassword
                          ? uiText("webAuthAccess:hide_password")
                          : uiText("webAuthAccess:show_password")
                      }
                    >
                      <PasswordVisibilityIcon visible={showPassword} />
                    </Button>
                  </div>
                </div>
              )}
              {error && (
                <div ref={errorRef} role="alert" className={styles.errorAlert}>
                  <span className={styles.errorAlertIcon} aria-hidden="true">
                    !
                  </span>
                  <div className={styles.errorAlertBody}>
                    <span>{uiText(error)}</span>
                    {offerSms && (
                      <button
                        type="button"
                        className={styles.errorAlertAction}
                        onClick={() => switchMethod("code")}
                      >
                        {uiText("webAuthAccess:code_sign_in")}
                      </button>
                    )}
                  </div>
                </div>
              )}
              <Button
                variant="primary"
                type="submit"
                disabled={!canInteract || !canSubmit}
                className="min-h-12 w-full text-base font-semibold"
              >
                {loading
                  ? uiText("webAuthAccess:signing_in")
                  : authenticated
                    ? uiText("webAuthAccess:retry_loading")
                    : uiText("webAuthAccess:sign_in")}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <div className="mt-5 text-center text-sm">
          <div className="text-foreground-muted">
            {uiText("webAuthAccess:no_account_yet")}{" "}
            <button
              type="button"
              onClick={openRegistration}
              disabled={loading || sending || authenticated}
              aria-label={uiText("webAuthAccess:no_account_create_one")}
              className="touch-target inline-flex min-h-11 items-center rounded-lg px-2 font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
            >
              {uiText("webAuthAccess:create_account")}
            </button>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
