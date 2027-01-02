"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { UserNotification } from "@tsz/types";
import { createIcon } from "@nyaapet/ui/icons";
import { cn } from "@nyaapet/ui/lib/cn";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton, UpdatingList } from "@/features/shell/Loading";
import { PageNotice, Pager, textButtonClass } from "@/features/shell/Page";
import { Bell } from "@/icons";
import { webCommon, localText, webErrorText } from "@/i18n/catalog";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webTeacherCertificationNotifications as messages } from "@/i18n/messages/teacher-certification/notifications";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { notificationQuery, notificationsChanged } from "./notification-query";
import { NotificationRow } from "./NotificationRow";

const CheckCheck = createIcon(
  "CheckCheck",
  <path d="m1 12 5 5 11-11M10 16l2 2L23 7" />
);
const tab =
  "relative flex min-h-14 items-center gap-1.5 text-sm text-foreground-muted transition-colors hover:text-primary aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:after:absolute aria-pressed:after:inset-x-0 aria-pressed:after:bottom-0 aria-pressed:after:h-0.5 aria-pressed:after:bg-primary sm:min-h-15 sm:text-[15px]";

function currentView() {
  const params = new URLSearchParams(
    typeof window === "undefined" ? "" : window.location.search
  );
  const page = Number(params.get("page"));
  return {
    page:
      Number.isSafeInteger(page) && page > 0 && page <= 4294967295 ? page : 1,
    unread: params.get("status") === "unread"
  };
}

function changeView(page: number, unread: boolean) {
  const url = new URL(window.location.href);
  if (page === 1) url.searchParams.delete("page");
  else url.searchParams.set("page", String(page));
  if (unread) url.searchParams.set("status", "unread");
  else url.searchParams.delete("status");
  window.history.replaceState(null, "", url);
}

export function Notifications() {
  const userId = useUserStore((state) => state.user?.id);
  const locale = useWebLocale();
  return (
    <Inbox
      key={JSON.stringify([userId, locale])}
      userId={userId}
      locale={locale}
    />
  );
}

function Inbox({
  userId,
  locale
}: {
  userId: string | undefined;
  locale: string;
}) {
  const t = useWebText(messages);
  const client = useQueryClient();
  const [{ page, unread }, setView] = useState(currentView);
  const [expanded, setExpanded] = useState<{
    item: UserNotification;
    index: number;
  } | null>(null);
  const query = useQuery({
    ...notificationQuery(userId, page, locale, unread),
    // Keep the toolbar mounted for keyboard focus. Placeholder rows are never actionable.
    placeholderData: (data, previous) =>
      previous &&
      previous.queryKey[1] === userId &&
      previous.queryKey[2] === locale
        ? data
        : undefined
  });
  const batch = useMutation({
    mutationFn: (cutoff: string) =>
      api.teacherCertification.readAllNotifications(cutoff),
    onSuccess: () => notificationsChanged(client, userId)
  });
  function navigate(next: number, onlyUnread: boolean) {
    setExpanded(null);
    batch.reset();
    setView({ page: next, unread: onlyUnread });
  }
  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / 20)) : 1;
  const fallback =
    query.isSuccess &&
    query.fetchStatus === "idle" &&
    !query.isPlaceholderData &&
    !expanded &&
    page > pages
      ? pages
      : null;
  useEffect(() => {
    changeView(page, unread);
  }, [page, unread]);
  if (fallback) setView({ page: fallback, unread });
  const errorText = (error: unknown) =>
    t(
      webErrorText(
        error,
        localText(webCommon, "webCommon:response_unavailable")
      )
    );
  if (query.isError && !data)
    return (
      <PageNotice tone="error">
        <p>{errorText(query.error)}</p>
        <button
          type="button"
          className={cn(textButtonClass, "mt-3")}
          onClick={() => void query.refetch()}
        >
          {t("webTeacherCertificationNotifications:retry")}
        </button>
      </PageNotice>
    );
  if (!data || fallback)
    return (
      <ListSkeleton>
        {t("webTeacherCertificationNotifications:loading_notifications")}
      </ListSkeleton>
    );
  const { unread_count: count, read_before: cutoff } = data;
  const items = [...data.items];
  // Keep an opened reason visible even after it drops out of the unread query.
  if (
    unread &&
    expanded &&
    !items.some((item) => item.id === expanded.item.id)
  ) {
    items.splice(expanded.index, 0, expanded.item);
  }
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit"
  });
  const date = new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric"
  });
  const dated = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const groups = new Map<string, UserNotification[]>();
  for (const item of items) {
    const day = new Date(item.created_at).toDateString();
    const rows = groups.get(day);
    if (rows) rows.push(item);
    else groups.set(day, [item]);
  }
  function label(day: string, created: string) {
    if (day === now.toDateString())
      return t("webTeacherCertificationNotifications:today");
    if (day === yesterday.toDateString())
      return t("webTeacherCertificationNotifications:yesterday");
    const value = new Date(created);
    return (value.getFullYear() === now.getFullYear() ? date : dated).format(
      value
    );
  }
  return (
    <section
      aria-label={t("webTeacherCertificationNotifications:notifications")}
      className="space-y-5"
    >
      <div className="glass -mx-2.5 overflow-hidden rounded-3xl sm:mx-0">
        <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-border px-4 sm:px-6">
          <div className="flex gap-4 sm:gap-6">
            <button
              type="button"
              aria-pressed={!unread}
              className={tab}
              onClick={() => navigate(1, false)}
            >
              {t("webTeacherCertificationNotifications:all")}
            </button>
            {cutoff && (
              <button
                type="button"
                aria-pressed={unread}
                className={tab}
                onClick={() => navigate(1, true)}
              >
                {t("webTeacherCertificationNotifications:unread")}
                {count > 0 && (
                  <span className="rounded-full bg-primary-muted px-2 text-xs leading-5 font-semibold text-primary">
                    {count}
                  </span>
                )}
              </button>
            )}
          </div>
          {cutoff && (
            <button
              type="button"
              disabled={!count || batch.isPending || query.isPlaceholderData}
              className="inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-primary hover:underline disabled:text-foreground-muted disabled:no-underline disabled:opacity-60"
              onClick={() => {
                setExpanded(null);
                batch.mutate(cutoff);
              }}
            >
              <CheckCheck className="size-[18px]" aria-hidden />
              {t("webTeacherCertificationNotifications:read_all")}
            </button>
          )}
          <span className="sr-only" role="status">
            {count
              ? t(
                  "webTeacherCertificationNotifications:v0_unread_notifications",
                  { v0: count }
                )
              : t(
                  "webTeacherCertificationNotifications:no_unread_notifications"
                )}
          </span>
        </div>
        {batch.isError && (
          <p role="alert" className="px-4 text-sm text-danger">
            {errorText(batch.error)}{" "}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => batch.mutate(batch.variables)}
            >
              {t("webTeacherCertificationNotifications:retry")}
            </button>
          </p>
        )}
        {query.isError && (
          <p role="alert" className="px-4 text-sm text-danger">
            {errorText(query.error)}{" "}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => void query.refetch()}
            >
              {t("webTeacherCertificationNotifications:retry")}
            </button>
          </p>
        )}
        <UpdatingList busy={query.isPlaceholderData}>
          {query.isPlaceholderData ? (
            <ListSkeleton>
              {t("webTeacherCertificationNotifications:loading_notifications")}
            </ListSkeleton>
          ) : !items.length ? (
            unread ? (
              <ListEmpty
                variant="page"
                icon={CheckCheck}
                heading={t("webTeacherCertificationNotifications:caught_up")}
              >
                <button
                  type="button"
                  className={textButtonClass}
                  onClick={() => navigate(1, false)}
                >
                  {t("webTeacherCertificationNotifications:view_all")}
                </button>
              </ListEmpty>
            ) : (
              <ListEmpty
                icon={Bell}
                variant="page"
                description={t(
                  "webTeacherCertificationNotifications:no_notifications_yet_word_list_interactions_and_certification_results_ap"
                )}
              />
            )
          ) : (
            Array.from(groups, ([day, rows]) => (
              <div key={day} className="border-b border-border last:border-0">
                <h2 className="px-4 pt-4 text-[13px] font-medium text-foreground-muted sm:px-6">
                  {label(day, rows[0]!.created_at)}
                </h2>
                <ul className="divide-y divide-border/65">
                  {rows.map((item) => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      userId={userId}
                      time={time.format(new Date(item.created_at))}
                      expanded={expanded?.item.id === item.id}
                      onExpand={(value) =>
                        setExpanded(
                          value
                            ? { item: value, index: items.indexOf(item) }
                            : null
                        )
                      }
                    />
                  ))}
                </ul>
              </div>
            ))
          )}
        </UpdatingList>
      </div>
      <Pager
        page={page}
        total={pages}
        disabled={query.isPlaceholderData}
        onChange={(next) => navigate(next, unread)}
      />
    </section>
  );
}
