"use client";
import { Sun, Moon } from "@/icons";
import { useWebText } from "@/i18n/client";
import { webTheme } from "@/i18n/messages/theme";

import { cn } from "@nyaapet/ui/lib/cn";
import { useTheme } from "./useTheme";

// 明/暗切换按钮。Apple 风圆形细描边,点击在两套主题间翻转。
// 图标由 useTheme 驱动:SSR 与水合首帧都是浅色快照(月亮),水合完成后
// useSyncExternalStore 以真实主题重渲染 —— 快照一致,无需 suppressHydrationWarning。
export function ThemeToggle({ className = "" }: { className?: string }) {
  const uiText = useWebText(webTheme);
  const { resolved, toggle } = useTheme();
  const isDark = resolved === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        isDark
          ? uiText("webTheme:switch_to_light_mode")
          : uiText("webTheme:switch_to_dark_mode")
      }
      title={
        isDark ? uiText("webTheme:light_mode") : uiText("webTheme:dark_mode")
      }
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-foreground-muted transition hover:bg-muted hover:text-foreground",
        className
      )}
    >
      {isDark ? (
        // 太阳（点击回到浅色）
        <Sun className="h-4 w-4" strokeWidth={2} />
      ) : (
        // 月亮（点击进入深色）
        <Moon className="h-4 w-4" strokeWidth={2} />
      )}
    </button>
  );
}
