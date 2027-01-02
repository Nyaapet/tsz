"use client";
import { webCommon, type WebNotice, localText } from "@/i18n/catalog";
import { passwordErrorMessage } from "@/features/auth/shared";

import { useWebText } from "@/i18n/client";
import { webAuthAccess as webAuth } from "@/i18n/messages/auth/access";

import { Button, Input } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import { HttpError } from "@tsz/api-client";

import { isAuthCode, isEmail, isPhone, isRegisterPassword } from "@tsz/shared";
import {
  FormField,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent
} from "@nyaapet/ui/components";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuthReloadProtection } from "../hooks/useAuthReloadProtection";
import { ArrowLeft } from "@/icons";
import { useRouter } from "next/navigation";
import { api } from "@/lib/request";
import { AuthCodeField, useCodeTimer, NewPasswordField } from "./AuthFields";
import { useAuthAccount } from "./AuthFlow";
import { AuthShell, authTabClass } from "./AuthShell";

import {
  completeAuthentication,
  persistSession,
  translateAuthError
} from "../shared";

const REGISTER_ERRORS: Record<string, WebNotice> = {
  "invalid code": localText(
    webAuth,
    "webAuthAccess:incorrect_or_expired_code_request_a_new_one"
  ),
  "invalid email": localText(
    webAuth,
    "webAuthAccess:invalid_email_address_check_and_try_again"
  ),
  "invalid phone": localText(
    webAuth,
    "webAuthAccess:invalid_phone_number_check_and_try_again"
  ),
  "password is too short": localText(
    webCommon,
    "webCommon:shared_use_15_128_characters_case_sensitive_symbols_and_spaces_allowed"
  ),
  "password is too long": localText(
    webCommon,
    "webCommon:shared_use_15_128_characters_case_sensitive_symbols_and_spaces_allowed"
  ),
  "password must contain letters and digits only": localText(
    webCommon,
    "webCommon:shared_use_15_128_characters_case_sensitive_symbols_and_spaces_allowed"
  ),
  "otp unavailable": localText(
    webAuth,
    "webAuthAccess:verification_codes_are_unavailable_try_again_later"
  ),
  "too many requests": localText(
    webCommon,
    "webCommon:shared_too_many_code_requests_try_again_later"
  ),
  "service unavailable": localText(
    webAuth,
    "webAuthAccess:verification_codes_are_unavailable_try_again_later"
  )
};

export function RegisterForm({
  initialMethod = "phone",
  initialInviteCode = "",
  redirect
}: {
  initialMethod?: "phone" | "email";
  initialInviteCode?: string;
  redirect?: string;
}) {
  const uiText = useWebText(webAuth);
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [method, setMethod] = useState(initialMethod);
  const flow = useAuthAccount();
  const [contact, setContact] = useState(() =>
    (initialMethod === "email" ? isEmail : isPhone)(flow.account)
      ? flow.account
      : ""
  );
  const [inviteOpen, setInviteOpen] = useState(Boolean(initialInviteCode));
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  const [blurred, setBlurred] = useState(false);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);
  const canInteract = useAuthReloadProtection(
    !registered &&
      Boolean(contact || code || password || inviteCode !== initialInviteCode),
    !registered && (loading || sending)
  );
  const [error, setError] = useState<WebNotice>("");
  const pendingRequest = useRef<AbortController | null>(null);
  useEffect(() => () => pendingRequest.current?.abort(), []);

  const router = useRouter();

  const identifier =
    method === "email" ? contact.trim().toLowerCase() : contact.trim();
  const contactValid =
    method === "email" ? isEmail(identifier) : isPhone(identifier);
  const timer = useCodeTimer(identifier);
  const { countdown } = timer;
  const codeValid = isAuthCode(code);
  const passwordValid = isRegisterPassword(password);
  const contactError =
    blurred && contact && !contactValid
      ? method === "email"
        ? localText(webAuth, "webAuthAccess:invalid_email_address")
        : localText(webAuth, "webAuthAccess:invalid_phone_number")
      : undefined;
  const canSendCode =
    contactValid && countdown === 0 && !sending && !loading && !registered;
  const canSubmit =
    (registered || (contactValid && codeValid && passwordValid)) &&
    !loading &&
    !sending;

  function translateError(value: unknown, fallback: WebNotice): WebNotice {
    if (value instanceof HttpError) {
      if (value.code === "invalid_invitation_code") {
        setInviteOpen(true);
        return localText(
          webAuth,
          "webAuthAccess:invalid_invitation_code_change_it_or_clear_it_and_try_again"
        );
      }
      const passwordMessage = passwordErrorMessage(value.code);
      if (passwordMessage) return passwordMessage;
    }
    const message = value instanceof Error ? value.message : "";
    if (
      (value instanceof HttpError &&
        ["user_already_exists", "phone_already_registered"].includes(
          value.code ?? ""
        )) ||
      (!(value instanceof HttpError && value.code) &&
        message.toLowerCase().trim() === "user already exists")
    )
      return localText(
        webAuth,
        "webAuthAccess:this_v0_is_already_registered_sign_in_instead",
        {
          v0: localText(
            webAuth,
            method === "email"
              ? "webAuthAccess:email"
              : "webAuthAccess:phone_number"
          )
        }
      );
    return translateAuthError(
      value instanceof Error ? value : "",
      {
        ...REGISTER_ERRORS
      },
      fallback
    );
  }

  function handleContactChange(nextContact: string) {
    if (nextContact === contact) return;
    const nextIdentifier =
      method === "email"
        ? nextContact.trim().toLowerCase()
        : nextContact.trim();
    setBlurred(false);
    setContact(nextContact);
    if (nextIdentifier !== identifier) {
      setCode("");
      timer.restore(nextIdentifier);
    }
    setError("");
  }

  function switchMethod(nextMethod: "phone" | "email") {
    if (method === nextMethod) return;
    setMethod(nextMethod);
    setContact("");
    setCode("");
    setBlurred(false);
    timer.restore("");
    setError("");
  }

  async function handleSendCode() {
    if (!canSendCode) return false;
    setError("");
    setSending(true);
    try {
      await api.auth.sendCode(identifier, "register");
      setCode("");
      timer.start();
      return true;
    } catch (cause: unknown) {
      setError(
        translateError(
          cause,
          localText(
            webAuth,
            "webAuthAccess:could_not_send_the_code_try_again_later"
          )
        )
      );
      return false;
    } finally {
      setSending(false);
    }
  }

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    if (!canInteract || !canSubmit) return;
    const controller = new AbortController();
    pendingRequest.current = controller;
    const { signal } = controller;
    setError("");
    setLoading(true);
    let accountCreated = registered;
    try {
      if (!accountCreated) {
        const auth = await api.auth.register(
          {
            ...(method === "email"
              ? { email: identifier }
              : { phone: identifier }),
            ...(inviteCode.trim() ? { invite_code: inviteCode.trim() } : {}),
            password: password,
            code
          },
          { signal }
        );
        if (signal.aborted) return;
        accountCreated = true;
        setRegistered(true);
        persistSession(auth);
      }
      await completeAuthentication(signal);
    } catch (cause: unknown) {
      if (signal.aborted) return;
      setError(
        accountCreated
          ? localText(
              webAuth,
              "webAuthAccess:registered_but_account_details_could_not_be_loaded_try_again"
            )
          : translateError(
              cause,
              localText(
                webAuth,
                "webAuthAccess:could_not_register_try_again_later"
              )
            )
      );
    } finally {
      if (!signal.aborted) setLoading(false);
      if (pendingRequest.current === controller) pendingRequest.current = null;
    }
  }

  return (
    <AuthShell>
      <button
        type="button"
        disabled={sending || loading}
        onClick={() => {
          if (!sending && !loading) router.back();
        }}
        className="mb-6 inline-flex items-center gap-2.5 rounded-sm text-sm text-foreground-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
      >
        <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.5} />
        {uiText("webAuthAccess:back")}
      </button>
      <h1 className="mb-5 text-[26px] leading-[1.35] font-bold tracking-tight sm:text-[28px] text-foreground">
        {uiText("webAuthAccess:create_account")}
      </h1>

      <Tabs
        value={method}
        onValueChange={(value) => switchMethod(value as typeof method)}
        activationMode="manual"
      >
        <TabsList
          className="mb-6 rounded-[15px] p-1"
          aria-label={uiText("webAuthAccess:registration_method")}
        >
          {(["phone", "email"] as const).map((value) => (
            <TabsTrigger
              className={authTabClass}
              key={value}
              value={value}
              disabled={sending || loading || registered}
            >
              {value === "phone"
                ? uiText("webAuthAccess:phone_register")
                : uiText("webAuthAccess:email_register")}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* 保留非激活面板，保证两个标签的 aria-controls 都有目标。 */}
        <TabsContent value={method === "phone" ? "email" : "phone"} />
        <TabsContent value={method}>
          {method === "email" && (
            <p className="mb-5 rounded-xl bg-primary/10 px-3 py-2.5 text-[13px] text-foreground">
              {uiText("webAuthAccess:phone_required")}
            </p>
          )}
          <form
            noValidate
            className="space-y-5"
            onSubmit={handleRegister}
            data-tsz-reload-pending={canInteract ? undefined : ""}
          >
            <FormField
              htmlFor="register-contact"
              label={
                method === "email"
                  ? uiText("webAuthAccess:email")
                  : uiText("webAuthAccess:phone_number_2")
              }
              error={uiText(contactError)}
            >
              <Input
                id="register-contact"
                onBlur={() => setBlurred(true)}
                type={method === "email" ? "email" : "tel"}
                inputMode={method === "email" ? "email" : "tel"}
                autoComplete={method === "email" ? "email" : "tel"}
                placeholder={
                  method === "email"
                    ? uiText("webAuthAccess:enter_your_email")
                    : uiText("webAuthAccess:enter_a_phone_number")
                }
                value={contact}
                disabled={!canInteract || sending || loading || registered}
                onChange={(event) => handleContactChange(event.target.value)}
                aria-invalid={Boolean(contactError)}
                aria-describedby={
                  contactError ? "register-contact-message" : undefined
                }
              />
            </FormField>

            <AuthCodeField
              id="register-code"
              identifier={identifier}
              value={code}
              countdown={countdown}
              sending={sending}
              readOnly={sending}
              disabled={!canInteract || loading || registered}
              canSend={canInteract && canSendCode}
              onSend={handleSendCode}
              onChange={setCode}
            />
            <NewPasswordField
              id="register-password"
              value={password}
              onChange={setPassword}
              disabled={!canInteract || loading || registered}
              locked={loading || registered}
            />
            <div>
              <button
                type="button"
                disabled={loading || registered}
                aria-expanded={inviteOpen}
                aria-controls="invite-field"
                className="text-sm text-foreground-muted hover:text-primary"
                onClick={() => setInviteOpen(!inviteOpen)}
              >
                <span aria-hidden className="text-primary">
                  {inviteOpen ? "− " : "＋ "}
                </span>
                {uiText("webAuthAccess:invitation_code_optional")}
              </button>
              <div id="invite-field" hidden={!inviteOpen} className="mt-2">
                <Input
                  id="register-invite"
                  aria-label={uiText("webAuthAccess:invitation_code_optional")}
                  value={inviteCode}
                  placeholder={uiText("webAuthAccess:enter_an_invitation_code")}
                  autoComplete="off"
                  disabled={!canInteract || loading || registered}
                  onChange={(event) => setInviteCode(event.target.value)}
                />
              </div>
            </div>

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
                ? registered
                  ? uiText("webAuthAccess:loading")
                  : uiText("webAuthAccess:creating_account")
                : registered
                  ? uiText("webAuthAccess:retry_loading")
                  : uiText("webAuthAccess:create_account")}
            </Button>

            <p className="pt-2 text-center text-sm text-foreground-muted">
              {uiText("webAuthAccess:already_have_an_account")}{" "}
              <button
                type="button"
                disabled={sending || loading}
                onClick={() => {
                  if (sending || loading) return;
                  flow.remember(identifier);
                  const params = new URLSearchParams();
                  if (redirect) params.set("redirect", redirect);
                  if (inviteCode.trim())
                    params.set("invite", inviteCode.trim());
                  const query = params.toString();
                  router.push(query ? `/login?${query}` : "/login");
                }}
                className="rounded-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                aria-label={uiText(
                  "webAuthAccess:already_have_an_account_sign_in"
                )}
              >
                {uiText("webAuthAccess:sign_in")}
              </button>
            </p>
          </form>
        </TabsContent>
      </Tabs>
    </AuthShell>
  );
}
