"use client";
import { keepNonEmptyPage } from "@/lib/list-placeholder";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton, UpdatingList } from "@/features/shell/Loading";
import { useWebText } from "@/i18n/client";
import { webCoinsWallet as webCoins } from "@/i18n/messages/coins/wallet";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatCoins } from "@tsz/shared";
import { Button } from "@tsz/ui/components";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ChevronRight, RefreshCw } from "@/icons/WalletActions";
import { api } from "@/lib/request";
import { PageNotice } from "@/features/shell/Page";
import { useUserStore } from "@/stores/user";
import {
  WalletCoins,
  InviteFriendsIcon,
  TipCoinIcon
} from "@/icons/WalletIcons";
import { WalletEntries, coinNumber } from "./WalletEntries";
import { WalletRewards } from "./WalletRewards";
import { WalletHelp } from "./WalletHelp";

export function CoinsWallet() {
  const id = useUserStore((s) => s.user?.id);
  return id ? <Wallet key={id} id={id} /> : null;
}
function Wallet({ id }: { id: string }) {
  const uiText = useWebText(webCoins);
  const client = useQueryClient();
  const isStudent = useUserStore((s) => s.user?.roles.includes("student"));
  const [page, setPage] = useState(1);
  const [snapshot, setSnapshot] = useState<string>();
  const wallet = useQuery({
    queryKey: ["coins", "user", id, "wallet"],
    refetchOnMount: "always",
    queryFn: ({ signal }) => api.coins.wallet({ signal })
  });
  const entries = useQuery({
    queryKey: ["coins", "user", id, "entries", page, snapshot],
    queryFn: ({ signal }) =>
      api.coins.entries({ page, page_size: 20, snapshot }, { signal }),
    placeholderData: (data) => keepNonEmptyPage(data)
  });

  function resetPage() {
    setPage(1);
    setSnapshot(undefined);
  }
  function refresh() {
    resetPage();
    void client.invalidateQueries({ queryKey: ["coins", "user", id] });
    void client.invalidateQueries({ queryKey: ["learning-rewards", id] });
  }
  const balance = wallet.isError ? undefined : wallet.data?.balance;
  return (
    <div className="animate-in mx-auto max-w-[848px] px-4 pt-2 pb-16 sm:px-6 sm:pt-5">
      <header className="mb-3 sm:mb-5">
        <Link
          href="/account"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-[13px] text-foreground-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {uiText("webCoinsWallet:back_to_account")}
        </Link>
        <div className="flex min-h-11 items-center justify-between gap-2 sm:mt-1">
          <h1 className="text-[25px] font-bold tracking-tight sm:text-3xl">
            {uiText("webCoinsWallet:my_coins")}
          </h1>
          <Button
            type="button"
            variant="ghost"
            size="compact"
            className="-mr-3 text-foreground-muted"
            onClick={refresh}
          >
            <RefreshCw className="size-4" aria-hidden />
            {uiText("webCoinsWallet:refresh")}
          </Button>
        </div>
      </header>
      <section
        aria-label={uiText("webCoinsWallet:wallet_balance")}
        className="relative rounded-[20px] border border-border/80 bg-surface bg-linear-[109deg,var(--color-surface)_29%,#fff4d9_125%] px-[19px] pt-[17px] pb-1.5 shadow-sm sm:rounded-3xl sm:px-[30px] sm:pt-[22px] sm:pb-3 dark:bg-linear-[109deg,var(--color-surface)_29%,#392e1d_125%]"
      >
        {balance !== undefined && balance.length <= 6 && (
          <WalletCoins
            className={`${balance.length > 4 ? "max-sm:hidden" : ""} top-3.5 right-[2%] w-[40%] max-w-[138px] sm:top-2 sm:right-[5%] sm:w-[28%] sm:max-w-56`}
          />
        )}
        <div className="flex items-center gap-1 text-sm">
          <h2>{uiText("webCoinsWallet:current_balance")}</h2>
          <WalletHelp />
        </div>
        <div className="my-1 flex min-h-[52px] items-center sm:min-h-[61px]">
          {wallet.isError ? (
            <div role="alert" className="text-sm text-danger">
              {uiText(
                "webCoinsWallet:could_not_load_your_balance_try_again_the_current_balance_is_unknown"
              )}
              <Button
                variant="link"
                size="compact"
                onClick={() => void wallet.refetch()}
              >
                {uiText("webCoinsWallet:reload")}
              </Button>
            </div>
          ) : balance === undefined ? (
            <p role="status" className="text-sm text-foreground-muted">
              {uiText("webCoinsWallet:loading_balance")}
            </p>
          ) : (
            <p
              aria-label={formatCoins(balance)}
              className="min-w-0 break-all text-[44px] leading-[1.18] font-semibold tracking-tight tabular-nums sm:text-[52px]"
            >
              {coinNumber(balance)}
              <span className="ml-2 inline-block text-[15px] font-medium tracking-normal">
                {uiText("webCoinsWallet:coins")}
              </span>
            </p>
          )}
        </div>
        <p className="text-xs leading-5 text-foreground-muted sm:text-[13px]">
          {uiText("webCoinsWallet:shared_by_your_student_and_teacher_roles")}
        </p>
        <p role="status" className="text-xs text-foreground-muted">
          {wallet.isFetching && balance !== undefined
            ? uiText("webCoinsWallet:updating_balance")
            : null}
        </p>
        <nav
          aria-label={uiText("webCoinsWallet:pages")}
          className="mt-3.5 flex flex-wrap items-center justify-between gap-x-2 border-t border-amber-800/15 pt-1 sm:mt-[19px] sm:justify-start sm:gap-6"
        >
          {[
            {
              href: "/account/invitations",
              label: uiText("webCoinsWallet:invite_friends"),
              Icon: InviteFriendsIcon
            },
            {
              href: "/account/wordlist-tips",
              label: uiText("webCoinsWallet:word_list_tips"),
              Icon: TipCoinIcon
            }
          ].map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-11 items-center gap-1.5 text-[13px] font-medium hover:text-primary focus-visible:outline-2 focus-visible:outline-primary sm:gap-2 sm:text-sm sm:last:border-l sm:last:border-amber-800/15 sm:last:pl-6"
            >
              <Icon className="size-5 sm:size-[22px]" />
              {label}
              <ChevronRight
                className="size-3.5 text-foreground-muted"
                aria-hidden
              />
            </Link>
          ))}
        </nav>
        {!wallet.isError && wallet.data?.status === "deletion_pending" && (
          <div
            role="status"
            className="mt-5 rounded-2xl bg-muted p-4 text-sm leading-6"
          >
            {uiText(
              "webCoinsWallet:your_account_is_awaiting_deletion_all_wallet_credits_and_spending_are_pa"
            )}
            <Link
              className="ml-2 rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
              href="/account/delete"
            >
              {uiText("webCoinsWallet:view_deletion_request")}
            </Link>
          </div>
        )}
        {!wallet.isError && wallet.data?.status === "closed" && (
          <p className="mt-4 text-sm text-foreground-muted">
            {uiText("webCoinsWallet:your_wallet_is_closed")}
          </p>
        )}
      </section>
      {(wallet.isError || !wallet.data || wallet.data.status === "open") && (
        <WalletRewards id={id} student={!!isStudent} onAward={resetPage} />
      )}
      <section aria-labelledby="wallet-entries">
        <div className="mt-3 mb-1 flex min-h-11 items-center justify-between sm:mt-[18px] sm:mb-2">
          <h2 id="wallet-entries" className="text-lg font-semibold sm:text-xl">
            {uiText("webCoinsWallet:account_history")}
            <span className="sr-only">
              （{uiText("webCoinsWallet:coins")}）
            </span>
          </h2>
          {entries.data && !entries.isError && (
            <span className="text-xs text-foreground-muted sm:text-[13px]">
              {uiText("webCoinsWallet:total", {
                v0: entries.data.pagination.total
              })}
            </span>
          )}
        </div>
        {entries.isError ? (
          <PageNotice tone="error">
            <p>
              {uiText("webCoinsWallet:could_not_load_transactions_try_again")}
            </p>
            <Button
              type="button"
              variant="link"
              size="compact"
              onClick={() => void entries.refetch()}
            >
              {uiText("webCoinsWallet:reload")}
            </Button>
          </PageNotice>
        ) : entries.isPending ? (
          <ListSkeleton>
            {uiText("webCoinsWallet:loading_transactions")}
          </ListSkeleton>
        ) : (
          <UpdatingList busy={entries.isPlaceholderData}>
            {entries.data.items.length === 0 ? (
              <ListEmpty>
                <p className="font-medium text-foreground">
                  {uiText("webCoinsWallet:no_transactions_yet")}
                </p>
                <p className="mt-1">
                  {uiText(
                    "webCoinsWallet:rewards_and_spending_will_appear_here"
                  )}
                </p>
              </ListEmpty>
            ) : (
              <WalletEntries items={entries.data.items} />
            )}
            {(entries.data.pagination.total_pages > 1 || page > 1) && (
              <nav
                aria-label={uiText("webCoinsWallet:transaction_pages")}
                className="mt-5 flex items-center justify-center gap-3"
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 sm:min-h-10"
                  disabled={page === 1 || entries.isFetching}
                  onClick={() => setPage(page - 1)}
                >
                  {uiText("webCoinsWallet:previous_page")}
                </Button>
                <span className="min-w-16 text-center text-sm tabular-nums text-foreground-muted">
                  {entries.data.pagination.page} /{" "}
                  {entries.data.pagination.total_pages}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 sm:min-h-10"
                  disabled={
                    page >= entries.data.pagination.total_pages ||
                    entries.isFetching
                  }
                  onClick={() => {
                    setSnapshot(entries.data.snapshot);
                    setPage(page + 1);
                  }}
                >
                  {uiText("webCoinsWallet:next_page")}
                </Button>
              </nav>
            )}
          </UpdatingList>
        )}
      </section>
    </div>
  );
}
