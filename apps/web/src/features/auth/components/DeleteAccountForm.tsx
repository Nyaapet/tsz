"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import {
  lookupWebNotice,
  webErrorText,
  localText,
  type WebNotice
} from "@/i18n/catalog";
import { useWebLocale, useWebText } from "@/i18n/client";

import { webAuthSecurity as webAuth } from "@/i18n/messages/auth/security";

import { Button } from "@nyaapet/ui/components";
import type {
  AccountDeletionChannel,
  AccountDeletionState,
  CreateAccountDeletionRequest
} from "@tsz/types";
import { HttpError, RequestTimeoutError } from "@tsz/api-client";
import { isAuthCode, randomUuid, formatCoins } from "@tsz/shared";
import { useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type FormEvent
} from "react";
import { useSearchParams } from "next/navigation";
import { phoneBindingPath } from "@tsz/shared/auth";
import { currentAccount } from "../learning-settings";
import { maskContact } from "@/lib/user";
import { modalInDocument, showModal } from "@/lib/show-modal";
import { api, clearSession } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { AUTH_INPUT_CLASS } from "../shared";
import { cn } from "@nyaapet/ui/lib/cn";

import { PageHeader, PageShell } from "@/features/shell/Page";

const summaryClass =
  "mt-4 grid gap-3 rounded-2xl bg-muted p-4 text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-3 [&_dt]:shrink-0 [&_dt]:text-foreground-muted [&_dd]:text-right [&_dd]:font-medium [&_dd]:[overflow-wrap:anywhere]";
const CODE_COUNTDOWN = 60;

const CHANNEL_LABEL: Record<AccountDeletionChannel, WebNotice> = {
  phone: localText(webAuth, "webAuthSecurity:phone"),
  email: localText(webAuth, "webAuthSecurity:email")
};

const ERROR_BY_CODE: Record<string, WebNotice> = {
  account_deletion_unsettled_audio: localText(
    webAuth,
    "webAuthSecurity:word_list_audio_is_still_being_generated_or_refunded_wait_until_processi"
  ),
  account_deletion_balance_changed: localText(
    webAuth,
    "webAuthSecurity:your_balance_has_changed_check_the_latest_amount_and_agree_again"
  ),
  account_deletion_consent_outdated: localText(
    webAuth,
    "webAuthSecurity:the_deletion_declaration_has_changed_read_and_agree_again"
  ),
  account_deletion_pending: localText(
    webAuth,
    "webAuthSecurity:you_already_have_a_pending_deletion_request_check_its_status"
  ),
  account_deletion_expired: localText(
    webAuth,
    "webAuthSecurity:deletion_has_taken_effect_and_can_no_longer_be_cancelled"
  ),
  account_deletion_consent_required: localText(
    webAuth,
    "webAuthSecurity:confirm_the_deletion_rules_and_balance_waiver"
  ),
  invalid_account_deletion_code: localText(
    webAuth,
    "webAuthSecurity:the_code_is_incorrect_expired_or_already_used_request_a_new_one"
  ),
  account_deletion_channel_unavailable: localText(
    webAuth,
    "webAuthSecurity:this_verification_method_is_not_bound_to_your_account_choose_another"
  ),
  otp_rate_limited: localText(
    webAuth,
    "webAuthSecurity:too_many_code_requests_try_again_later_2"
  ),
  otp_unavailable: localText(
    webAuth,
    "webAuthSecurity:verification_codes_are_unavailable_try_again_later_2"
  ),
  invalid_json: localText(
    webAuth,
    "webAuthSecurity:invalid_request_reload_and_try_again"
  ),
  invalid_request_body: localText(
    webAuth,
    "webAuthSecurity:some_information_is_missing_check_and_try_again"
  ),
  internal_error: localText(
    webAuth,
    "webAuthSecurity:the_service_is_unavailable_try_again_later"
  )
};

function accountDeletionError(error: unknown): WebNotice {
  if (error instanceof RequestTimeoutError) return webErrorText(error, "");
  if (!(error instanceof HttpError))
    return localText(
      webAuth,
      "webAuthSecurity:network_error_the_result_is_unconfirmed_reload_to_check_the_status_first"
    );
  if (error.status === 404)
    return localText(
      webAuth,
      "webAuthSecurity:account_deletion_requests_are_unavailable_try_again_later"
    );
  const mapped = lookupWebNotice(ERROR_BY_CODE, error.code);
  if (mapped) return mapped;
  if (error.status === 400 || error.status === 422) {
    return localText(
      webAuth,
      "webAuthSecurity:invalid_submission_check_and_try_again"
    );
  }
  if (error.status === 500)
    return localText(
      webAuth,
      "webAuthSecurity:the_service_is_unavailable_try_again_later"
    );
  return localText(
    webAuth,
    "webAuthSecurity:the_action_failed_try_again_later"
  );
}

function CancelDeletion({
  busy,
  onConfirm
}: {
  busy: boolean;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useWebText(webAuth);
  return (
    <>
      <Button
        className="min-h-12 w-full"
        disabled={busy}
        onClick={() => {
          if (ref.current) void showModal(ref.current);
        }}
      >
        {t(
          busy
            ? "webAuthSecurity:cancelling"
            : "webAuthSecurity:cancel_deletion_request"
        )}
      </Button>
      {modalInDocument(
        <dialog
          ref={ref}
          aria-labelledby="cancel-title"
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-surface p-6 text-foreground shadow-float backdrop:bg-black/30"
        >
          <h2 id="cancel-title" className="text-xl font-semibold">
            {t("webAuthSecurity:undo_title")}
          </h2>
          <p className="mt-3 text-sm leading-6 text-foreground-muted">
            {t("webAuthSecurity:undo_help")}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="min-h-12"
              onClick={() => ref.current?.close()}
            >
              {t("webAuthSecurity:cancel")}
            </Button>
            <Button
              className="min-h-12"
              onClick={() => {
                ref.current?.close();
                onConfirm();
              }}
            >
              {t("webAuthSecurity:undo_confirm")}
            </Button>
          </div>
        </dialog>
      )}
    </>
  );
}
function RemainingTime({ duration }: { duration: number }) {
  const text = useWebText(webAuth);
  const [seconds, setSeconds] = useState(() => Math.ceil(duration / 1000));
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      setSeconds(
        Math.max(0, Math.ceil((duration - (performance.now() - start)) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [duration]);
  return (
    <p
      className="text-center text-3xl font-semibold tabular-nums text-primary sm:text-4xl"
      role="timer"
    >
      <span aria-hidden>
        {[
          Math.floor(seconds / 3600),
          Math.floor(seconds / 60) % 60,
          seconds % 60
        ]
          .map((v) => String(v).padStart(2, "0"))
          .join(" : ")}
      </span>
      <span className="sr-only">
        {text("webAuthSecurity:remaining_time", {
          v0: Math.floor(seconds / 3600),
          v1: Math.floor(seconds / 60) % 60,
          v2: seconds % 60
        })}
      </span>
    </p>
  );
}

export function DeleteAccountForm() {
  const user = useUserStore((state) => state.user);
  return <AccountDeletionForm key={user?.id ?? "anonymous"} />;
}

function AccountDeletionForm() {
  const client = useQueryClient();
  const locale = useWebLocale();
  const uiText = useWebText(webAuth);
  const user = useUserStore((state) => state.user);
  const current = currentAccount(user?.id ?? "");
  const params = useSearchParams();
  const back = !user?.phone
    ? {
        href: phoneBindingPath(params.get("redirect")),
        label: uiText("webAuthSecurity:back_to_binding")
      }
    : {
        href: "/account/security",
        label: uiText("webAuthSecurity:back_to_account_security")
      };
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogWasOpen = useRef(false);

  const channels = useMemo<AccountDeletionChannel[]>(() => {
    const available: AccountDeletionChannel[] = [];
    if (user?.phone) available.push("phone");
    if (user?.email) available.push("email");
    return available;
  }, [user?.phone, user?.email]);

  const [selectedChannel, setSelectedChannel] =
    useState<AccountDeletionChannel>("phone");
  const [code, setCode] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [codeRequested, setCodeRequested] = useState(false);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState<WebNotice>("");
  const [error, setError] = useState<WebNotice>("");
  const [deletionState, setDeletionState] =
    useState<AccountDeletionState | null>(null);
  const [deadlineReached, setDeadlineReached] =
    useState<AccountDeletionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [consentChecked, setConsentChecked] = useState(false);
  const clearProtection = useReloadProtection(
    "account-deletion",
    deleting || sending ? "saving" : code ? "transient" : "clean"
  );
  const intentRef = useRef<{ value: string; key: string } | null>(null);
  useEffect(() => {
    let active = true;
    api.auth
      .accountDeletion()
      .then((value) => {
        if (active) {
          setDeletionState(value);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(accountDeletionError(cause));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function reloadState() {
    const value = await api.auth.accountDeletion();
    setDeletionState(value);
    return value;
  }
  function changedDeletion() {
    void client.invalidateQueries({ queryKey: ["account-deletion", user?.id] });
    void client.invalidateQueries({
      queryKey: ["coins", "user", user?.id, "wallet"]
    });
  }

  function resetProof() {
    intentRef.current = null;
    setCode("");
    setCodeRequested(false);
    setConsentChecked(false);
    setConfirmOpen(false);
  }

  function reportCancelled() {
    resetProof();
    changedDeletion();
    setError("");
    setMessage(
      localText(
        webAuth,
        "webAuthSecurity:deletion_request_cancelled_your_balance_is_unchanged"
      )
    );
  }

  // 同一页面只在未提交时核对，离开或开始写入后忽略旧回读。
  const recheck = useEffectEvent(async (valid: () => boolean) => {
    if (deleting || sending || !deletionState) return;
    try {
      const latest = await api.auth.accountDeletion();
      if (!valid()) return;
      const previous = deletionState.request;
      const request = latest.request;
      setDeletionState(latest);
      if (
        previous?.status === "pending" &&
        request?.id === previous.id &&
        request.status === "cancelled"
      ) {
        reportCancelled();
      } else if (
        previous?.id !== request?.id ||
        previous?.status !== request?.status
      ) {
        resetProof();
        changedDeletion();
        setError("");
        setMessage("");
      } else if (
        latest.coin_balance !== deletionState.coin_balance ||
        latest.consent_version !== deletionState.consent_version ||
        latest.consent_text !== deletionState.consent_text
      ) {
        intentRef.current = null;
        setConsentChecked(false);
        setConfirmOpen(false);
        setError(
          localText(
            webAuth,
            "webAuthSecurity:your_balance_or_deletion_declaration_has_changed_check_the_latest_detail"
          )
        );
      } else if (request?.status === "pending") setError("");
    } catch (cause) {
      if (valid()) handleRequestError(cause);
    }
  });
  useEffect(() => {
    if (!deletionState || deleting || sending) return;
    let active = true;
    let version = 0;
    function check() {
      const seq = ++version;
      void recheck(() => active && version === seq);
    }
    function visible() {
      if (document.visibilityState === "visible") check();
    }
    if (deadlineReached === deletionState) check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [deletionState, deleting, sending, deadlineReached]);

  // 只在取得新的服务端时间后重设计时器。撤销和回读期间仍按原截止时间等待。
  useEffect(() => {
    if (deletionState?.request?.status !== "pending") return;
    const remaining =
      Date.parse(deletionState.request.effective_at) -
      Date.parse(deletionState.server_time);
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setDeadlineReached(deletionState);
      setError("");
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [deletionState]);

  async function cancelDeletion() {
    if (deletionState?.request?.status !== "pending" || deleting) return;
    const id = deletionState.request.id;
    setDeleting(true);
    setError("");
    try {
      const request = await api.auth.cancelAccountDeletion(id);
      if (!current()) return;
      if (request.id !== id || request.status !== "cancelled")
        throw new Error("unconfirmed cancellation");
      setDeletionState({ ...deletionState, request });
      reportCancelled();
    } catch (cause) {
      if (!current()) return;
      if (cause instanceof HttpError && cause.code === "invalid_token") {
        expireSession();
        return;
      }
      try {
        const latest = await reloadState();
        if (
          latest.request?.id === id &&
          latest.request.status === "cancelled"
        ) {
          reportCancelled();
          return;
        }
        if (latest.request?.id !== id) {
          resetProof();
          changedDeletion();
          setError(localText(webAuth, "webAuthSecurity:request_changed"));
          return;
        }
        handleRequestError(cause);
      } catch (readError) {
        handleRequestError(readError);
      }
    } finally {
      setDeleting(false);
    }
  }

  const channel: AccountDeletionChannel = channels.includes(selectedChannel)
    ? selectedChannel
    : (channels[0] ?? "phone");
  const canSendCode = countdown === 0 && !sending && !deleting;
  const canContinue =
    codeRequested && isAuthCode(code) && !sending && !deleting;

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(
      () => setCountdown((current) => current - 1),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (confirmOpen) {
      dialogRef.current?.focus();
    } else if (dialogWasOpen.current) {
      document.getElementById("continue-account-deletion")?.focus();
    }
    dialogWasOpen.current = confirmOpen;
  }, [confirmOpen]);

  function expireSession() {
    if (!current()) return;
    clearProtection();
    clearSession();
    window.location.replace("/login?session=expired");
  }

  function handleRequestError(cause: unknown) {
    if (cause instanceof HttpError && cause.code === "invalid_token") {
      expireSession();
      return;
    }
    setError(accountDeletionError(cause));
  }

  function switchChannel(next: AccountDeletionChannel) {
    if (next === channel || sending || deleting) return;
    setSelectedChannel(next);
    setCode("");
    setCountdown(0);
    setCodeRequested(false);
    setMessage("");
    setError("");
  }

  async function requestCode() {
    if (!canSendCode) return;
    setSending(true);
    setMessage("");
    setError("");
    try {
      await api.auth.requestDeletionCode({ channel });
      setCodeRequested(true);
      setCountdown(CODE_COUNTDOWN);
      setMessage(
        localText(webAuth, "webAuthSecurity:sent_to", {
          v0: maskContact(user?.[channel])
        })
      );
    } catch (cause: unknown) {
      handleRequestError(cause);
    } finally {
      setSending(false);
    }
  }

  function continueDeletion(event: FormEvent) {
    event.preventDefault();
    if (!canContinue) return;
    setError("");
    setConsentChecked(false);
    setConfirmOpen(true);
  }

  async function confirmDeletion() {
    if (deleting || !canContinue || !deletionState || !consentChecked) return;
    setDeleting(true);
    setError("");
    const intent = {
      channel,
      expected_coin_balance: deletionState.coin_balance,
      waive_balance: deletionState.coin_balance !== "0",
      confirm_deletion: true,
      consent_version: deletionState.consent_version
    };
    const value = JSON.stringify(intent);
    if (intentRef.current?.value !== value)
      intentRef.current = { value, key: randomUuid() };
    const input: CreateAccountDeletionRequest = {
      ...intent,
      code,
      idempotency_key: intentRef.current.key
    };
    try {
      const request = await api.auth.requestAccountDeletion(input);
      if (!current()) return;
      changedDeletion();
      setConfirmOpen(false);
      if (request.status === "pending") {
        // 幂等重放也返回原申请时间，不能用它代表当前服务器时间。
        resetProof();
        setLoading(true);
        try {
          const latest = await reloadState();
          if (latest.request?.id !== request.id) {
            setError(localText(webAuth, "webAuthSecurity:request_changed"));
          } else if (latest.request.status === "cancelled") {
            reportCancelled();
          }
        } catch (readError) {
          setDeletionState(null);
          handleRequestError(readError);
        } finally {
          setLoading(false);
        }
      } else {
        setDeletionState({ ...deletionState, request });
        // A replay can return a historical request cancelled in another tab.
        intentRef.current = null;
        setCode("");
        setCodeRequested(false);
        setConsentChecked(false);
        setMessage(
          request.status === "cancelled"
            ? localText(
                webAuth,
                "webAuthSecurity:this_deletion_request_was_cancelled_request_a_new_code_and_agree_again_t"
              )
            : localText(
                webAuth,
                "webAuthSecurity:this_deletion_request_has_ended_reload_your_account_status"
              )
        );
      }
    } catch (cause: unknown) {
      if (!current()) return;
      if (cause instanceof HttpError && cause.code === "invalid_token") {
        expireSession();
        return;
      }
      setError(accountDeletionError(cause));
      // Recover an uncertain response from persisted state, never from a guessed success.
      try {
        const restored = await reloadState();
        // A cancelled GET result may belong to an older intent. Only replaying
        // this exact key can establish that our own uncertain request ended.
        if (restored.request?.status === "pending") {
          changedDeletion();
          resetProof();
          setError("");
        }
        const consentChanged =
          restored.coin_balance !== deletionState.coin_balance ||
          restored.consent_version !== deletionState.consent_version ||
          restored.consent_text !== deletionState.consent_text;
        if (
          consentChanged ||
          (cause instanceof HttpError &&
            [
              "account_deletion_balance_changed",
              "account_deletion_consent_outdated"
            ].includes(cause.code ?? ""))
        ) {
          setError(
            localText(
              webAuth,
              "webAuthSecurity:your_balance_or_deletion_declaration_has_changed_check_the_latest_detail"
            )
          );
          setConsentChecked(false);
          intentRef.current = null;
          setConfirmOpen(false);
        }
      } catch {
        /* Keep the error and the same intent key for a safe retry. */
      }
    } finally {
      setDeleting(false);
    }
  }

  const checkingDeadline =
    deletionState !== null && deadlineReached === deletionState;
  const pastDeadline =
    deletionState?.request?.status === "pending" &&
    Date.parse(deletionState.request.effective_at) <=
      Date.parse(deletionState.server_time);
  if (loading || !deletionState || checkingDeadline || pastDeadline) {
    return (
      <PageShell size="sm">
        <PageHeader
          back={back}
          title={uiText("webAuthSecurity:delete_account")}
        />
        {loading || (checkingDeadline && !error) ? (
          <p role="status" className="text-sm text-foreground-muted">
            {uiText("webAuthSecurity:loading_deletion_status")}
          </p>
        ) : (
          <>
            <p role="alert" className="text-sm text-danger">
              {error
                ? uiText(error)
                : uiText("webAuthSecurity:request_changed")}
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                setLoading(true);
                setError("");
                reloadState()
                  .then(changedDeletion)
                  .catch(handleRequestError)
                  .finally(() => setLoading(false));
              }}
            >
              {uiText("webAuthSecurity:reload")}
            </Button>
          </>
        )}
      </PageShell>
    );
  }
  if (deletionState.request?.status === "pending") {
    const request = deletionState.request;
    return (
      <PageShell size="sm">
        <PageHeader
          back={back}
          title={uiText("webAuthSecurity:account_deletion_pending")}
        />
        <div className="glass rounded-[20px] p-5 text-sm leading-6 sm:rounded-3xl sm:p-7">
          <RemainingTime
            key={request.id + deletionState.server_time}
            duration={
              Date.parse(request.effective_at) -
              Date.parse(deletionState.server_time)
            }
          />
          <p className="mt-1 text-center text-foreground-muted">
            {uiText("webAuthSecurity:until_deletion")}
          </p>
          <dl className={summaryClass}>
            <div>
              <dt>{uiText("webAuthSecurity:effective")}</dt>
              <dd>
                <time dateTime={request.effective_at}>
                  {new Date(request.effective_at).toLocaleString(locale, {
                    timeZoneName: "short"
                  })}
                </time>
              </dd>
            </div>
            <div>
              <dt>{uiText("webAuthSecurity:balance_confirmed")}</dt>
              <dd>{formatCoins(request.confirmed_balance)}</dd>
            </div>
            <div>
              <dt>{uiText("webAuthSecurity:wallet")}</dt>
              <dd>{uiText("webAuthSecurity:frozen")}</dd>
            </div>
          </dl>
          <p className="mt-4">{uiText("webAuthSecurity:deadline_notice")}</p>
          <p className="mt-2 text-foreground-muted">
            {uiText(
              "webAuthSecurity:once_deletion_takes_effect_the_account_cannot_be_used_remaining_expire_a"
            )}
          </p>
          {error && (
            <p role="alert" className="mt-3 text-danger">
              {uiText(error)}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {error && (
              <Button
                variant="outline"
                disabled={deleting}
                onClick={() => {
                  setDeleting(true);
                  setError("");
                  void reloadState()
                    .then(changedDeletion)
                    .catch(handleRequestError)
                    .finally(() => setDeleting(false));
                }}
              >
                {uiText("webAuthSecurity:reload")}
              </Button>
            )}
            <CancelDeletion
              key={request.id}
              busy={deleting}
              onConfirm={cancelDeletion}
            />
          </div>
        </div>
      </PageShell>
    );
  }

  if (channels.length === 0) {
    return (
      <PageShell size="sm">
        <PageHeader
          back={back}
          title={uiText("webAuthSecurity:cannot_delete_account")}
          description={uiText(
            "webAuthSecurity:no_phone_number_or_email_is_bound_to_this_account_contact_support_first"
          )}
        />
      </PageShell>
    );
  }

  return (
    <>
      <PageShell size="sm">
        <div
          data-testid="account-deletion-content"
          inert={confirmOpen}
          aria-hidden={confirmOpen || undefined}
        >
          <PageHeader
            back={back}
            title={uiText("webAuthSecurity:delete_account")}
          />
          <section
            aria-labelledby="deletion-warning-title"
            className="glass rounded-[20px] p-5 sm:rounded-3xl sm:p-7"
          >
            <h2 id="deletion-warning-title" className="text-lg font-semibold">
              {uiText("webAuthSecurity:before_deleting_your_account")}
            </h2>
            <dl className={summaryClass}>
              <div>
                <dt>{uiText("webAuthSecurity:wait")}</dt>
                <dd>{uiText("webAuthSecurity:grace")}</dd>
              </div>
              <div>
                <dt>{uiText("webAuthSecurity:wallet")}</dt>
                <dd>{uiText("webAuthSecurity:during_wait")}</dd>
              </div>
              <div>
                <dt>{uiText("webAuthSecurity:current_balance")}</dt>
                <dd>{formatCoins(deletionState.coin_balance)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-sm leading-6 text-danger">
              {uiText("webAuthSecurity:consequences")}
            </p>
          </section>
          <form
            className="glass mt-4 space-y-4 rounded-[20px] p-5 sm:rounded-3xl sm:p-7"
            onSubmit={continueDeletion}
          >
            <fieldset disabled={sending || deleting} className="min-w-0">
              <legend className="text-lg font-semibold">
                {uiText("webAuthSecurity:verify_identity")}
              </legend>
              <div className="mb-2 flex min-h-11 items-center justify-between gap-2 text-sm">
                <span
                  className="break-all text-foreground-muted"
                  aria-live="polite"
                >
                  {uiText(CHANNEL_LABEL[channel])}{" "}
                  {maskContact(user?.[channel])}
                </span>
                {channels.length > 1 && (
                  <button
                    type="button"
                    className="min-h-11 shrink-0 text-sm font-medium text-primary hover:underline focus-visible:outline-2"
                    onClick={() =>
                      switchChannel(channel === "phone" ? "email" : "phone")
                    }
                  >
                    {uiText("webAuthSecurity:switch_channel")}
                  </button>
                )}
              </div>
              <label htmlFor="account-deletion-code" className="sr-only">
                {uiText("webAuthSecurity:verification_code")}
              </label>
              <div className="flex gap-2">
                <input
                  id="account-deletion-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder={uiText(
                    "webAuthSecurity:6_digit_verification_code"
                  )}
                  value={code}

                  disabled={sending || deleting}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, ""))
                  }
                  className={cn(
                    AUTH_INPUT_CLASS,
                    "min-w-0 flex-1 rounded-2xl px-3 text-base"
                  )}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 shrink-0 rounded-2xl border-0 bg-primary-muted px-3 text-primary"
                  onClick={requestCode}
                  disabled={!canSendCode}
                >
                  {sending
                    ? uiText("webAuthSecurity:sending_2")
                    : countdown > 0
                      ? uiText("webAuthSecurity:resend_in_v0_seconds", {
                          v0: countdown
                        })
                      : codeRequested
                        ? uiText("webAuthSecurity:resend")
                        : uiText("webAuthSecurity:get_code")}
                </Button>
              </div>
            </fieldset>
            {message && (
              <p role="status" className="text-sm text-success">
                {uiText(message)}
              </p>
            )}
            {error && !confirmOpen && (
              <p role="alert" className="text-sm text-danger">
                {uiText(error)}
              </p>
            )}

            <Button
              id="continue-account-deletion"
              type="submit"
              className="min-h-12 w-full"
              disabled={!canContinue}
            >
              {uiText("webAuthSecurity:next")}
            </Button>
          </form>
        </div>
      </PageShell>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 p-4 backdrop-blur-sm sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting)
              setConfirmOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            tabIndex={-1}
            aria-modal="true"
            aria-labelledby="confirm-deletion-title"
            aria-describedby="confirm-deletion-description"
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-border/60 bg-surface p-6 shadow-float outline-hidden sm:p-8"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !deleting) {
                setConfirmOpen(false);
                return;
              }
              if (event.key !== "Tab") return;
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>(
                  "button:not(:disabled), input:not(:disabled)"
                )
              );
              const first = buttons[0];
              const last = buttons.at(-1);
              if (!first || !last) return;
              if (
                event.shiftKey &&
                (document.activeElement === first ||
                  document.activeElement === event.currentTarget)
              ) {
                event.preventDefault();
                last.focus();
              } else if (
                !event.shiftKey &&
                (document.activeElement === last ||
                  document.activeElement === event.currentTarget)
              ) {
                event.preventDefault();
                first.focus();
              }
            }}
          >
            <h2
              id="confirm-deletion-title"
              className="text-xl font-bold tracking-tight text-foreground"
            >
              {uiText("webAuthSecurity:submit_account_deletion_request")}
            </h2>
            <div className="mt-4 grid gap-2 rounded-2xl bg-muted px-4 py-3 text-sm font-medium [overflow-wrap:anywhere]">
              <p>{uiText("webAuthSecurity:grace")}</p>
              <p>
                {uiText("webAuthSecurity:confirmed_balance_v0", {
                  v0: deletionState.coin_balance
                })}
              </p>
            </div>
            <p
              id="confirm-deletion-description"
              className="mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground-muted [overflow-wrap:anywhere]"
            >
              {deletionState.consent_text}
            </p>

            <label className="mt-4 flex items-start gap-3 text-sm leading-6">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-primary"
                checked={consentChecked}
                disabled={deleting}
                onChange={(event) => setConsentChecked(event.target.checked)}
              />
              <span>
                {uiText(
                  "webAuthSecurity:i_have_read_and_agree_to_the_account_deletion_rules_above"
                )}
                {deletionState.coin_balance !== "0"
                  ? uiText("webAuthSecurity:and_give_up_the_confirmed_v0", {
                      v0: deletionState.coin_balance
                    })
                  : uiText(
                      "webAuthSecurity:and_confirm_that_a_zero_balance_also_requires_72_consecutive_hours"
                    )}
                。
              </span>
            </label>
            {error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {uiText(error)}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end [&_button]:min-h-12">
              <Button
                type="button"
                variant="outline"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
              >
                {uiText("webAuthSecurity:cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleting || !consentChecked}
                onClick={confirmDeletion}
              >
                {deleting
                  ? uiText("webAuthSecurity:submitting_2")
                  : uiText("webAuthSecurity:submit_deletion_request")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
