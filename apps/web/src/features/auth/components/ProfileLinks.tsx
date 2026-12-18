import type { ReactNode } from "react";
import Link from "next/link";
import type { MeResponse } from "@tsz/types";
import { formatCoins } from "@tsz/shared/format";
import {
  Popover,
  PopoverTrigger,
  PopoverClose,
  PopoverContent
} from "@tsz/ui/components";
import {
  BookOpen,
  Coins,
  ChevronRight,
  SlidersHorizontal,
  Sun,
  UserPlus,
  ShieldCheck,
  X
} from "@/icons";
import { useWordLists } from "@/features/wordlist/hooks/useWordLists";
import { useCoinWallet } from "@/features/coins/useCoinWallet";
import { LearningPreferences } from "@/features/student-home/LearningPreferences";
import { ThemeModeControl } from "@/features/theme/ThemeModeControl";
import { useTheme } from "@/features/theme/useTheme";
import { InterfaceLanguage } from "@/i18n/InterfaceLanguage";
import { useWebLocale, useWebText } from "@/i18n/client";
import { webAuthProfile } from "@/i18n/messages/auth/profile";
import { webHomeAccount } from "@/i18n/messages/home/account";
import { webTheme } from "@/i18n/messages/theme";

const row =
  "flex w-full min-h-14 sm:min-h-16 gap-3 sm:gap-4 items-center px-4 sm:px-6 py-2 text-left text-sm sm:text-base font-medium transition-colors hover:bg-primary-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";
const arrow = (
  <ChevronRight
    aria-hidden
    className="size-4 shrink-0 text-foreground-subtle"
  />
);
const heading =
  "mb-3 mt-6 sm:mt-8 text-base sm:text-lg font-bold tracking-tight";
const loading = (
  <span className="block h-4 w-16 rounded bg-muted motion-safe:animate-pulse" />
);

function Preference({
  icon,
  title,
  summary,
  children
}: {
  icon: ReactNode;
  title: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const home = useWebText(webHomeAccount);
  return (
    <Popover>
      <PopoverTrigger className={row}>
        {icon}
        <span className="mr-auto">{title}</span>
        <span className="max-w-[48%] text-right text-xs font-normal text-foreground-muted sm:text-sm">
          {summary}
        </span>
        {arrow}
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={title} className="rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <PopoverClose
            aria-label={home("webHomeAccount:close_preferences")}
            className="inline-flex size-11 items-center justify-center rounded-full bg-muted hover:text-primary"
          >
            <X className="size-4" aria-hidden />
          </PopoverClose>
        </div>
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function ProfileLinks({
  userId,
  student,
  settings
}: {
  userId: string;
  student: boolean;
  settings: MeResponse["learning_settings"];
}) {
  const text = useWebText(webAuthProfile);
  const home = useWebText(webHomeAccount);
  const themeText = useWebText(webTheme);
  const { theme } = useTheme();
  const locale = useWebLocale();
  const lists = useWordLists(true);
  const wallet = useCoinWallet(userId);
  const total = lists.data?.pagination.total;
  const assets = [
    {
      href: "/account/wordlists",
      Icon: BookOpen,
      title: text("webAuthProfile:my_word_lists"),
      value: lists.isError
        ? null
        : total === undefined
          ? loading
          : total === 0
            ? text("webAuthProfile:no_lists")
            : text("webAuthProfile:lists_total", {
                v0: total.toLocaleString(locale)
              })
    },
    {
      href: "/account/coins",
      Icon: Coins,
      title: text("webAuthProfile:my_coins"),
      value: wallet.isError
        ? home("webHomeAccount:balance_unavailable")
        : wallet.isPending
          ? loading
          : formatCoins(wallet.data.balance)
    }
  ];
  return (
    <>
      <h2 className={heading}>{text("webAuthProfile:assets")}</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {assets.map(({ href, Icon, title, value }) => (
          <Link
            key={href}
            href={href}
            className="glass grid grid-cols-[1fr_auto] items-center gap-2 rounded-3xl p-4 transition-colors hover:border-primary/30 focus-visible:outline-2 focus-visible:outline-primary sm:flex sm:gap-4 sm:p-6"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-muted text-primary sm:size-12">
              <Icon className="size-5 sm:size-6" aria-hidden />
            </span>
            <span className="col-span-2 row-start-2 mr-auto min-w-0 text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">
              {title}
              <span
                aria-live="polite"
                className="mt-1 block min-h-4 text-xs font-normal text-foreground-muted tabular-nums sm:text-sm"
              >
                {value}
              </span>
            </span>
            {arrow}
          </Link>
        ))}
      </div>
      <h2 className={heading}>{text("webAuthProfile:personal_settings")}</h2>
      <div className="glass divide-y divide-border/60 overflow-hidden rounded-3xl">
        {student && (
          <Preference
            icon={<SlidersHorizontal className="size-5 shrink-0" aria-hidden />}
            title={text("webAuthProfile:study_preferences")}
            summary={
              settings && (
                <>
                  <span>{settings.cefr_level}</span> ·{" "}
                  <span>
                    {text(
                      settings.english_variant === "BrE"
                        ? "webCommon:shared_british"
                        : "webCommon:shared_american"
                    )}
                  </span>
                </>
              )
            }
          >
            <LearningPreferences
              userId={userId}
              accentOnly
              returnTo="/account"
            />
            {settings && (
              <p className="mt-3 text-xs text-foreground-muted">
                {text("webAuthProfile:level_help")}
              </p>
            )}
          </Preference>
        )}
        <Preference
          icon={<Sun className="size-5 shrink-0" aria-hidden />}
          title={home("webHomeAccount:display_language")}
          summary={
            <>
              {themeText(`webTheme:${theme}`)} ·{" "}
              {locale === "zh-Hans"
                ? text("webAuthProfile:short_simplified")
                : locale === "zh-Hant"
                  ? text("webAuthProfile:short_traditional")
                  : locale}
            </>
          }
        >
          <div className="space-y-6">
            <ThemeModeControl />
            <InterfaceLanguage />
          </div>
        </Preference>
        <Link href="/account/invitations" className={row}>
          <UserPlus className="size-5 shrink-0" aria-hidden />
          <span className="mr-auto">
            {text("webAuthProfile:invite_friends")}
          </span>
          {arrow}
        </Link>
        <Link href="/account/security" className={row}>
          <ShieldCheck className="size-5 shrink-0" aria-hidden />
          <span className="mr-auto">
            {text("webAuthProfile:account_security")}
          </span>
          {arrow}
        </Link>
      </div>
    </>
  );
}
