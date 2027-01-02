"use client";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton, UpdatingList } from "@/features/shell/Loading";

import { localText } from "@/i18n/catalog";
import { useWebLocale, useWebText } from "@/i18n/client";

import { webInvitations } from "@/i18n/messages/invitations";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatCoins } from "@tsz/shared";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { cn } from "@nyaapet/ui/lib/cn";
import { ArrowRight, Copy, RefreshCw, ChevronDown, Coins } from "@/icons";
import {
  PageHeader,
  PageNotice,
  PageShell,
  Pager,
  buttonClass,
  primaryButtonClass
} from "@/features/shell/Page";

import { InvitationArt } from "./InvitationArt";

export function Invitations() {
  const id = useUserStore((s) => s.user?.id);
  return id ? <InvitationContent key={id} id={id} /> : null;
}
function InvitationContent({ id }: { id: string }) {
  const locale = useWebLocale();
  const uiText = useWebText(webInvitations);
  const client = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const [copyStatus, setCopyStatus] =
    useState<import("@/i18n/catalog").WebNotice>("");
  const queryKey = ["invitations", "user", id];
  const overview = useQuery({
    queryKey: [...queryKey, "overview"],
    refetchOnMount: "always",
    queryFn: ({ signal }) => api.invitations.overview({ signal })
  });
  const records = useQuery({
    queryKey: [...queryKey, "records", page],
    refetchOnMount: "always",
    queryFn: ({ signal }) =>
      api.invitations.records({ page, page_size: 20 }, { signal }),
    placeholderData: (data) => keepNonEmptyPage(data)
  });
  const generate = useMutation({
    mutationFn: () => api.invitations.createCode(),
    onSuccess: () => client.invalidateQueries({ queryKey })
  });
  function refresh() {
    setPage(1);
    setCopyStatus("");
    void client.invalidateQueries({ queryKey });
  }

  const reward = overview.data?.reward_amount;
  const eligible = overview.data?.can_receive_reward;
  async function copy(kind: "code" | "link") {
    if (!overview.data?.invite_code) return;
    try {
      const url = new URL("/register", window.location.origin);
      url.searchParams.set("invite", overview.data.invite_code);
      await navigator.clipboard.writeText(
        kind === "code" ? overview.data.invite_code : url.toString()
      );
      setCopyStatus(
        localText(
          webInvitations,
          kind === "code"
            ? "webInvitations:code_copied"
            : "webInvitations:invitation_link_copied"
        )
      );
    } catch {
      setCopyStatus(
        localText(
          webInvitations,
          "webInvitations:could_not_copy_copy_your_invitation_code_and_ask_your_friend_to_enter_it"
        )
      );
    }
  }
  return (
    <PageShell>
      <PageHeader
        back={{
          href: "/account",
          label: uiText("webInvitations:back_to_account")
        }}
        title={uiText("webInvitations:invite_friends")}
      />
      <section
        aria-label={uiText("webInvitations:my_invitations")}
        className="glass relative isolate overflow-hidden rounded-[20px] bg-linear-to-br from-surface to-primary-muted p-5 sm:rounded-3xl sm:px-8 sm:py-7"
      >
        {overview.isError ? (
          <p role="alert" className="text-sm text-danger">
            {uiText(
              "webInvitations:could_not_load_invitations_or_the_feature_is_unavailable_reload_and_try"
            )}
          </p>
        ) : overview.isPending || overview.isFetching ? (
          <p className="text-sm text-foreground-muted">
            {uiText("webInvitations:loading_invitations")}
          </p>
        ) : (
          <>
            <InvitationArt />
            <p className="text-sm text-foreground-muted">
              {uiText("webInvitations:my_invitation_code")}
            </p>
            {overview.data.invite_code ? (
              <>
                <div className="mt-1 flex min-h-12 items-center gap-1 pr-[76px] min-[370px]:pr-24 sm:pr-44 md:pr-56">
                  <p
                    className="min-w-0 max-w-[8ch] tracking-normal select-all break-all font-mono text-xl font-bold text-foreground min-[370px]:text-2xl sm:max-w-none sm:text-2xl md:text-3xl"
                    data-testid="invite-code"
                  >
                    {overview.data.invite_code}
                  </p>
                  <button
                    type="button"
                    aria-label={uiText("webInvitations:copy_code")}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-primary-muted focus-visible:outline-2"
                    onClick={() => void copy("code")}
                  >
                    <Copy className="size-5" aria-hidden />
                  </button>
                </div>
                <button
                  type="button"
                  className={cn(
                    primaryButtonClass,
                    "mt-4 w-full gap-2 sm:w-auto sm:min-w-56"
                  )}
                  onClick={() => void copy("link")}
                >
                  <Copy className="size-4" aria-hidden />
                  {uiText("webInvitations:copy_invitation_link")}
                </button>
              </>
            ) : (
              <button
                type="button"
                className={cn(
                  primaryButtonClass,
                  "mt-12 w-full sm:mt-16 sm:w-auto sm:min-w-56"
                )}
                disabled={generate.isPending}
                onClick={() => generate.mutate()}
              >
                {uiText(
                  generate.isPending
                    ? "webInvitations:generating"
                    : "webInvitations:generate_my_invitation_code"
                )}
              </button>
            )}
            {generate.isError && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {uiText(
                  "webInvitations:the_result_is_unconfirmed_try_again_repeated_requests_return_the_same_in"
                )}
              </p>
            )}
            {copyStatus && (
              <p role="status" className="mt-3 text-sm">
                {uiText(copyStatus)}
              </p>
            )}
            <div className="mt-5 flex items-center gap-3 border-t border-dashed border-primary/20 pt-4">
              <Coins aria-hidden className="size-6 shrink-0 text-amber-500" />
              <div className="min-w-0 flex-1 text-sm leading-6 [overflow-wrap:anywhere]">
                {reward != null && eligible && (
                  <>
                    <p className="font-semibold">
                      {uiText("webInvitations:reward")}{" "}
                      <span className="text-primary">
                        {formatCoins(reward)}
                      </span>
                    </p>
                    <p className="text-foreground-muted">
                      {uiText("webInvitations:qualify")}
                    </p>
                  </>
                )}
                {reward === null && (
                  <p>{uiText("webInvitations:rewards_off")}</p>
                )}
                {!eligible && (
                  <p role="status" className="text-foreground-muted">
                    {uiText("webInvitations:unavailable")}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={uiText("webInvitations:rules")}
                className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-primary-muted focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => setExpanded(!expanded)}
              >
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "size-5 motion-safe:transition-transform",
                    expanded && "rotate-180"
                  )}
                />
              </button>
            </div>
            {expanded && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-foreground-muted">
                <li>{uiText("webInvitations:registration")}</li>
                {reward != null && (
                  <>
                    <li>{uiText("webInvitations:threshold")}</li>
                    <li>{uiText("webInvitations:once")}</li>
                  </>
                )}
              </ul>
            )}
          </>
        )}
      </section>
      <section className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            {uiText("webInvitations:invitation_history")}
          </h2>
          <button
            type="button"
            className={cn(
              buttonClass,
              "min-h-11 gap-1.5 bg-transparent px-3 text-foreground-muted shadow-none"
            )}
            onClick={refresh}
          >
            <RefreshCw
              className={cn(
                "size-4",
                (overview.isFetching || records.isFetching) &&
                  "motion-safe:animate-spin"
              )}
              aria-hidden
            />
            {uiText("webInvitations:refresh")}
          </button>
        </div>
        {records.isError ? (
          <PageNotice tone="error">
            {uiText(
              "webInvitations:could_not_load_invitation_history_reload_and_try_again"
            )}
          </PageNotice>
        ) : records.isPending ? (
          <ListSkeleton>
            {uiText("webInvitations:loading_invitation_history")}
          </ListSkeleton>
        ) : (
          <UpdatingList busy={records.isPlaceholderData}>
            {records.data.items.length === 0 ? (
              <ListEmpty
                description={uiText("webInvitations:no_invitations_yet")}
              />
            ) : (
              <ul className="glass divide-y divide-border/60 rounded-[20px] px-4 sm:rounded-3xl sm:px-6">
                {records.data.items.map((record) => (
                  <li
                    key={record.invitee_user_id}
                    className="flex items-center gap-3 py-4"
                  >
                    <span
                      aria-hidden
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-muted text-sm font-semibold text-primary"
                    >
                      {Array.from(record.invitee_name?.trim() || "–")[0]}
                    </span>
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p className="text-sm font-medium">
                        {record.invitee_name ??
                          uiText("webInvitations:deleted_user")}
                      </p>
                      <p className="mt-1 text-xs text-foreground-muted">
                        {new Date(record.created_at).toLocaleString(locale, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </p>
                    </div>
                    <p
                      className={cn(
                        "max-w-[48%] text-right text-sm [overflow-wrap:anywhere]",
                        record.reward_status === "awarded"
                          ? "font-medium text-success"
                          : "text-foreground-muted"
                      )}
                    >
                      {record.reward_status === "awarded" ? (
                        uiText("webInvitations:issued_v0", {
                          v0: formatCoins(record.reward_amount)
                        })
                      ) : record.reward_status === "pending_qualification" ? (
                        <span className="text-primary">
                          {uiText("webInvitations:pending")}
                          <span className="sr-only">
                            {uiText("webInvitations:pending_help")}
                          </span>
                        </span>
                      ) : record.reward_status === "reward_disabled" ? (
                        uiText("webInvitations:unpaid_rewards_are_disabled")
                      ) : (
                        uiText(
                          "webInvitations:unpaid_the_inviter_cannot_receive_rewards"
                        )
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Pager
              page={page}
              total={records.data.pagination.total_pages}
              onChange={setPage}
            />
          </UpdatingList>
        )}
        <Link
          href="/account/coins"
          className="mt-2 inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {uiText("webInvitations:view_balance_and_transactions")}
          <ArrowRight className="inline size-4 ml-1 align-middle" />
        </Link>
      </section>
    </PageShell>
  );
}
