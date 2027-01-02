import { useId } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UserNotification } from "@tsz/types";
import { formatCoins } from "@tsz/shared";
import { createIcon } from "@nyaapet/ui/icons";
import { cn } from "@nyaapet/ui/lib/cn";
import {
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Coins,
  Heart,
  Info,
  ShieldCheck,
  TriangleAlert
} from "@/icons";
import { useWebLocale, useWebText } from "@/i18n/client";
import {
  localText,
  webCommon,
  webErrorText,
  type WebText
} from "@/i18n/catalog";
import { webTeacherCertificationNotifications as messages } from "@/i18n/messages/teacher-certification/notifications";
import { notificationsChanged } from "./notification-query";
import { api } from "@/lib/request";

const MailOpen = createIcon(
  "MailOpen",
  <path d="M3 9 12 3l9 6v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Zm0 0 9 6 9-6" />
);
const styles = {
  teacher_approved: [ShieldCheck, "text-success"],
  teacher_rejected: [TriangleAlert, "text-amber-700 dark:text-amber-400"],
  teacher_revoked: [TriangleAlert, "text-danger"],
  wordlist_deleted: [TriangleAlert, "text-amber-700 dark:text-amber-400"],
  wordlist_approved: [CircleCheck, "text-success"],
  wordlist_rejected: [Info, "text-amber-700 dark:text-amber-400"],
  wordlist_liked: [Heart, "text-primary"],
  wordlist_tipped: [Coins, "text-yellow-700 dark:text-yellow-400"]
} as const;

function content(
  item: UserNotification,
  locale: string,
  t: WebText<typeof messages>
) {
  const localized =
    item.localized?.locale === locale ? item.localized : undefined;
  const wordlist =
    item.wordlist_name ?? t("webTeacherCertificationNotifications:deleted");
  const actor =
    item.actor_name ??
    t("webTeacherCertificationNotifications:deleted_account");
  const { kind } = item;
  if (kind === "wordlist_liked" || kind === "wordlist_tipped") {
    const title =
      localized?.body ||
      (kind === "wordlist_liked"
        ? t("webTeacherCertificationNotifications:wordlist_liked_body", {
            wordlist,
            actor
          })
        : item.amount
          ? t("webTeacherCertificationNotifications:wordlist_tipped_body", {
              wordlist,
              actor,
              amount: formatCoins(item.amount)
            })
          : t(
              "webTeacherCertificationNotifications:wordlist_tipped_without_amount",
              { wordlist, actor }
            ));
    return { title, body: "" };
  }
  if (localized) return localized;
  switch (kind) {
    case "teacher_approved":
      return {
        title: t(
          "webTeacherCertificationNotifications:teacher_certification_approved"
        ),
        body: t(
          "webTeacherCertificationNotifications:you_now_have_a_teacher_role_switch_workspaces_in_the_account_menu_your_s"
        )
      };
    case "teacher_rejected":
      return {
        title: t(
          "webTeacherCertificationNotifications:teacher_application_rejected"
        ),
        body: ""
      };
    case "teacher_revoked":
      return {
        title: t(
          "webTeacherCertificationNotifications:teacher_qualification_revoked"
        ),
        body: ""
      };
    case "wordlist_approved":
      return {
        title: t("webTeacherCertificationNotifications:wordlist_approved", {
          wordlist
        }),
        body: ""
      };
    case "wordlist_rejected":
      return {
        title: t("webTeacherCertificationNotifications:wordlist_rejected", {
          wordlist
        }),
        body: ""
      };
    case "wordlist_deleted":
      return {
        title: t(
          "webTeacherCertificationNotifications:a_word_list_you_use_was_deleted"
        ),
        body: ""
      };
  }
}

function destinations(item: UserNotification, t: WebText<typeof messages>) {
  const links: { href: string; label: string }[] = [];
  if (item.kind === "wordlist_tipped")
    links.push({
      href: "/account/wordlist-tips",
      label: t("webTeacherCertificationNotifications:view_received_tips")
    });
  if (item.kind === "wordlist_deleted")
    links.push({
      href: "/student/practice",
      label: t("webTeacherCertificationNotifications:view_learning_task")
    });
  else if (item.wordlist_id && item.wordlist_name)
    links.push({
      href: `/account/wordlists/${encodeURIComponent(item.wordlist_id)}`,
      label: t("webTeacherCertificationNotifications:view_word_list")
    });
  if (item.application_id)
    links.push({
      href: `/account/teacher-applications/${encodeURIComponent(item.application_id)}`,
      label: t("webTeacherCertificationNotifications:view_application")
    });
  return links;
}

export function NotificationRow({
  item,
  userId,
  expanded,
  onExpand,
  time
}: {
  item: UserNotification;
  userId: string | undefined;
  expanded: boolean;
  onExpand: (item: UserNotification | null) => void;
  time: string;
}) {
  const t = useWebText(messages);
  const locale = useWebLocale();
  const client = useQueryClient();
  const reasonId = useId();
  const read = useMutation({
    mutationFn: () => api.teacherCertification.readNotification(item.id),
    onSuccess: () => notificationsChanged(client, userId)
  });
  const { title, body } = content(item, locale, t);
  const reason = item.kind === "wordlist_deleted" && body ? null : item.reason;
  // Use the same preview at every width. Learning deadlines must never be truncated.
  const long =
    reason &&
    item.kind !== "wordlist_deleted" &&
    (Array.from(reason).length > 60 || reason.split("\n").length > 2);
  const preview =
    long && !expanded
      ? Array.from(reason.split(/(?<=[。！？])|\n/)[0] || reason)
          .slice(0, 60)
          .join("") + "…"
      : reason;
  const destinationsForItem = destinations(item, t);
  const primary = destinationsForItem[0];
  const links = item.kind === "wordlist_liked" ? [] : destinationsForItem;
  const [Icon, color] = styles[item.kind];
  const unread = !item.read_at && !read.isSuccess;
  function mark() {
    if (unread && !read.isPending) read.mutate();
  }
  const timestamp = (
    <time
      dateTime={item.created_at}
      className="text-xs leading-6 tabular-nums text-foreground-muted"
    >
      {time}
    </time>
  );
  return (
    <li className="group relative flex gap-3 px-4 py-4 transition-colors duration-150 hover:bg-muted/60 sm:gap-3.5 sm:px-6 sm:py-5">
      <span
        className={cn(
          "relative grid size-9 shrink-0 place-items-center rounded-full bg-current/10",
          color
        )}
      >
        <Icon className="size-5" aria-hidden />
        <span
          className={cn(
            "absolute -top-px -right-px size-2 rounded-full bg-primary ring-2 ring-surface motion-safe:transition-opacity",
            !unread && "opacity-0"
          )}
          aria-hidden
        />
      </span>
      <div className="min-w-0 flex-1 wrap-anywhere">
        {unread && (
          <span className="sr-only">
            {t("webTeacherCertificationNotifications:unread")}
          </span>
        )}
        <h3
          className={cn(
            "text-[15px] leading-6 sm:text-base",
            unread ? "pr-7 font-semibold sm:pr-0" : "font-normal"
          )}
        >
          {primary ? (
            <Link
              href={primary.href}
              onClick={mark}
              className="after:absolute after:inset-0 focus-visible:outline-primary"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        {body && (
          <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground-muted">
            {body}
          </p>
        )}
        {reason && (
          <p
            id={reasonId}
            className={cn(
              "mt-1 text-sm leading-relaxed whitespace-pre-wrap text-foreground-muted",
              long && !expanded && "line-clamp-2"
            )}
          >
            {preview}
          </p>
        )}
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-3 sm:gap-x-4",
            (links.length > 0 || long) && "mb-[-10px] mt-1",
            !links.length && !long && "sm:hidden"
          )}
        >
          {links.map(({ href, label }, index) => (
            <Link
              key={href}
              href={href}
              onClick={mark}
              className="relative inline-flex min-h-11 items-center gap-0.5 text-[13px] font-medium text-primary hover:underline focus-visible:outline-primary"
            >
              {label}
              {!index && <ChevronRight className="size-3.5" aria-hidden />}
            </Link>
          ))}
          {long && (
            <button
              type="button"
              aria-controls={reasonId}
              aria-expanded={expanded}
              className="relative inline-flex min-h-11 items-center gap-1 text-[13px] text-foreground-muted hover:text-foreground"
              onClick={() => {
                onExpand(expanded ? null : item);
                if (!expanded) mark();
              }}
            >
              {t(
                expanded
                  ? "webTeacherCertificationNotifications:collapse"
                  : "webTeacherCertificationNotifications:expand"
              )}
              <ChevronDown
                className={cn(
                  "size-3.5 motion-safe:transition-transform",
                  expanded && "rotate-180"
                )}
                aria-hidden
              />
            </button>
          )}
          <span
            className={cn("sm:hidden", (links.length > 0 || long) && "ml-auto")}
          >
            {timestamp}
          </span>
        </div>
        {read.isError && unread && (
          <p role="alert" className="relative mt-2 text-sm text-danger">
            {t(
              webErrorText(
                read.error,
                localText(webCommon, "webCommon:response_unavailable")
              )
            )}{" "}
            <button type="button" className="min-h-11 underline" onClick={mark}>
              {t("webTeacherCertificationNotifications:retry")}
            </button>
          </p>
        )}
      </div>
      <div
        className={cn(
          "hidden shrink-0 sm:block",
          unread &&
            "sm:pointer-coarse:pr-9 sm:pointer-fine:group-hover:invisible sm:pointer-fine:group-has-[button:focus-visible]:invisible"
        )}
      >
        {timestamp}
      </div>
      {unread && (
        <button
          type="button"
          disabled={read.isPending}
          aria-label={t("webTeacherCertificationNotifications:mark_as_read")}
          title={t("webTeacherCertificationNotifications:mark_as_read")}
          onClick={mark}
          className="absolute top-1.5 right-0.5 grid size-11 place-items-center rounded-full text-foreground-muted transition-opacity hover:text-primary focus-visible:opacity-100 disabled:opacity-50 sm:top-2.5 sm:right-3 sm:pointer-fine:bg-muted sm:pointer-fine:opacity-0 sm:pointer-fine:group-hover:opacity-100 sm:pointer-fine:focus-visible:opacity-100"
        >
          <MailOpen className="size-4 sm:size-[18px]" aria-hidden />
        </button>
      )}
    </li>
  );
}
