"use client";
import { SupportLinks } from "@/features/support/SupportLinks";
import { ProfileLinks } from "./ProfileLinks";
import { webHomeAccount } from "@/i18n/messages/home/account";
import { ListSkeleton } from "@/features/shell/Loading";

import { DeletionLink, useAccountDeletion } from "./AccountDeletionStatus";
import { useWebText } from "@/i18n/client";
import { webAuthProfile as webAuth } from "@/i18n/messages/auth/profile";

import { useUserStore } from "@/stores/user";
import {
  PageShell,
  PageHeader,
  PageNotice,
  textButtonClass
} from "@/features/shell/Page";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Badge, Pencil, ArrowLeft, ChevronDown, Copy, Check } from "@/icons";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/request";
import { displayNameOf, maskContact, profileKey } from "@/lib/user";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";

export function ProfileHub() {
  const id = useUserStore((s) => s.user?.id);
  return id ? <Account key={id} userId={id} /> : null;
}

function Account({ userId }: { userId: string }) {
  const uiText = useWebText(webAuth);
  const router = useRouter();
  const queryClient = useQueryClient();
  const homeText = useWebText(webHomeAccount);
  const { identity, verified, ready, error } = useTeacherIdentity();
  const deletion = useAccountDeletion(userId);
  const profile = useQuery({
    queryKey: profileKey(userId),
    queryFn: ({ signal }) => api.auth.me({ signal }),
    refetchOnMount: "always",
    retry: false
  });
  const me = profile.data?.user.id === userId ? profile.data : undefined;
  const [expanded, setExpanded] = useState(false);
  // 复制 ID 的就地反馈:"idle" | "copied" | "failed",1.5s 后自动还原。
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle"
  );
  // 记录「哪个 URL」加载失败(与 AccountMenu 同模式):换头像后 URL 变化,新图自动重试。
  const [avatarFailedUrl, setAvatarFailedUrl] = useState("");

  useEffect(() => {
    if (copyState === "idle") return;
    const t = setTimeout(() => setCopyState("idle"), 1500);
    return () => clearTimeout(t);
  }, [copyState]);

  async function copyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  if (!me)
    return (
      <PageShell size="lg">
        {profile.isPending ? (
          <ListSkeleton rows={2}>
            {uiText("webAuthProfile:loading_2")}
          </ListSkeleton>
        ) : (
          <PageNotice tone="error">
            {uiText(
              "webAuthProfile:could_not_load_your_profile_reload_and_try_again"
            )}
            <button
              className={textButtonClass}
              onClick={() => void profile.refetch()}
            >
              {uiText("webAuthProfile:retry")}
            </button>
          </PageNotice>
        )}
      </PageShell>
    );

  const { user, learning_settings } = me;
  const displayName = displayNameOf(user, uiText("webCommon:user"));
  const initial = Array.from(displayName)[0]!.toUpperCase();
  const contact = maskContact(user.phone || user.email);

  return (
    <PageShell size="lg">
      <button
        type="button"
        disabled={!ready}
        onClick={() =>
          router.replace(
            identity === "teacher" ? "/teacher/classes" : "/student/practice"
          )
        }
        className="-ml-3 mb-2 sm:mb-5 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-foreground-muted transition-colors hover:bg-surface/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ArrowLeft className="size-4" strokeWidth={1.8} aria-hidden />
        {uiText(
          !ready
            ? "webAuthProfile:back_to_workspace"
            : identity === "teacher"
              ? "webAuthProfile:back_teaching"
              : "webAuthProfile:back_learning"
        )}
      </button>
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center gap-3 text-sm text-foreground-muted"
        >
          <p>
            {uiText("webAuthProfile:could_not_confirm_your_workspace_role")}
          </p>
          <button
            type="button"
            onClick={() =>
              void queryClient.invalidateQueries({
                queryKey: ["teacher-certification", user.id]
              })
            }
            className="text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {uiText("webAuthProfile:check_role_again")}
          </button>
        </div>
      )}
      <PageHeader title={uiText("webAuthProfile:account")} />
      <div className="glass relative isolate overflow-hidden rounded-3xl bg-linear-to-r from-surface via-surface to-primary-muted px-4 pt-4 pb-1 sm:px-8 sm:pt-6 sm:pb-3">
        <svg
          aria-hidden
          viewBox="0 0 500 150"
          className="pointer-events-none absolute right-0 bottom-0 -z-10 hidden h-36 text-primary lg:block"
          fill="currentColor"
        >
          <path opacity=".07" d="M0 150Q110 110 220 132T500 96V150Z" />
          <path opacity=".1" d="M130 150Q260 98 360 130T500 118V150Z" />
          <path
            opacity=".55"
            d="M44 118C115 115 220 86 180 61S135 141 264 60"
            stroke="currentColor"
            strokeDasharray="4 6"
            strokeWidth="1.5"
            fill="none"
          />
          <g transform="translate(245 27) rotate(-10)">
            <path opacity=".32" d="M0 15L65 0 41 46 27 28Z" />
            <path opacity=".95" d="M21 24L65 0 27 28 19 39Z" />
            <path opacity=".52" d="M27 28L65 0 41 46Z" />
          </g>
        </svg>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:gap-x-5">
          <div className="row-span-2 size-14 self-center shrink-0 overflow-hidden rounded-full ring-4 ring-primary/10 sm:size-20 sm:row-span-3">
            {user.avatar_url && user.avatar_url !== avatarFailedUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar_url}
                alt={displayName}
                className="h-full w-full bg-white object-cover"
                onError={() => setAvatarFailedUrl(user.avatar_url)}
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-primary text-2xl font-bold text-primary-foreground">
                {initial}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <p className="min-w-0 text-lg font-bold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-2xl">
              {displayName}
            </p>
            {verified && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-primary">
                <Badge size={16} aria-hidden />
                <span className="sr-only sm:not-sr-only">
                  {homeText("webHomeAccount:certified_teacher")}
                </span>
              </span>
            )}
          </div>
          <Link
            href="/account/profile"
            className="inline-flex min-h-11 max-w-32 items-center justify-center rounded-full bg-surface border border-border shadow-sm gap-2 px-3 text-center text-sm font-medium text-primary transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary row-span-2 sm:row-span-3 sm:max-w-none sm:px-5"
          >
            <Pencil className="hidden size-4 sm:block" aria-hidden />
            {uiText("webAuthProfile:edit_profile")}
          </Link>
          <div className="flex flex-wrap gap-1.5 text-xs font-medium text-primary">
            {user.roles.includes("student") && learning_settings && (
              <>
                <span className="rounded-lg bg-primary-muted px-2 py-1">
                  {learning_settings.cefr_level}
                </span>
                <span className="rounded-lg bg-primary-muted px-2 py-1">
                  {uiText(
                    learning_settings.english_variant === "BrE"
                      ? "webCommon:shared_british"
                      : "webCommon:shared_american"
                  )}
                </span>
              </>
            )}
          </div>
          <div className="col-span-full sm:col-start-2 sm:col-end-3 flex flex-wrap items-center min-w-0 text-xs text-foreground-muted max-sm:border-t max-sm:border-border/60">
            {contact && (
              <span className="mr-auto break-all sm:mr-4 sm:text-sm">
                {contact}
              </span>
            )}
            {user.id.length > 16 && (
              <button
                type="button"
                className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg text-left text-xs focus-visible:outline-2 focus-visible:outline-primary"
                aria-label={uiText(
                  expanded ? "webAuthProfile:hide_id" : "webAuthProfile:show_id"
                )}
                aria-expanded={expanded}
                aria-describedby="account-id"
                onClick={() => setExpanded(!expanded)}
              >
                <span id="account-id" className="break-all">
                  ID:
                  {expanded
                    ? user.id
                    : user.id.slice(0, 6) + "…" + user.id.slice(-6)}
                </span>
                <ChevronDown
                  aria-hidden
                  className={`size-4 shrink-0 ${expanded ? "rotate-180" : ""}`}
                />
              </button>
            )}
            {user.id.length <= 16 && (
              <span className="min-w-0 break-all">ID:{user.id}</span>
            )}
            <button
              type="button"
              onClick={() => copyId(user.id)}
              aria-label={uiText("webAuthProfile:copy_id")}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg font-medium hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              {copyState === "copied" ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              <span
                role="status"
                className={
                  copyState === "idle"
                    ? "sr-only"
                    : copyState === "failed"
                      ? "text-danger"
                      : "text-primary"
                }
              >
                {uiText(
                  copyState === "copied"
                    ? "webAuthProfile:copied"
                    : copyState === "failed"
                      ? "webAuthProfile:copy_failed"
                      : "webAuthProfile:copy"
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
      {deletion.data && !deletion.isError && !deletion.isFetching && (
        <DeletionLink at={deletion.data.at} />
      )}
      <ProfileLinks
        userId={userId}
        student={user.roles.includes("student")}
        settings={learning_settings}
        securitySummary={uiText(
          deletion.data && !deletion.isError && !deletion.isFetching
            ? "webAuthProfile:pending_deletion"
            : user.phone && user.email
              ? "webAuthProfile:both_contacts"
              : user.phone
                ? "webAuthProfile:no_email"
                : user.email
                  ? "webAuthProfile:no_phone"
                  : "webAuthProfile:no_contact"
        )}
      />
      <div className="mt-6">
        <SupportLinks account />
      </div>
    </PageShell>
  );
}
