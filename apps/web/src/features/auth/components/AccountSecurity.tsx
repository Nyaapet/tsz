"use client";
import { DeletionLink, useAccountDeletion } from "./AccountDeletionStatus";
import { ArrowLeft, ChevronRight, LockKeyhole, Trash2 } from "@/icons";
import { useReloadProtection } from "@tsz/shared/recovery";
import { currentAccount } from "../learning-settings";
import { useUserStore } from "@/stores/user";
import { maskContact } from "@/lib/user";
import { ListSkeleton } from "@/features/shell/Loading";
import {
  passwordLengthError,
  WEB_PASSWORD_HINT as PASSWORD_HINT
} from "@/features/auth/shared";
import { localText, type WebNotice, type WebText } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webAuthSecurity as webAuth } from "@/i18n/messages/auth/security";

import { HttpError } from "@tsz/api-client";
import { isAuthCode, isEmail, isPhone, isRegisterPassword } from "@tsz/shared";
import type { ContactChannel, User } from "@tsz/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@nyaapet/ui/components";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, clearSession } from "@/lib/request";
import { AUTH_INPUT_CLASS, securityErrorMessage } from "../shared";
import { PasswordVisibilityIcon } from "./PasswordVisibilityIcon";

import { cn } from "@nyaapet/ui/lib/cn";
import {
  PageHeader,
  PageNotice,
  PageShell,
  buttonClass,
  primaryButtonClass,
  textButtonClass
} from "@/features/shell/Page";

const LABELS = {
  phone: localText(webAuth, "webAuthSecurity:phone_number"),
  email: localText(webAuth, "webAuthSecurity:email")
};
const BUTTON = primaryButtonClass;
const ROW =
  "flex w-full min-h-15 items-center gap-3 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-primary-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:min-h-18 sm:px-6 sm:text-base";
const ICON =
  "grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground-muted";
const ARROW = (
  <ChevronRight
    aria-hidden
    className="size-4 shrink-0 text-foreground-subtle"
  />
);
type Action = ContactAction | "password" | "email";
function SecurityOverview({
  user,
  onSelect
}: {
  user: User;
  onSelect: (action: Action) => void;
}) {
  const t = useWebText(webAuth);
  const deletion = useAccountDeletion(user.id);
  return (
    <>
      <h2 className="mb-3 text-lg font-semibold">
        {t("webAuthSecurity:login_methods")}
      </h2>
      <div className="glass divide-y divide-border/60 overflow-hidden rounded-3xl">
        {(["phone", "email"] as const).map((channel) => {
          const action = { channel, operation: "bind" } as const;
          const manage = channel === "email" && !!user.email;
          const label = manage
            ? t("webAuthSecurity:manage_email")
            : contactActionTitle(user, action, t);
          return (
            <button
              key={channel}
              className={ROW}
              type="button"
              aria-label={label}
              aria-describedby={user[channel] ? "bound-" + channel : undefined}
              onClick={() => onSelect(manage ? "email" : action)}
            >
              <span className={ICON}>
                <svg
                  aria-hidden
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                >
                  {channel === "phone" ? (
                    <>
                      <rect x="5" y="2" width="14" height="20" rx="3" />
                      <path d="M11 18h2" />
                    </>
                  ) : (
                    <>
                      <rect x="2" y="4" width="20" height="16" rx="3" />
                      <path d="m3 6 9 7 9-7" />
                    </>
                  )}
                </svg>
              </span>
              <span className="mr-auto">{t(LABELS[channel])}</span>
              <span
                id={"bound-" + channel}
                className={cn(
                  "max-w-[48%] break-all text-right text-xs font-normal sm:text-sm",
                  user[channel] ? "text-foreground-muted" : "text-primary"
                )}
              >
                {maskContact(user[channel]) || label}
              </span>
              {ARROW}
            </button>
          );
        })}
        <button
          type="button"
          className={ROW}
          aria-label={t("webAuthSecurity:change_password")}
          onClick={() => onSelect("password")}
        >
          <span className={ICON}>
            <LockKeyhole aria-hidden size={19} />
          </span>
          <span className="mr-auto">{t("webAuthSecurity:password")}</span>
          <span className="text-xs font-normal text-foreground-muted sm:text-sm">
            {t("webAuthSecurity:change_password")}
          </span>
          {ARROW}
        </button>
      </div>
      <p className="mt-3 text-sm text-foreground-muted">
        {t(
          "webAuthSecurity:manage_sign_in_methods_and_your_password_changes_require_signing_in_agai"
        )}
      </p>
      <h2 className="mt-7 mb-3 text-lg font-semibold">
        {t("webAuthSecurity:management")}
      </h2>
      {deletion.isFetching ? (
        <ListSkeleton rows={1}>{t("webAuthSecurity:loading_2")}</ListSkeleton>
      ) : deletion.isError || deletion.isPaused ? (
        <PageNotice tone="error">
          {t("webAuthSecurity:deletion_error")}{" "}
          <button
            className={textButtonClass}
            onClick={() => void deletion.refetch()}
          >
            {t("webAuthSecurity:reload")}
          </button>
        </PageNotice>
      ) : deletion.data ? (
        <DeletionLink at={deletion.data.at} />
      ) : (
        <Link
          className={cn(ROW, "glass rounded-3xl")}
          href="/account/delete"
          aria-label={t("webAuthSecurity:request_account_deletion")}
          aria-describedby="delete-delay"
        >
          <span className={ICON}>
            <Trash2 aria-hidden size={19} />
          </span>
          <span className="mr-auto">
            {t("webAuthSecurity:delete_account")}
            <span
              id="delete-delay"
              className="mt-1 block text-xs font-normal text-foreground-muted sm:text-sm"
            >
              {t(
                "webAuthSecurity:takes_effect_72_hours_after_applying_you_can_cancel_before_then"
              )}
            </span>
          </span>
          {ARROW}
        </Link>
      )}
    </>
  );
}
function SecurityError({ message }: { message: WebNotice }) {
  const text = useWebText(webAuth);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [message]);
  return (
    <p
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="text-sm text-danger outline-none"
    >
      {text(message)}
    </p>
  );
}

const CODE_BUTTON =
  "min-h-12 shrink-0 rounded-2xl bg-primary-muted px-3 sm:px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50";
type ContactAction = { channel: ContactChannel; operation: "bind" | "unbind" };

function contactActionTitle(
  user: User,
  action: ContactAction,
  uiText: WebText<typeof webAuth>
) {
  return uiText(
    action.operation === "unbind"
      ? "webCommon:unbind_contact"
      : user[action.channel]
        ? "webCommon:change_contact"
        : "webCommon:bind_contact",
    { channel: uiText(LABELS[action.channel]).toLowerCase() }
  );
}

function finishSecurityChange() {
  clearSession();
  window.location.replace("/login?security=success");
}

function handleSecurityError(error: unknown, clearProtection: () => void) {
  if (error instanceof HttpError && error.code === "invalid_token") {
    clearSession();
    clearProtection();
    window.location.replace("/login?session=expired");
  }
  return securityErrorMessage(error);
}

export function AccountSecurity() {
  const userId = useUserStore((state) => state.user?.id);
  return userId ? <SecurityForAccount key={userId} userId={userId} /> : null;
}

function SecurityForAccount({ userId }: { userId: string }) {
  const uiText = useWebText(webAuth);
  const [user, setUser] = useState<User | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [action, setAction] = useState<Action | null>(null);

  useEffect(() => {
    let alive = true;
    api.auth
      .me()
      .then(({ user }) => {
        if (!alive) return;
        if (user.id === userId) setUser(user);
        else setLoadError(true);
      })
      .catch(() => {
        if (alive) setLoadError(true);
      });
    return () => {
      alive = false;
    };
  }, [attempt, userId]);

  const view = useRef<HTMLDivElement>(null);
  const previousAction = useRef(action);
  useEffect(() => {
    if (previousAction.current === action) return;
    previousAction.current = action;
    view.current?.focus({ preventScroll: true });
    view.current?.scrollIntoView({ block: "start" });
  }, [action]);
  const title =
    action === "email"
      ? uiText("webAuthSecurity:manage_email")
      : action === "password"
        ? uiText("webAuthSecurity:change_password")
        : action && user
          ? contactActionTitle(user, action, uiText)
          : uiText("webAuthSecurity:account_security");

  return (
    <PageShell size="sm">
      <div
        ref={view}
        tabIndex={-1}
        className="scroll-mt-24 outline-none"
        aria-label={title}
        role="group"
      >
        {!action && (
          <PageHeader
            back={{
              href: "/account",
              label: uiText("webAuthSecurity:back_to_account")
            }}
            title={title}
          />
        )}
        {loadError ? (
          <PageNotice tone="error">
            {uiText("webAuthSecurity:could_not_load_your_profile")}
            <button
              type="button"
              className={textButtonClass}
              onClick={() => {
                setLoadError(false);
                setAttempt((v) => v + 1);
              }}
            >
              {uiText("webAuthSecurity:reload")}
            </button>
          </PageNotice>
        ) : !user ? (
          <div role="status">
            <ListSkeleton>{uiText("webAuthSecurity:loading_2")}</ListSkeleton>
          </div>
        ) : !action ? (
          <SecurityOverview user={user} onSelect={setAction} />
        ) : action === "email" ? (
          <>
            <ActionHeader title={title} onCancel={() => setAction(null)} />
            <div className="glass grid gap-4 rounded-3xl p-5 sm:p-7">
              <p className="break-all">{maskContact(user.email)}</p>
              <button
                type="button"
                className={BUTTON}
                onClick={() =>
                  setAction({ channel: "email", operation: "bind" })
                }
              >
                {contactActionTitle(
                  user,
                  { channel: "email", operation: "bind" },
                  uiText
                )}
              </button>
              <button
                type="button"
                className={cn(buttonClass, "text-danger")}
                disabled={!user.phone}
                aria-describedby={!user.phone ? "phone-first" : undefined}
                onClick={() =>
                  setAction({ channel: "email", operation: "unbind" })
                }
              >
                {contactActionTitle(
                  user,
                  { channel: "email", operation: "unbind" },
                  uiText
                )}
              </button>
              {!user.phone && (
                <p id="phone-first" className="text-sm text-foreground-muted">
                  {uiText("webAuthSecurity:phone_first")}
                </p>
              )}
            </div>
          </>
        ) : action === "password" ? (
          <ChangePasswordForm
            userId={userId}
            onCancel={() => setAction(null)}
          />
        ) : (
          <ContactForm
            user={user}
            action={action}
            onCancel={() => setAction(null)}
          />
        )}
      </div>
    </PageShell>
  );
}

function ActionHeader({
  title,
  onCancel,
  busy
}: {
  title: string;
  onCancel: () => void;
  busy?: boolean;
}) {
  const t = useWebText(webAuth);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="-ml-3 mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-foreground-muted hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 sm:mb-5"
      >
        <ArrowLeft size={16} aria-hidden />
        {t("webAuthSecurity:back_to_account_security")}
      </button>
      <PageHeader title={title} />
    </>
  );
}
function SignInNotice() {
  const t = useWebText(webAuth);
  return (
    <p className="flex items-center justify-center gap-1.5 text-center text-xs leading-5 text-foreground-muted sm:text-sm">
      <LockKeyhole className="size-4 shrink-0" aria-hidden />
      {t("webAuthSecurity:change_warning")}
    </p>
  );
}

const card = "glass rounded-[20px] p-5 sm:rounded-3xl sm:p-7";

export function ContactForm({
  user,
  action,
  onCancel,
  onSuccess = finishSecurityChange
}: {
  user: User;
  action: ContactAction;
  onCancel?: () => void;
  onSuccess?: () => void;
}) {
  const uiText = useWebText(webAuth);
  const [help, setHelp] = useState(false);
  const [contact, setContact] = useState("");
  const [verificationChannel, setVerificationChannel] =
    useState<ContactChannel>(user.phone ? "phone" : "email");
  const [verificationCode, setVerificationCode] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState({ old: false, new: false });
  const [resetCodes, setResetCodes] = useState(false);
  const [targetTouched, setTargetTouched] = useState(false);
  const [oldCountdown, setOldCountdown] = useState(0);
  const [newCountdown, setNewCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [error, setError] = useState<WebNotice>("");
  const clearProtection = useReloadProtection(
    "account-contact",
    busy
      ? "saving"
      : contact || verificationCode || code
        ? "transient"
        : "clean"
  );
  const unbind = action.operation === "unbind";
  const target = unbind
    ? user[action.channel]!
    : action.channel === "email"
      ? contact.trim().toLowerCase()
      : contact.trim();
  const targetValid =
    unbind ||
    ((action.channel === "email" ? isEmail(target) : isPhone(target)) &&
      target !== user[action.channel]);
  const targetError =
    targetTouched && !targetValid
      ? uiText(
          target === user[action.channel]
            ? "webAuthSecurity:different_contact"
            : "webAuthSecurity:invalid_contact",
          { v0: uiText(LABELS[action.channel]) }
        )
      : null;
  const title = contactActionTitle(user, action, uiText);
  const availableChannels = (["phone", "email"] as const).filter(
    (channel) => user[channel]
  );
  const codesValid =
    isAuthCode(verificationCode) && (unbind || isAuthCode(code));

  useEffect(() => {
    if (oldCountdown <= 0 && newCountdown <= 0) return;
    const timer = setTimeout(() => {
      setOldCountdown((v) => Math.max(0, v - 1));
      setNewCountdown((v) => Math.max(0, v - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [oldCountdown, newCountdown]);

  async function sendCode(kind: "old" | "new") {
    if (
      pending.current ||
      !targetValid ||
      (kind === "old" ? oldCountdown : newCountdown) > 0
    )
      return;
    const current = currentAccount(user.id);
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (kind === "old") {
        await api.auth.requestContactVerificationCode({
          operation: action.operation,
          contact: target,
          verification_channel: verificationChannel
        });
        if (!mounted.current || !current()) return;
        setVerificationCode("");
        setOldCountdown(60);
      } else {
        await api.auth.requestContactBindCode(target);
        if (!mounted.current || !current()) return;
        setCode("");
        setNewCountdown(60);
      }
      setSent((prev) => ({ ...prev, [kind]: true }));
      setResetCodes(false);
    } catch (e) {
      if (!mounted.current || !current()) return;
      setError(handleSecurityError(e, clearProtection));
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !targetValid || !codesValid) return;
    const current = currentAccount(user.id);
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const verification = {
        verification_channel: verificationChannel,
        verification_code: verificationCode
      };
      if (unbind)
        await api.auth.unbindContact({
          channel: action.channel,
          ...verification
        });
      else
        await api.auth.bindContact({ contact: target, code, ...verification });
      if (mounted.current && current()) {
        clearProtection();
        onSuccess();
      }
    } catch (e) {
      if (!mounted.current || !current()) return;
      setError(handleSecurityError(e, clearProtection));
      setVerificationCode("");
      setCode("");
      setSent({ old: false, new: false });
      setResetCodes(true);
      pending.current = false;
      setBusy(false);
    }
  }

  function codeField(kind: "old" | "new") {
    const current = kind === "old";
    const countdown = current ? oldCountdown : newCountdown;
    const channel = current ? verificationChannel : action.channel;
    const params = { v0: uiText(LABELS[channel]) };
    const id = "security-" + kind + "-code";
    return (
      <div className="space-y-2 text-sm">
        <label htmlFor={id} className="sr-only">
          {uiText(
            current
              ? "webAuthSecurity:verification_code_for_v0"
              : "webAuthSecurity:verification_code_for_new_v0",
            params
          )}
        </label>
        <div className="flex gap-2">
          <input
            id={id}
            className={cn(
              AUTH_INPUT_CLASS,
              "min-w-0 flex-1 rounded-2xl px-3 text-base sm:px-4"
            )}
            inputMode="numeric"
            autoComplete={current ? "one-time-code" : "off"}
            maxLength={6}
            placeholder={uiText("webAuthSecurity:enter_the_6_digit_code")}
            value={current ? verificationCode : code}
            onChange={(event) => {
              (current ? setVerificationCode : setCode)(event.target.value);
              setError("");
            }}
          />
          <button
            type="button"
            className={CODE_BUTTON}
            disabled={busy || !targetValid || countdown > 0}
            onClick={() => void sendCode(kind)}
            aria-label={
              countdown
                ? undefined
                : uiText(
                    current
                      ? "webAuthSecurity:send_a_code_to_your_bound_v0"
                      : "webAuthSecurity:send_a_code_to_your_new_v0",
                    params
                  )
            }
          >
            {countdown
              ? uiText("webAuthSecurity:resend_in_v0_s", { v0: countdown })
              : uiText("webAuthSecurity:get_code")}
          </button>
        </div>
        {sent[kind] && (
          <p role="status" className="break-all text-xs text-foreground-muted">
            {uiText("webAuthSecurity:sent_to", {
              v0: maskContact(current ? user[channel] : target)
            })}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      {onCancel && (
        <ActionHeader title={title} busy={busy} onCancel={onCancel} />
      )}
      <form
        noValidate
        onSubmit={submit}
        className={cn("space-y-5", onCancel && card)}
      >
        {unbind && (
          <p className="text-sm leading-6 text-foreground-muted">
            {uiText(
              "webAuthSecurity:verify_a_bound_contact_method_first_once_unbound_it_cannot_be_used_to_si"
            )}
          </p>
        )}
        <fieldset
          disabled={busy}
          className="min-w-0 space-y-5 disabled:opacity-60"
        >
          {unbind ? (
            <p className="break-all text-sm text-foreground-muted">
              {uiText("webAuthSecurity:to_unbind_v0", {
                v0: maskContact(target)
              })}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <label htmlFor="contact-target">
                  {uiText("webCommon:new_contact", {
                    channel: uiText(LABELS[action.channel]).toLowerCase()
                  })}
                </label>
              </div>
              <input
                id="contact-target"
                aria-invalid={!!targetError}
                aria-describedby={
                  targetError ? "contact-target-error" : undefined
                }
                onBlur={() => setTargetTouched(true)}
                className={cn(AUTH_INPUT_CLASS, "rounded-2xl px-4 text-base")}
                type={action.channel === "phone" ? "tel" : "email"}
                autoComplete={action.channel === "phone" ? "tel" : "email"}
                placeholder={
                  action.channel === "phone"
                    ? uiText("webAuthSecurity:enter_your_new_phone_number")
                    : uiText("webAuthSecurity:enter_your_new_email")
                }
                value={contact}
                onChange={(e) => {
                  const next = e.target.value;
                  const normalized =
                    action.channel === "email"
                      ? next.trim().toLowerCase()
                      : next.trim();
                  setContact(next);
                  if (normalized === target) return;
                  if (sent.old || sent.new || code || verificationCode)
                    setResetCodes(true);
                  setSent({ old: false, new: false });
                  setNewCountdown(0);
                  setCode("");
                  setVerificationCode("");
                  setError("");
                }}
                required
              />
              {targetError && (
                <p className="text-sm text-danger" id="contact-target-error">
                  {targetError}
                </p>
              )}
            </div>
          )}
          <div className="space-y-2 border-t border-border pt-5 text-sm">
            {!unbind && (
              <h2 className="text-base font-semibold">
                {uiText("webAuthSecurity:current_step")}
              </h2>
            )}
            {availableChannels.length === 1 ? (
              <p className="break-all text-sm text-foreground-muted">
                {uiText(LABELS[verificationChannel])}：
                {maskContact(user[verificationChannel])}
              </p>
            ) : (
              <>
                <label
                  htmlFor="security-verification-channel"
                  className="sr-only"
                >
                  {uiText("webAuthSecurity:verify_your_current_account")}
                </label>
                <Select
                  value={verificationChannel}
                  onValueChange={(value: ContactChannel) => {
                    setVerificationChannel(value);
                    setOldCountdown(0);
                    setSent((prev) => ({ ...prev, old: false }));
                    setVerificationCode("");
                    setError("");
                  }}
                  disabled={busy}
                >
                  <SelectTrigger
                    className="min-h-11 min-w-0 rounded-xl border-0 bg-transparent px-0 text-foreground-muted [&>span:first-child]:min-w-0 [&>span:first-child]:whitespace-normal [&>span:first-child]:[overflow-wrap:anywhere]"
                    id="security-verification-channel"
                  >
                    <SelectValue />
                    <span aria-hidden className="ml-auto shrink-0 text-primary">
                      {uiText("webAuthSecurity:switch_channel")}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {availableChannels.map((channel) => (
                      <SelectItem
                        key={channel}
                        value={channel}
                        className="[overflow-wrap:anywhere]"
                      >
                        {uiText(LABELS[channel])}：{maskContact(user[channel])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}
            {codeField("old")}
          </div>
          {!unbind && (
            <div className="space-y-2 border-t border-border pt-5 text-sm">
              <h2 className="text-base font-semibold">
                {uiText("webAuthSecurity:new_step", {
                  v0: uiText(LABELS[action.channel])
                })}
              </h2>
              {targetValid && (
                <p className="break-all text-sm text-foreground-muted">
                  {maskContact(target)}
                </p>
              )}
              {codeField("new")}
            </div>
          )}
          {resetCodes && (
            <p role="status" className="text-sm text-foreground-muted">
              {uiText(
                unbind
                  ? "webAuthSecurity:code_reset"
                  : "webAuthSecurity:codes_reset"
              )}
            </p>
          )}
          {error && <SecurityError message={error} />}
          <div className="grid gap-3">
            {onCancel && <SignInNotice />}
            <button
              type="submit"
              className={cn(BUTTON, "flex-1")}
              disabled={!targetValid || !codesValid}
            >
              {uiText("webAuthSecurity:confirm_v0", { v0: title })}
            </button>
          </div>
        </fieldset>
        {busy && (
          <p role="status" className="text-sm text-foreground-subtle">
            {uiText("webAuthSecurity:processing_please_wait")}
          </p>
        )}
      </form>
      <button
        type="button"
        className="mt-2 min-h-11 w-full rounded-xl text-sm font-medium text-primary focus-visible:outline-2"
        aria-expanded={help}
        onClick={() => setHelp(!help)}
      >
        {uiText("webAuthSecurity:code_help")}
      </button>
      {help && (
        <p className="text-sm leading-6 text-foreground-muted">
          {availableChannels.length > 1 &&
            uiText("webAuthSecurity:select_other")}
          {uiText(
            "webAuthSecurity:each_code_can_be_used_once_self_service_changes_are_unavailable_if_you_c"
          )}
        </p>
      )}
    </>
  );
}

function SecurityPasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  disabled,
  invalid = false,
  describedBy,
  help,
  onBlur
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  placeholder: string;
  disabled: boolean;
  invalid?: boolean;
  describedBy?: string;
  help?: React.ReactNode;
  onBlur?: () => void;
}) {
  const uiText = useWebText(webAuth);
  const [visible, setVisible] = useState(false);
  const shown = visible && !disabled;
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = inputRef.current?.form;
    const hide = () => setVisible(false);
    form?.addEventListener("submit", hide);
    return () => form?.removeEventListener("submit", hide);
  }, []);

  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-medium text-foreground">
          {label}
        </label>
        {help}
      </div>
      <div className="relative">
        <input
          id={id}
          className={cn(AUTH_INPUT_CLASS, "rounded-2xl pl-4 pr-14 text-base")}
          ref={inputRef}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onBlur={onBlur}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible((shown) => !shown)}
          className="absolute right-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-foreground-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
          aria-label={uiText(
            shown ? "webCommon:hide_field" : "webCommon:show_field",
            {
              label
            }
          )}
        >
          <PasswordVisibilityIcon visible={shown} />
        </button>
      </div>
    </div>
  );
}

function ChangePasswordForm({
  userId,
  onCancel
}: {
  userId: string;
  onCancel: () => void;
}) {
  const uiText = useWebText(webAuth);
  const [help, setHelp] = useState(false);
  const [wrongCurrent, setWrongCurrent] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<WebNotice>("");
  const clearProtection = useReloadProtection(
    "account-password",
    busy
      ? "saving"
      : currentPassword || newPassword || confirmation
        ? "transient"
        : "clean"
  );
  const newPasswordError = newPassword
    ? passwordLengthError(newPassword)
    : null;
  const [confirmationTouched, setConfirmationTouched] = useState(false);
  const confirmationError =
    confirmationTouched && !!confirmation && confirmation !== newPassword;
  const valid =
    currentPassword.length > 0 &&
    isRegisterPassword(newPassword) &&
    newPassword === confirmation;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || pending.current) return;
    const current = currentAccount(userId);
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await api.auth.changePassword({
        current_password: currentPassword,
        new_password: newPassword
      });
      if (!current()) return;
      clearProtection();
      finishSecurityChange();
    } catch (e) {
      if (!current()) return;
      setWrongCurrent(
        e instanceof HttpError && e.code === "invalid_credentials"
      );
      setError(handleSecurityError(e, clearProtection));
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <ActionHeader
        title={uiText("webAuthSecurity:change_password")}
        onCancel={onCancel}
        busy={busy}
      />
      <form className={card} onSubmit={submit}>
        <fieldset
          disabled={busy}
          className="min-w-0 space-y-5 disabled:opacity-60"
        >
          <SecurityPasswordField
            id="security-current-password"
            label={uiText("webAuthSecurity:current_password")}
            value={currentPassword}
            help={
              <button
                className="min-h-11 text-sm text-primary"
                type="button"
                aria-expanded={help}
                onClick={() => setHelp(!help)}
              >
                {uiText("webAuthSecurity:password_help")}
              </button>
            }
            invalid={wrongCurrent && !!error}
            describedBy={
              wrongCurrent && error ? "current-password-error" : undefined
            }
            onChange={(value) => {
              setCurrentPassword(value);
              if (wrongCurrent) {
                setWrongCurrent(false);
                setError("");
              }
            }}
            autoComplete="current-password"
            placeholder={uiText("webAuthSecurity:enter_your_current_password")}
            disabled={busy}
          />
          {wrongCurrent && error && (
            <div id="current-password-error">
              <SecurityError message={error} />
            </div>
          )}
          {help && (
            <p className="text-sm leading-5 text-foreground-muted">
              {uiText(
                "webAuthSecurity:forgot_your_current_password_sign_out_and_use_forgot_password_on_the_sig"
              )}
            </p>
          )}
          <div className="border-t border-border pt-5">
            <SecurityPasswordField
              id="security-new-password"
              label={uiText("webAuthSecurity:new_password")}
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              placeholder={uiText("webAuthSecurity:enter_a_new_password")}
              disabled={busy}
              invalid={!!newPasswordError}
              describedBy="security-new-password-message"
            />
            <p
              id="security-new-password-message"
              className={cn(
                "mt-3 ml-4 text-xs",
                newPasswordError ? "text-danger" : "text-foreground-muted"
              )}
            >
              {uiText(newPasswordError ?? PASSWORD_HINT)}
            </p>
          </div>
          <div>
            <SecurityPasswordField
              id="security-confirm-password"
              label={uiText("webAuthSecurity:confirm_new_password")}
              value={confirmation}
              onChange={setConfirmation}
              onBlur={() => setConfirmationTouched(true)}
              autoComplete="new-password"
              placeholder={uiText(
                "webAuthSecurity:enter_the_new_password_again"
              )}
              disabled={busy}
              invalid={confirmationError}
              describedBy={
                confirmationError
                  ? "security-confirm-password-message"
                  : undefined
              }
            />
            {confirmationError && (
              <p
                id="security-confirm-password-message"
                className="mt-3 ml-4 text-xs text-danger"
              >
                {uiText("webAuthSecurity:the_passwords_do_not_match")}
              </p>
            )}
          </div>
          {!wrongCurrent && error && <SecurityError message={error} />}
          <div className="grid gap-3">
            <SignInNotice />
            <button
              type="submit"
              className={cn(BUTTON, "flex-1")}
              disabled={!valid}
            >
              {busy
                ? uiText("webAuthSecurity:changing")
                : uiText("webAuthSecurity:change_password_2")}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
