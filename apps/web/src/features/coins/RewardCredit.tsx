import { CircleCheck } from "@/icons/WalletActions";
import { formatCoins } from "@tsz/shared";
import { useWebText } from "@/i18n/client";
import { webCoinsRewards } from "@/i18n/messages/coins/rewards";
export function RewardCredit({ amount, day }: { amount: string; day: string }) {
  const t = useWebText(webCoinsRewards);
  return (
    <p
      role="status"
      className="flex items-center gap-2 text-xs leading-5 text-success sm:text-[13px]"
    >
      <CircleCheck aria-hidden className="size-4 shrink-0" strokeWidth={1.8} />
      <time dateTime={day} className="flex flex-wrap items-baseline gap-x-2">
        <span>
          {t("webCoinsRewards:credited", { v0: formatCoins(amount) })}
        </span>
        <span className="text-xs tabular-nums text-foreground-muted">
          {day}
        </span>
      </time>
    </p>
  );
}
