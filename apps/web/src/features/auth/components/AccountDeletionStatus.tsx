import { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/request";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webAuthProfile } from "@/i18n/messages/auth/profile";

export function useAccountDeletion(userId: string) {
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
  return deletion;
}
export function DeletionLink({ at }: { at: string }) {
  const uiText = useWebText(webAuthProfile);
  const locale = useWebLocale();
  return (
    <Link
      href="/account/delete"
      className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-danger/30 bg-surface p-4 text-sm focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span>
        {uiText("webAuthProfile:deletion_deadline")}{" "}
        <time dateTime={at}>
          {new Date(at).toLocaleString(locale, {
            timeZoneName: "short"
          })}
        </time>
      </span>
      <span className="font-medium text-danger">
        {uiText("webAuthProfile:review_deletion")}
      </span>
    </Link>
  );
}
