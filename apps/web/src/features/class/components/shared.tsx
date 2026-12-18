"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@tsz/ui/components";
import { useWebText } from "@/i18n/client";
import { useUserStore } from "@/stores/user";
import { webClass } from "@/i18n/messages/class";

export function useCurrentSession(userId: string) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return useCallback(
    () => mounted.current && useUserStore.getState().user?.id === userId,
    [userId]
  );
}

export function useSearch(saved?: { input: string; page: number }) {
  const [input, setInput] = useState(saved?.input ?? "");
  const [q, setQ] = useState(saved?.input.trim() ?? "");
  const [page, setPage] = useState(saved?.page ?? 1);
  useEffect(() => {
    const timer = setTimeout(() => setQ(input.trim()), 220);
    return () => clearTimeout(timer);
  }, [input]);
  function change(value: string) {
    setInput(value);
    setPage(1);
    if (!value.trim()) setQ("");
  }
  return { input, q, page, setPage, change, waiting: q !== input.trim() };
}

export function ClassCode({
  code,
  compact = false
}: {
  code: string;
  compact?: boolean;
}) {
  const t = useWebText(webClass);
  const [status, setStatus] = useState<"copied" | "manual">();
  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus(undefined), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div className={compact ? "min-w-0" : "relative flex-1"}>
      <div className="flex flex-wrap items-center gap-x-2 text-sm text-foreground-muted">
        <span className={compact ? "sr-only" : undefined}>
          {t("webClass:code")}
        </span>
        <span className="select-all font-semibold tracking-wider">{code}</span>
        <Button
          variant="ghost"
          size="sm"
          className={
            compact
              ? "touch-target px-1"
              : "ml-auto min-h-11 gap-1.5 px-2 sm:min-h-8"
          }
          onClick={() => void copy()}
          aria-live="polite"
        >
          {status === "copied" ? (
            <Check className="size-4" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
          <span className={compact ? "sr-only" : undefined}>
            {t(status === "copied" ? "webClass:copied" : "webClass:copy")}
          </span>
        </Button>
      </div>
      {status === "manual" && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t("webClass:manual")}
        </p>
      )}
    </div>
  );
}
