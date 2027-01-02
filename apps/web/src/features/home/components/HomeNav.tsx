"use client";
import { useWebText } from "@/i18n/client";
import { webHomeLanding as webHome } from "@/i18n/messages/home/landing";

import Link from "next/link";
import { Button } from "@nyaapet/ui/components";
import { useState } from "react";
import {
  AccountControls,
  type TopbarPanel
} from "@/features/shell/AccountControls";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";
import { BrandMark } from "./BrandMark";
import { useUserStore } from "@/stores/user";

// 吸顶导航：品牌与公开入口沿同一基线排列。
// 已登录时工作台和账户入口收进右上角头像菜单,不再平铺在顶栏。
export function HomeNav() {
  const user = useUserStore((s) => s.user);
  return <HomeNavContent key={user?.id ?? "guest"} />;
}

function HomeNavContent() {
  const uiText = useWebText(webHome);
  const user = useUserStore((s) => s.user);
  const hydrated = useUserStore((s) => s.hydrated);
  const identity = useTeacherIdentity();
  const [panel, setPanel] = useState<TopbarPanel>(null);
  const studying =
    !!user && user.roles.includes("student") && identity.identity !== "teacher";

  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-surface/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-2 sm:px-6">
        <Link
          href="/"
          prefetch={hydrated ? null : false}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 max-[360px]:gap-1 rounded-sm text-base sm:text-xl font-bold tracking-tight text-foreground transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <BrandMark />
          {uiText("webHomeLanding:brand")}
        </Link>

        <div className="flex items-center gap-1 sm:gap-3">
          <nav
            aria-label={uiText("webHomeLanding:main_navigation")}
            className="flex items-center gap-0 sm:gap-2"
          >
            <Link
              href="/wordlists"
              prefetch={hydrated ? null : false}
              className="inline-flex min-h-11 items-center rounded-full px-1.5 max-[360px]:px-1 text-sm sm:px-3 font-medium tracking-normal sm:tracking-wide text-foreground-muted transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            >
              {uiText("webHomeLanding:word_lists")}
            </Link>
            <Link
              href="/dictionary"
              prefetch={hydrated ? null : false}
              className="inline-flex min-h-11 items-center rounded-full px-1.5 max-[360px]:px-1 text-sm sm:px-3 font-medium tracking-normal sm:tracking-wide text-foreground-muted transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            >
              {uiText("webHomeLanding:dictionary")}
            </Link>
            {/* 会话恢复完成前占位,避免登录态闪烁与布局抖动 */}
            {!hydrated ? (
              <span className="h-11 w-14" aria-hidden />
            ) : (
              !user && (
                <Button
                  asChild
                  variant="secondary"
                  size="lg"
                  className="min-w-11 px-0 py-0 tracking-normal hover:bg-muted hover:text-primary max-sm:bg-transparent max-sm:hover:bg-transparent max-sm:whitespace-normal max-sm:leading-4 sm:px-4 sm:tracking-wide"
                >
                  <Link href="/login">
                    <span className="inline-flex min-h-8 items-center rounded-full bg-muted px-2.5 text-center max-[360px]:px-2 sm:min-h-0 sm:bg-transparent sm:px-0">
                      {uiText("webHomeLanding:sign_in")}
                    </span>
                  </Link>
                </Button>
              )
            )}
          </nav>
          {hydrated && (
            <AccountControls
              panel={panel}
              setPanel={setPanel}
              studying={studying}
              guestPreferences
            />
          )}
        </div>
      </div>
    </header>
  );
}
