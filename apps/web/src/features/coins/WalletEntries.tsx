import type { CoinEntry } from "@tsz/types";
import { formatCoins } from "@tsz/shared";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webCoinsWallet as webCoins } from "@/i18n/messages/coins/wallet";
import {
  AudioWaveIcon,
  CoinExpenseIcon,
  CoinIncomeIcon,
  CoinRefundIcon,
  InviteFriendsIcon,
  LoginCalendarIcon,
  StudyCapIcon,
  TipReceivedIcon,
  TipSentIcon
} from "@/icons/WalletIcons";
import { lookupWebNotice, localText, type WebNotice } from "@/i18n/catalog";
const SOURCES: Record<string, WebNotice> = {
  wordlist_custom_audio: localText(
    webCoins,
    "webCoinsWallet:custom_entry_audio"
  ),
  wordlist_custom_audio_refund: localText(
    webCoins,
    "webCoinsWallet:custom_entry_audio_refund"
  ),
  invitation_reward: localText(webCoins, "webCoinsWallet:invitation_reward"),
  learning_reward: localText(webCoins, "webCoinsWallet:daily_learning_reward"),
  daily_login_reward: localText(
    webCoins,
    "webCoinsWallet:daily_sign_in_reward"
  ),
  manual_purchase: localText(webCoins, "webCoinsWallet:purchase_credit"),
  manual_reward: localText(webCoins, "webCoinsWallet:manual_reward"),
  manual_reversal: localText(webCoins, "webCoinsWallet:reverse_manual_credits"),
  account_closure: localText(
    webCoins,
    "webCoinsWallet:balance_forfeited_on_account_closure"
  )
};

function entryIcon(source: string, outgoing: boolean) {
  switch (source) {
    case "wordlist_tip":
      return outgoing ? TipSentIcon : TipReceivedIcon;
    case "daily_login_reward":
      return LoginCalendarIcon;
    case "learning_reward":
      return StudyCapIcon;
    case "invitation_reward":
      return InviteFriendsIcon;
    case "wordlist_custom_audio":
      return AudioWaveIcon;
    case "wordlist_custom_audio_refund":
      return CoinRefundIcon;
    default:
      return outgoing ? CoinExpenseIcon : CoinIncomeIcon;
  }
}

export function coinNumber(value: string) {
  return formatCoins(value).replace(" 天生币", "");
}

export function WalletEntries({ items }: { items: CoinEntry[] }) {
  const locale = useWebLocale();
  const t = useWebText(webCoins);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const clock = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const dates = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric"
  });
  const full = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
  const days = new Map<string, [CoinEntry, ...CoinEntry[]]>();
  for (const item of items) {
    const key = new Date(item.created_at).toDateString();
    const group = days.get(key);
    if (group) group.push(item);
    else days.set(key, [item]);
  }
  return (
    <div className="rounded-[20px] border border-border/80 bg-surface px-4 py-1 shadow-sm sm:rounded-3xl sm:px-7">
      {Array.from(days, ([key, entries]) => {
        const date = new Date(entries[0].created_at);
        const heading =
          key === today.toDateString()
            ? t("webCoinsWallet:today")
            : key === yesterday.toDateString()
              ? t("webCoinsWallet:yesterday")
              : (date.getFullYear() === today.getFullYear()
                  ? dates
                  : full
                ).format(date);
        return (
          <section key={key}>
            <h3 className="pt-3 text-[13px] font-medium text-foreground-muted">
              {heading}
            </h3>
            <ul className="divide-y divide-border/80">
              {entries.map((entry) => {
                const outgoing = entry.delta.startsWith("-");
                const Icon = entryIcon(entry.source_type, outgoing);
                const title =
                  entry.source_type === "wordlist_tip"
                    ? t(
                        outgoing
                          ? "webCoinsWallet:sent"
                          : "webCoinsWallet:received"
                      )
                    : t(lookupWebNotice(SOURCES, entry.source_type)) ||
                      t(
                        entry.kind === "transfer"
                          ? "webCoinsWallet:credit_debit"
                          : "webCoinsWallet:coin_entry"
                      );
                return (
                  <li
                    key={entry.id}
                    className="flex min-h-[70px] items-center gap-2.5 py-2.5 sm:min-h-[76px] sm:gap-3"
                  >
                    <Icon className="mx-1 size-[22px] shrink-0 sm:mx-2" />
                    <div className="min-w-0 flex-1 text-sm font-medium">
                      {title}
                      <time
                        dateTime={entry.created_at}
                        title={new Date(entry.created_at).toLocaleString(
                          locale
                        )}
                        className="mt-1 block text-xs font-normal tabular-nums text-foreground-muted"
                      >
                        {clock.format(new Date(entry.created_at))}
                      </time>
                    </div>
                    <div className="max-w-[55%] break-all text-right tabular-nums">
                      <p
                        aria-label={
                          (outgoing ? "" : "+") + formatCoins(entry.delta)
                        }
                        className={
                          outgoing
                            ? "font-semibold"
                            : "font-semibold text-success"
                        }
                      >
                        {outgoing ? "" : "+"}
                        {coinNumber(entry.delta)}
                      </p>
                      <p className="mt-1 text-xs text-foreground-muted">
                        {t("webCoinsWallet:balance_v0", {
                          v0: coinNumber(entry.balance_after)
                        })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
