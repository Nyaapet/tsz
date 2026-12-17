"use client";
import { ListSkeleton } from "@/features/shell/Loading";
import { webCommon, localText } from "@/i18n/catalog";

import { useWebLocale, useWebText } from "@/i18n/client";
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
import {
  ArrowLeft,
  UserPlus,
  BookOpen,
  Coins,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Copy,
  Check
} from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/request";
import { displayNameOf, maskContact, profileKey } from "@/lib/user";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";

const variantMessages = {
  BrE: localText(webCommon, "webCommon:shared_british"),
  AmE: localText(webCommon, "webCommon:shared_american")
};

const TILES = [
  {
    label: localText(webAuth, "webAuthProfile:my_word_lists"),
    href: "/account/wordlists",
    icon: BookOpen
  },
  {
    label: localText(webAuth, "webAuthProfile:my_coins"),
    href: "/account/coins",
    icon: Coins
  },
  {
    label: localText(webAuth, "webAuthProfile:invite_friends"),
    href: "/account/invitations",
    icon: UserPlus
  },
  {
    label: localText(webAuth, "webAuthProfile:account_security"),
    href: "/account/security",
    icon: ShieldCheck
  }
];

export function ProfileHub() {
  const id = useUserStore((s) => s.user?.id);
  return id ? <Account key={id} userId={id} /> : null;
}

function Account({ userId }: { userId: string }) {
  const uiText = useWebText(webAuth);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { identity, ready, error } = useTeacherIdentity();
  const locale = useWebLocale();
  const deletion = useQuery({
    queryKey: ["account-deletion", userId],
    queryFn: async () => {
      const { request, server_time } = await api.auth.accountDeletion();
      return request?.status === "pending"
        ? { at: request.effective_at, serverTime: server_time }
        : null;
    },
    retry: false,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always"
  });
  const { data: pending, refetch: refreshDeletion } = deletion;
  useEffect(() => {
    if (!pending) return;
    const remaining = Date.parse(pending.at) - Date.parse(pending.serverTime);
    if (!(remaining > 0)) return;
    const timer = window.setTimeout(() => void refreshDeletion(), remaining);
    return () => window.clearTimeout(timer);
  }, [pending, refreshDeletion]);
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
        {uiText("webAuthProfile:back_to_workspace")}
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
      <div className="glass rounded-3xl px-5 py-4 sm:px-7 sm:py-6">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:gap-x-5">
          <div className="row-span-2 size-12 shrink-0 overflow-hidden rounded-full ring-4 ring-primary/10 sm:size-16">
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
          <p className="text-lg font-bold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-xl">
            {displayName}
          </p>
          <Link
            href="/account/profile"
            className="inline-flex min-h-11 max-w-32 items-center justify-center rounded-full bg-primary px-4 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:row-span-2 sm:max-w-none sm:px-5"
          >
            {uiText("webAuthProfile:edit_profile")}
          </Link>
          <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground-muted sm:col-span-1">
            {contact && <p className="[overflow-wrap:anywhere]">{contact}</p>}
            {learning_settings && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-muted px-2 py-1">
                  {learning_settings.cefr_level}
                </span>
                <span className="rounded-full bg-muted px-2 py-1">
                  {uiText(variantMessages[learning_settings.english_variant])}
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-sm text-foreground-muted">
          {user.id.length > 16 && (
            <button
              type="button"
              className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg text-left text-xs focus-visible:outline-2 focus-visible:outline-primary sm:hidden"
              aria-label={uiText(
                expanded ? "webAuthProfile:hide_id" : "webAuthProfile:show_id"
              )}
              aria-expanded={expanded}
              aria-describedby="account-mobile-id"
              onClick={() => setExpanded(!expanded)}
            >
              <span id="account-mobile-id" className="break-all">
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
          <span
            className={`min-w-0 break-all text-xs sm:text-sm ${user.id.length > 16 ? "hidden sm:block" : ""}`}
          >
            ID:{user.id}
          </span>
          <button
            type="button"
            onClick={() => copyId(user.id)}
            aria-label={uiText("webAuthProfile:copy_id")}
            className="inline-flex min-h-11 min-w-24 shrink-0 items-center justify-end gap-1.5 rounded-lg font-medium text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            {copyState === "copied" ? (
              <Check aria-hidden className="size-4" />
            ) : (
              <Copy aria-hidden className="size-4" />
            )}
            <span
              role="status"
              className={copyState === "failed" ? "text-danger" : ""}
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
      {pending && !deletion.isError && !deletion.isFetching && (
        <Link
          href="/account/delete"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-danger/30 bg-surface p-4 text-sm focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span>
            {uiText("webAuthProfile:deletion_deadline")}{" "}
            <time dateTime={pending.at}>
              {new Date(pending.at).toLocaleString(locale, {
                timeZoneName: "short"
              })}
            </time>
          </span>
          <span className="font-medium text-danger">
            {uiText("webAuthProfile:review_deletion")}
          </span>
        </Link>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4">
        {TILES.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="glass flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center text-sm font-medium text-foreground transition-colors hover:border-primary/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-20 sm:flex-row sm:justify-start sm:gap-4 sm:px-5 sm:text-left"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-muted text-primary">
              <Icon className="size-5" strokeWidth={1.7} aria-hidden />
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {uiText(label)}
            </span>
            <ChevronRight
              className="ml-auto hidden size-4 text-foreground-subtle sm:block"
              aria-hidden
            />
          </Link>
        ))}
      </div>
    </PageShell>
  );
}
