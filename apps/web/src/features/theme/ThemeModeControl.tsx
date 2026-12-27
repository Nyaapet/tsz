"use client";
import { localText } from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webTheme } from "@/i18n/messages/theme";

import { Monitor, Moon, Sun } from "@/icons";
import { useTheme } from "./useTheme";
import { Button as UIAction, Theme } from "@nyaapet/ui";
import "@nyaapet/ui/styles.css";
import type { CSSProperties } from "react";

const MODES = [
  { value: "light", label: localText(webTheme, "webTheme:light"), Icon: Sun },
  { value: "dark", label: localText(webTheme, "webTheme:dark"), Icon: Moon },
  {
    value: "system",
    label: localText(webTheme, "webTheme:system"),
    Icon: Monitor
  }
] as const;

const themeUiStyle = {
  "--ny-fill": "rgb(var(--ch-primary))",
  "--ny-ink": "rgb(var(--ch-primary))",
  "--ny-text": "rgb(var(--ch-foreground))",
  "--ny-muted": "rgb(var(--ch-foreground-muted))",
  "--ny-surface": "rgb(var(--ch-surface))",
  "--ny-border": "rgb(var(--ch-border))"
} as CSSProperties;

// 外观三段切换：浅色 / 深色 / 跟随系统。
export function ThemeModeControl() {
  const uiText = useWebText(webTheme);
  const { theme, resolved, setTheme } = useTheme();
  return (
    <Theme mode={resolved} style={themeUiStyle}>
      <fieldset>
        <legend className="mb-2 ml-4 text-sm font-medium">
          {uiText("webTheme:appearance")}
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-full border border-border/60 bg-muted p-1">
          {MODES.map(({ value, label, Icon }) => (
            <UIAction
              key={value}
              variant="ghost"
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
              className="min-h-11 w-full !rounded-full !px-1 whitespace-normal !text-foreground-muted transition-[color,background-color,box-shadow] duration-200 hover:!text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-9 aria-pressed:!bg-surface aria-pressed:!text-foreground aria-pressed:!shadow-[0_2px_8px_rgb(0_0_0/0.06)]"
            >
              <Icon className="size-4" strokeWidth={1.5} aria-hidden />
              {uiText(label)}
            </UIAction>
          ))}
        </div>
      </fieldset>
    </Theme>
  );
}
