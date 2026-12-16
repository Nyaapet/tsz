"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { Button, Input, Label } from "@tsz/ui/components";
import { LibraryDialog } from "@/features/wordlist/components/LibraryDialog";
import { useWebText } from "@/i18n/client";
import { webClass } from "@/i18n/messages/class";
import { api } from "@/lib/request";
import { studentClassPath } from "../student-membership";
import { Problem, hint } from "./classroom-ui";

export function MembershipStatus({ status }: { status: string }) {
  const t = useWebText(webClass);
  if (status === "none") return null;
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
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !busy && !info) lookup.mutate(code);
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="join-code">{t("webClass:code")}</Label>
          <Input
            id="join-code"
            autoComplete="off"
            value={code}
            className="text-base tracking-widest"
            aria-describedby="join-code-help"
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
          <p id="join-code-help" className={hint}>
            {t("webClass:code_help")}
          </p>
        </div>
        {info && (
          <div
            className="space-y-2 break-words rounded-2xl bg-muted/70 p-4"
            aria-live="polite"
          >
            <h3 className="text-lg font-semibold">{info.class_name}</h3>
            <p className={hint}>
              {[info.campus_name, info.teacher_name]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <MembershipStatus status={info.status} />
          </div>
        )}
        {canApply && (
          <p className={hint}>
            {t("webClass:privacy")} {t("webClass:classmates")}
          </p>
        )}
        <Problem error={lookup.error ?? apply.error} code />
        <div className="flex justify-end">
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
