"use client";
import { useId, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useWebText } from "@/i18n/client";
import { webSupport } from "@/i18n/messages/support";
import { modalInDocument, showModal } from "@/lib/show-modal";
import { contact as defaults, type Contact } from "./config";
import { useTheme } from "@/features/theme/useTheme";
import { Button as UIAction, Theme } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import type { CSSProperties } from "react";

const item =
  "inline-flex min-h-11 items-center rounded-lg px-2.5 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary";
const supportUiStyle = {
  "--ny-fill": "rgb(var(--ch-primary))",
  "--ny-ink": "rgb(var(--ch-primary))",
  "--ny-text": "rgb(var(--ch-foreground))",
  "--ny-muted": "rgb(var(--ch-foreground-muted))",
  "--ny-surface": "rgb(var(--ch-surface))",
  "--ny-border": "rgb(var(--ch-border))"
} as CSSProperties;

export function SupportLinks({
  contact = defaults,
  auth = false,
  account = false
}: {
  contact?: Contact;
  auth?: boolean;
  account?: boolean;
}) {
  const t = useWebText(webSupport);
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const phone = contact.phone?.trim();
  const qr = contact.qr?.trim();
  const hours = contact.hours?.trim();
  const group = contact.group?.trim() || t("webSupport:group");
  const { resolved } = useTheme();
  return (
    <Theme mode={resolved} style={supportUiStyle}>
      <nav
        aria-label={t("webSupport:links")}
        className="flex flex-wrap items-center justify-center text-sm font-medium text-foreground-muted"
      >
        <UIAction
          variant="ghost"
          aria-haspopup="dialog"
          className={`${item} !px-2.5 !rounded-lg !text-foreground-muted hover:!text-primary`}
          onClick={() => {
            if (ref.current) void showModal(ref.current);
          }}
        >
          {t("webSupport:contact")}
        </UIAction>
        {(["terms", "privacy"] as const).map((key) => (
          <Link
            key={key}
            className={item}
            href={`/${key}${account ? "?from=account" : ""}`}
            target={auth ? "_blank" : undefined}
            rel={auth ? "noopener" : undefined}
          >
            {t(`webSupport:${key}`)}
          </Link>
        ))}
      </nav>
      {modalInDocument(
        <dialog
          ref={ref}
          aria-labelledby={id}
          style={supportUiStyle}
          className="fixed inset-0 m-auto max-h-[88dvh] w-[min(92%,420px)] overflow-auto rounded-3xl bg-surface p-0 text-center text-base text-foreground shadow-xl backdrop:bg-black/35 backdrop:backdrop-blur-sm"
        >
          <h2
            id={id}
            className="border-b border-border py-4 text-lg font-semibold"
          >
            {t("webSupport:contact")}
          </h2>
          <div className="space-y-3 px-6 py-8 wrap-anywhere">
            {phone && (
              <div className="font-semibold">
                {t("webSupport:phone")}{" "}
                <a
                  className="inline-flex min-h-11 items-center text-primary hover:underline"
                  href={`tel:${phone}`}
                >
                  {phone}
                </a>
              </div>
            )}
            {hours && (
              <div className="text-sm text-foreground-muted">
                {t("webSupport:hours")} {hours}
              </div>
            )}
            {qr && (
              <figure>
                <Image
                  unoptimized
                  src={qr}
                  width={160}
                  height={160}
                  alt={group}
                  className="mx-auto rounded-xl bg-white p-2"
                />
                <figcaption className="mt-2 font-medium">{group}</figcaption>
              </figure>
            )}
            {!phone && !qr && (
              <div className="text-foreground-muted">
                {t("webSupport:missing")}
              </div>
            )}
          </div>
          <UIAction
            variant="ghost"
            className="w-full !rounded-none border-t border-border py-4 font-medium !text-foreground hover:!bg-muted focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary"
            onClick={() => ref.current?.close()}
          >
            {t("webSupport:close")}
          </UIAction>
        </dialog>
      )}
    </Theme>
  );
}
