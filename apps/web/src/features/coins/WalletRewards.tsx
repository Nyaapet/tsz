import { Button } from "@nyaapet/ui/components";
import { HttpError } from "@tsz/api-client";
import { formatCoins } from "@tsz/shared";
import { ChevronDown } from "@/icons/WalletActions";
import Link from "next/link";
import { useWebText } from "@/i18n/client";
import { webCoinsRewards } from "@/i18n/messages/coins/rewards";
import { webCoinsWallet } from "@/i18n/messages/coins/wallet";
import { AwardMedalIcon, StudyCapIcon } from "@/icons/WalletIcons";
import { LoginRewardSummary } from "./LoginReward";
import { useLearningReward } from "./LearningRewardSummary";
import { RewardCredit } from "./RewardCredit";

export function WalletRewards({
  id,
  student,
  onAward
}: {
  id: string;
  student: boolean;
  onAward: () => void;
}) {
  const t = useWebText(webCoinsRewards);
  const wallet = useWebText(webCoinsWallet);
  const q = useLearningReward({ userId: id, onAward }, student);
  const day = student && !q.isError ? q.data : undefined;
  const active = day?.status === "in_progress";
  const Icon = day?.status === "awarded" ? AwardMedalIcon : StudyCapIcon;
  return (
    <section aria-labelledby="wallet-rewards">
      <div className="relative mt-3 mb-1 min-h-11 sm:mt-[18px] sm:mb-2">
        <h2
          id="wallet-rewards"
          className="pointer-events-none absolute top-0 left-0 flex min-h-11 items-center text-lg font-semibold sm:text-xl"
        >
          {wallet("webCoinsWallet:daily_rewards")}
        </h2>
        <details className="group">
          <summary className="ml-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-lg text-[13px] text-foreground-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
            {t("webCoinsRewards:rules")}
            <ChevronDown
              aria-hidden
              className="size-4 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-[160ms]"
            />
          </summary>
          <div className="mt-1 space-y-2 rounded-2xl bg-primary-muted p-4 text-sm leading-6">
            <p>
              {t(
                "webCoinsRewards:bind_a_phone_number_to_receive_1_automatically_on_your_first_visit_each"
              )}{" "}
              {t(
                "webCoinsRewards:the_business_day_changes_at_04_00_beijing_time_each_account_can_receive"
              )}
            </p>
            {day?.daily_amount &&
              day.minimum_units !== null &&
              day.status !== "reward_disabled" && (
                <p>
                  {t(
                    "webCoinsRewards:complete_v0_different_questions_across_completed_daily_tasks_to_earn_up",
                    { v0: day.minimum_units, v1: formatCoins(day.daily_amount) }
                  )}
                </p>
              )}
          </div>
        </details>
      </div>
      <div
        className={`rounded-[20px] border border-border/80 bg-surface px-4 shadow-sm sm:rounded-3xl sm:px-7 sm:py-6 ${student ? "sm:grid sm:grid-cols-[40%_1fr]" : ""}`}
      >
        <LoginRewardSummary onAward={onAward} />
        {student && (
          <div className="flex min-w-0 items-center gap-2.5 border-t border-border/80 py-4 sm:items-start sm:border-t-0 sm:border-l sm:py-0 sm:pl-7">
            <Icon className="mx-1 size-6 shrink-0 max-[360px]:hidden sm:mt-1 sm:size-[26px]" />
            <div className="min-w-0 flex-1 space-y-2 text-xs leading-5 text-foreground-muted sm:text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-x-1 text-foreground">
                <h3 className="text-sm font-semibold sm:text-[15px]">
                  {t("webCoinsRewards:learning")}
                </h3>
                {active && day.daily_amount && (
                  <span className="break-all text-[13px] font-semibold">
                    +{formatCoins(day.daily_amount)}
                  </span>
                )}
              </div>
              {q.isError ? (
                <p role="alert">
                  {q.error instanceof HttpError && q.error.status === 404
                    ? t("webCoinsRewards:rewards_are_not_available_yet")
                    : t(
                        "webCoinsRewards:could_not_read_reward_status_your_learning_progress_is_unaffected"
                      )}
                  <Button
                    variant="link"
                    size="compact"
                    onClick={() => void q.refetch()}
                  >
                    {t("webCoinsRewards:retry")}
                  </Button>
                </p>
              ) : !day ? (
                <p role="status">
                  {t("webCoinsRewards:loading_reward_status")}
                </p>
              ) : day.status === "awarded" ? (
                <RewardCredit
                  day={day.business_day}
                  amount={day.awarded_amount}
                />
              ) : day.status === "reward_disabled" ? (
                <p>
                  {t(
                    "webCoinsRewards:daily_learning_rewards_are_disabled_completed_learning_is_still_recorded"
                  )}
                </p>
              ) : day.status === "wallet_unavailable" ? (
                <p>
                  {t(
                    "webCoinsRewards:your_wallet_was_paused_or_closed_when_you_qualified_so_no_reward_was_iss"
                  )}
                </p>
              ) : (
                day.minimum_units !== null && (
                  <>
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-border/70"
                      aria-hidden
                    >
                      <div
                        className="h-full rounded-full bg-primary motion-safe:transition-[width] motion-safe:duration-[350ms] motion-safe:ease-out"
                        style={{
                          width: `${(100 * day.qualifying_units) / day.minimum_units}%`
                        }}
                      />
                    </div>
                    <p className="tabular-nums">
                      {t("webCoinsRewards:completed", {
                        v0: day.qualifying_units,
                        v1: String(day.minimum_units)
                      })}
                      {!active &&
                        t(
                          "webCoinsRewards:this_day_s_threshold_was_not_reached"
                        )}
                    </p>
                  </>
                )
              )}
            </div>
            {active && (
              <Button
                asChild
                size="compact"
                className="min-h-11 self-center sm:ml-3 sm:min-h-10"
              >
                <Link href="/student/practice">
                  {t(
                    day.qualifying_units
                      ? "webCoinsRewards:resume"
                      : "webCoinsRewards:start_learning"
                  )}
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
