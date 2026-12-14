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

export function ClassCode({ code }: { code: string }) {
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
    <div className="relative">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3 rounded-2xl bg-muted/70 py-1.5 pl-4 pr-2">
        <span className="text-sm text-foreground-muted">
          {t("webClass:code")}
        </span>
        <span className="select-all text-lg font-semibold tracking-widest">
          {code}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto min-w-10 min-h-10 gap-1.5 px-2 text-primary sm:min-h-8 sm:px-3"
          onClick={() => void copy()}
          aria-live="polite"
        >
          {status === "copied" ? (
            <>
              <Check className="size-4" aria-hidden />
              <span className="max-sm:sr-only">{t("webClass:copied")}</span>
            </>
          ) : (
            <>
              <Copy className="size-4" aria-hidden />
              <span className="max-sm:sr-only">{t("webClass:copy")}</span>
            </>
          )}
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
