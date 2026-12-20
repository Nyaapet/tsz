import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/features/shell/Page";
import { ArrowLeft } from "@/icons";
import { webSupport } from "@/i18n/messages/support";
import { getServerWebText } from "@/i18n/server";
import { documents } from "./config";

type Policy = keyof typeof documents;

export async function policyMetadata(kind: Policy): Promise<Metadata> {
  const t = await getServerWebText(webSupport);
  return {
    title: t(`webSupport:${kind}`),
    alternates: { canonical: `/${kind}` },
    robots: documents[kind].body.trim() ? undefined : { index: false }
  };
}

export async function PolicyPage({
  kind,
  from
}: {
  kind: Policy;
  from?: string | string[];
}) {
  const t = await getServerWebText(webSupport);
  const { title, body } = documents[kind];
  return (
    <main>
      <PageShell>
        <header className="mb-6 grid grid-cols-[1fr_auto_1fr] items-center">
          <Link
            href={from === "account" ? "/account" : "/"}
            className="inline-flex min-h-11 items-center gap-1 justify-self-start rounded-lg text-sm font-medium text-foreground-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowLeft aria-hidden size={18} />
            {t("webSupport:back")}
          </Link>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {t(`webSupport:${kind}`)}
          </h1>
        </header>
        <article className="rounded-3xl border border-border/60 bg-surface p-6 wrap-anywhere sm:p-10">
          {body.trim() ? (
            <>
              {title.trim() && (
                <h2 className="mb-5 text-lg font-semibold">{title}</h2>
              )}
              <div className="whitespace-pre-wrap text-base leading-8 text-foreground-muted">
                {body}
              </div>
            </>
          ) : (
            <p className="py-12 text-center text-foreground-muted">
              {t("webSupport:missing")}
            </p>
          )}
        </article>
      </PageShell>
    </main>
  );
}
