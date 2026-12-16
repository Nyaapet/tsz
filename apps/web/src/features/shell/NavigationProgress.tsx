"use client";
import { useLayoutEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { navigationStart } from "@/lib/navigation";
import { useWebText } from "@/i18n/client";
import { webApp } from "@/i18n/messages/app";

export function NavigationProgress() {
  const path = usePathname() + "?" + useSearchParams().toString();
  return <PathProgress key={path} path={path} />;
}

function PathProgress({ path }: { path: string }) {
  const t = useWebText(webApp);
  const [visible, setVisible] = useState(false);
  useLayoutEffect(() => {
    let delay: number | undefined;
    let timeout: number | undefined;
    function clear() {
      window.clearTimeout(delay);
      window.clearTimeout(timeout);
    }
    function start(event: Event) {
      clear();
      if ((event as CustomEvent<string>).detail === path) {
        setVisible(false);
        return;
      }
      delay = window.setTimeout(() => setVisible(true), 200);
      // 路由被中断时不一定有新路径提交。
      timeout = window.setTimeout(() => setVisible(false), 30000);
    }
    window.addEventListener(navigationStart, start);
    return () => {
      clear();
      window.removeEventListener(navigationStart, start);
    };
  }, [path]);
  return visible ? (
    <div
      role="progressbar"
      aria-label={t("webApp:loading")}
      className="navigation-progress"
    />
  ) : null;
}
