"use client";
import { SupportLinks } from "@/features/support/SupportLinks";
import { Theme } from "@nyaapet/ui";
import { useTheme } from "@/features/theme/useTheme";

import { useWebText } from "@/i18n/client";
import { webAuthAccess as webAuth } from "@/i18n/messages/auth/access";
import Link from "next/link";
import { BrandMark } from "@/features/home/components/BrandMark";
import type { CSSProperties, ReactNode } from "react";
import styles from "./AuthShell.module.css";
import { AuthBranding } from "./AuthBranding";

export const authTabClass =
  "rounded-xl px-2 text-sm duration-[180ms] data-[state=active]:font-semibold data-[state=active]:text-primary";

// 登录、注册、找回密码共用骨架：桌面端左侧品牌区，右侧表单；窄屏让表单独占内容区。
export function AuthShell({ children }: { children: ReactNode }) {
  const uiText = useWebText(webAuth);
  const { resolved } = useTheme();
  const authUiStyle = {
    "--ny-fill": "rgb(var(--ch-primary))",
    "--ny-ink": "rgb(var(--ch-primary))",
    "--ny-text": "rgb(var(--ch-foreground))",
    "--ny-muted": "rgb(var(--ch-foreground-muted))",
    "--ny-surface": "rgb(var(--ch-surface))",
    "--ny-border": "rgb(var(--ch-border))"
  } as CSSProperties;
  return (
    <main className={styles.shell}>
      <section
        className={styles.brandRail}
        aria-label={uiText("webAuthAccess:brand")}
      >
        <Link href="/" className={styles.railBrand}>
          <span className={styles.railBrandMark}>
            <BrandMark className="scale-90" />
          </span>
          {uiText("webAuthAccess:brand")}
        </Link>
        <AuthBranding />
      </section>
      <section className={styles.formPanel}>
        <header className={styles.mobileHeader}>
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-sm text-lg font-bold tracking-tight text-foreground transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <span className="grid size-8 place-items-center rounded-[10px] bg-primary text-primary-foreground">
              <BrandMark className="scale-90" />
            </span>
            {uiText("webAuthAccess:brand")}
          </Link>
        </header>
        <Theme
          mode={resolved}
          style={authUiStyle}
          className={`${styles.card} [&_input]:h-12 [&_input]:rounded-[14px] [&_input]:text-base [&_input]:placeholder:text-sm [&_label]:ml-0 [&_p[id$=-message]]:mx-0 [&_p[id$=-message]]:mt-1.5 [&_p[id$=-message]]:text-[13px] [&_p[id$=-message]]:wrap-anywhere`}
        >
          {children}
        </Theme>
        <footer className={styles.footer}>
          <SupportLinks auth />
        </footer>
      </section>
    </main>
  );
}
