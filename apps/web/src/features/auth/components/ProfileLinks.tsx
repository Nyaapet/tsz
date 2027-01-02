import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMedia } from "@/features/wordlist/hooks/useMedia";
import { modalInDocument, showModal } from "@/lib/show-modal";
import Link from "next/link";
import type { MeResponse } from "@tsz/types";
import { formatCoins } from "@tsz/shared/format";
import {
  Popover,
  PopoverTrigger,
  PopoverClose,
  PopoverContent
} from "@nyaapet/ui/components";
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
  "flex w-full min-h-15 sm:min-h-[74px] gap-3 sm:gap-4 items-center px-4 sm:px-6 py-2 text-left text-sm sm:text-base font-medium transition-colors hover:bg-primary-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";
const arrow = (
  <ChevronRight
    aria-hidden
    className="size-4 shrink-0 text-foreground-subtle"
  />
);
const heading =
  "mb-2 mt-5 sm:mb-3 sm:mt-7 text-base sm:text-lg font-bold tracking-tight";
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
  const compact = useMedia("(max-width: 639px)");
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!compact || !open || !element) return;
    if (!element.open) void showModal(element);
    return () => {
      if (element.open) element.close();
    };
  }, [compact, open]);
  const trigger = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground-muted">
        {icon}
      </span>
      <span className="mr-auto">{title}</span>
      <span className="max-w-[48%] text-right text-xs font-normal text-foreground-muted sm:text-sm">
        {summary}
      </span>
      {arrow}
    </>
  );
  const close = (
    <button
      type="button"
      aria-label={home("webHomeAccount:close_preferences")}
      className="inline-flex size-11 items-center justify-center rounded-full bg-muted hover:text-primary"
      onClick={compact ? () => dialog.current?.close() : undefined}
    >
      <X className="size-4" aria-hidden />
    </button>
  );
  const content = (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold">{title}</h3>
        {compact ? close : <PopoverClose asChild>{close}</PopoverClose>}
      </div>
      {children}
    </>
  );
  if (compact)
    return (
      <>
        <button
          type="button"
          className={row}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {trigger}
        </button>
        {modalInDocument(
          <dialog
            ref={dialog}
            onClose={() => setOpen(false)}
            aria-label={title}
            className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border-0 bg-surface p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground backdrop:bg-black/30"
            onClick={(event) => {
              if (
                event.target === event.currentTarget &&
                event.clientY < event.currentTarget.getBoundingClientRect().top
              )
                event.currentTarget.close();
            }}
          >
            {open && content}
          </dialog>
        )}
      </>
    );
  return (
    <Popover>
      <PopoverTrigger className={row}>{trigger}</PopoverTrigger>
      <PopoverContent align="end" aria-label={title} className="rounded-3xl">
        {content}
      </PopoverContent>
    </Popover>
  );
}

export function ProfileLinks({
  userId,
  student,
  securitySummary,
  settings
}: {
  userId: string;
  student: boolean;
  securitySummary: string;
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
      href: null,
      Icon: BookOpen,
      number:
        !lists.isError && total !== undefined
          ? total.toLocaleString(locale)
          : null,
      color: "text-primary",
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
      number: wallet.isSuccess
        ? BigInt(wallet.data.balance).toLocaleString(locale)
        : null,
      color: "text-amber-500",
      title: text("webAuthProfile:my_coins"),
      value: wallet.isError
        ? home("webHomeAccount:balance_unavailable")
        : wallet.isPending
          ? loading
          : formatCoins(wallet.data.balance)
    }
  ];
  return (
    <div className="grid gap-x-7 md:grid-cols-2">
      <section className="min-w-0">
        <h2 className={heading}>{text("webAuthProfile:assets")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {assets.map(({ href, Icon, title, value, number, color }) => {
            const card =
              "glass flex min-w-0 flex-col gap-1 rounded-3xl p-4 sm:p-5";
            const content = (
              <>
                <span className="mb-1 flex items-center justify-between">
                  <Icon className={"size-7 sm:size-8 " + color} aria-hidden />
                  {href && arrow}
                </span>
                <span
                  aria-live="polite"
                  className="flex min-h-8 items-center text-xs text-foreground-muted tabular-nums sm:text-sm"
                >
                  {number && (
                    <span
                      aria-hidden
                      className="text-2xl leading-tight font-bold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-[28px]"
                    >
                      {number}
                    </span>
                  )}
                  <span className={number ? "sr-only" : undefined}>
                    {value}
                  </span>
                </span>
                <span className="text-sm text-foreground-muted">{title}</span>
              </>
            );
            return href ? (
              <Link
                key={title}
                href={href}
                className={
                  card +
                  " transition-colors hover:border-primary/30 focus-visible:outline-2 focus-visible:outline-primary"
                }
              >
                {content}
              </Link>
            ) : (
              <div key={title} className={card}>
                {content}
              </div>
            );
          })}
        </div>
        <Link
          href="/account/invitations"
          className={row + " glass mt-3 rounded-3xl sm:min-h-16"}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-muted text-primary">
            <UserPlus className="size-5" aria-hidden />
          </span>
          <span className="mr-auto">
            {text("webAuthProfile:invite_friends")}
          </span>
          {arrow}
        </Link>
      </section>
      <section className="min-w-0">
        <h2 className={heading}>{text("webAuthProfile:personal_settings")}</h2>
        <div className="glass divide-y divide-border/60 overflow-hidden rounded-3xl">
          {student && (
            <Preference
              icon={
                <SlidersHorizontal className="size-5 shrink-0" aria-hidden />
              }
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
              {settings && settings.cefr_level !== "Pre-A1" && (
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
          <Link href="/account/security" className={row}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground-muted">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <span className="mr-auto">
              {text("webAuthProfile:account_security")}
            </span>
            <span className="max-w-[48%] text-right text-xs font-normal text-foreground-muted sm:text-sm">
              {securitySummary}
            </span>
            {arrow}
          </Link>
        </div>
      </section>
    </div>
  );
}
