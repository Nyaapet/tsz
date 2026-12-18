import { useRef } from "react";
import { CircleHelp, X } from "@/icons/WalletActions";
import { modalInDocument, showModal } from "@/lib/show-modal";
import { useWebText } from "@/i18n/client";
import { webCoinsWallet } from "@/i18n/messages/coins/wallet";

export function WalletHelp() {
  const t = useWebText(webCoinsWallet);
  const ref = useRef<HTMLDialogElement>(null);
  const contact = process.env.NEXT_PUBLIC_COINS_SUPPORT_CONTACT?.trim();
  return (
    <>
      <button
        type="button"
        aria-label={t("webCoinsWallet:help")}
        aria-haspopup="dialog"
        className="touch-target rounded-full p-1 text-foreground-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        onClick={() => {
          if (ref.current) void showModal(ref.current);
        }}
      >
        <CircleHelp aria-hidden className="size-4" />
      </button>
      {modalInDocument(
        <dialog
          ref={ref}
          aria-labelledby="wallet-help"
          className="fixed inset-0 m-auto max-h-[88dvh] w-[min(92%,420px)] overflow-auto rounded-3xl bg-surface p-6 text-left text-sm leading-6 text-foreground shadow-xl backdrop:bg-black/35 backdrop:backdrop-blur-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold" id="wallet-help">
              {t("webCoinsWallet:help")}
            </h2>
            <button
              className="flex size-11 items-center justify-center rounded-full hover:bg-muted"
              aria-label={t("webCoinsWallet:close")}
              onClick={() => ref.current?.close()}
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <h3 className="mt-4 font-semibold">{t("webCoinsWallet:earn")}</h3>
          <p className="mt-1 text-foreground-muted">
            {t("webCoinsWallet:sources")}
          </p>
          <h3 className="mt-4 font-semibold">{t("webCoinsWallet:use")}</h3>
          <p className="mt-1 text-foreground-muted">
            {t(
              "webCoinsWallet:tip_another_author_s_published_word_list_when_all_its_entries_are_availa"
            )}
          </p>
          <p className="mt-2 text-foreground-muted">
            {t("webCoinsWallet:audio")}
          </p>
          <h3 className="mt-4 font-semibold">
            {t("webCoinsWallet:contact_support_to_purchase")}
          </h3>
          <p className="mt-1 break-words text-foreground-muted">
            {contact ||
              t(
                "webCoinsWallet:support_contact_details_are_not_configured_check_platform_announcements"
              )}
          </p>
          <p className="mt-2 text-foreground-muted">
            {t(
              "webCoinsWallet:purchases_are_verified_manually_by_support_online_payments_and_withdrawa"
            )}
          </p>
        </dialog>
      )}
    </>
  );
}
