"use client";
import { TriangleAlert } from "@/icons";
import { useWebText } from "@/i18n/client";
import { webApp } from "@/i18n/messages/app";

import { useEffect } from "react";
import { getReloadProtection, isResourceError } from "@tsz/shared/recovery";

import { Button as ExistingButton } from "@nyaapet/ui/components";
import { Button as UIAction, Theme } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import { useTheme } from "@/features/theme/useTheme";
import type { CSSProperties } from "react";
import Link from "next/link";
import { PageNotice } from "@/features/shell/Page";

const errorUiStyle = {
  "--ny-fill": "rgb(var(--ch-primary))",
  "--ny-ink": "rgb(var(--ch-primary))",
  "--ny-text": "rgb(var(--ch-foreground))",
  "--ny-muted": "rgb(var(--ch-foreground-muted))",
  "--ny-surface": "rgb(var(--ch-surface))",
  "--ny-border": "rgb(var(--ch-border))"
} as CSSProperties;

// 捕获 (main) 分组内的渲染错误。只覆盖同级及以下,不捕获自身 layout 的错误
// (那是 global-error 的职责)。
export default function MainError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const uiText = useWebText(webApp);
  const { resolved } = useTheme();
  const resourceError = isResourceError(error);
  useEffect(() => {
    if (resourceError) window.dispatchEvent(new Event("tsz:resource-error"));
  }, [resourceError]);
  return (
    <PageNotice tone="error">
      <div className="flex flex-col items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary-muted text-primary [&_svg]:size-5">
          <TriangleAlert size="100%" strokeWidth={1.9} />
        </span>
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          {resourceError
            ? uiText("webApp:page_resources_could_not_be_loaded")
            : uiText("webApp:this_page_cannot_be_displayed")}
        </h2>
        <p>
          {resourceError
            ? uiText(
                "webApp:check_your_connection_and_reload_backed_up_edits_can_be_restored_on_the"
              )
            : uiText(
                "webApp:reload_to_continue_if_the_problem_persists_try_again_later"
              )}
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
          {/* 资源已失效时 reset() 会再撞一次同一个 chunk,必须整页重载。 */}
          <Theme mode={resolved} style={errorUiStyle}>
            <UIAction
              variant="primary"
              onClick={(event) =>
                getReloadProtection(window).requestNavigation(
                  resourceError ? () => window.location.reload() : reset,
                  "retry",
                  resourceError ? event.nativeEvent : undefined
                )
              }
            >
              {resourceError ? uiText("webApp:reload") : uiText("webApp:retry")}
            </UIAction>
          </Theme>
          <ExistingButton variant="ghost" asChild>
            <Link
              href="/"
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                getReloadProtection(window).requestNavigation(
                  () => window.location.assign("/"),
                  "retry",
                  event.nativeEvent
                );
              }}
            >
              {uiText("webApp:go_to_home")}
            </Link>
          </ExistingButton>
        </div>
      </div>
    </PageNotice>
  );
}
