"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { Button, FormField, Input } from "@nyaapet/ui/components";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { studentClassPath } from "../student-membership";
import { Problem, hint } from "./classroom-ui";

export function MembershipStatus({
  status,
  summary = false
}: {
  status: string;
  summary?: boolean;
}) {
  const t = useWebText(webClass);
  if (status === "none") return null;
  if (summary && (status === "removed" || status === "rejected"))
    return (
      <span className={hint}>
        {t(status === "removed" ? "webClass:left_class" : "webClass:declined")}
      </span>
    );
  if (summary && status === "pending")
    return (
      <span className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
        {t("webClass:pending")}
      </span>
    );
  return (
    <span className="text-sm font-medium text-primary">
      {t(
        status === "approved"
          ? "webClass:approved"
          : status === "rejected"
            ? "webClass:rejected"
            : status === "removed"
              ? "webClass:removed"
              : "webClass:pending"
      )}
    </span>
  );
}

export function JoinClassDialog({
  close,
  refresh
}: {
  close: () => void;
  refresh: () => void;
}) {
  const t = useWebText(webClass);
  const [code, set] = useState("");
  const lookup = useMutation({
    mutationFn: (value: string) => api.teacherClasses.lookup(value)
  });
  const apply = useMutation({
    mutationFn: (value: string) => api.teacherClasses.apply(value),
    onSettled: refresh
  });
  const info = apply.data ?? lookup.data;
  const canApply =
    info && ["none", "rejected", "removed"].includes(info.status);
  const busy = lookup.isPending || apply.isPending;
  useReloadProtection(
    "join-class-code",
    apply.isPending
      ? "saving"
      : !apply.isSuccess && code
        ? "transient"
        : "clean"
  );
  const valid = /^[A-Z0-9]{6}$/.test(code);
  return (
    <LibraryDialog
      title={t("webClass:join")}
      busy={busy}
      onClose={close}
      fitKeyboard
      className="max-w-[25rem] px-5 pb-6 sm:px-6"
    >
      <form
        data-dialog-scroll
        className="-mx-1 flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain px-1 py-1 [&>*]:shrink-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !busy && !info) lookup.mutate(code);
        }}
      >
        <FormField
          htmlFor="join-code"
          label={t("webClass:code")}
          hint={t("webClass:code_help")}
        >
          <Input
            id="join-code"
            autoComplete="off"
            value={code}
            className="min-h-12 text-base tracking-widest"
            aria-describedby="join-code-message"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={busy}
            maxLength={6}
            onChange={(e) => {
              set(e.currentTarget.value.trim().toUpperCase());
              lookup.reset();
              apply.reset();
            }}
          />
        </FormField>
        {info && (
          <div
            className="flex flex-col gap-1 break-words rounded-2xl bg-muted/70 p-4"
            aria-live="polite"
          >
            <h3 className="text-lg font-semibold">{info.class_name}</h3>
            {(info.campus_name || info.teacher_name) && (
              <p className={hint}>
                {[info.campus_name, info.teacher_name]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <MembershipStatus status={info.status} />
          </div>
        )}
        {canApply && (
          <div className="space-y-2 text-sm leading-6 text-foreground-muted">
            <p>{t("webClass:privacy")}</p>
            <p>{t("webClass:classmates")}</p>
          </div>
        )}
        <Problem error={lookup.error ?? apply.error} code />
        <div className="empty:hidden [&>*]:min-h-12 [&>*]:w-full">
          {!info ? (
            <Button type="submit" disabled={!valid || busy}>
              {t(busy ? "webClass:loading" : "webClass:verify")}
            </Button>
          ) : canApply ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() => apply.mutate(code)}
            >
              {t(busy ? "webClass:posting" : "webClass:apply")}
            </Button>
          ) : (
            info.status === "approved" && (
              <Button asChild>
                <Link
                  href={studentClassPath(info.class_id)}
                  onClick={() => {
                    refresh();
                    close();
                  }}
                >
                  {t("webClass:enter_class")}
                </Link>
              </Button>
            )
          )}
        </div>
      </form>
    </LibraryDialog>
  );
}
