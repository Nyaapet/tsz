import { useEffect, useRef } from "react";
import { History, Search, X } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { POS_ABBR } from "./reading";
import type { SuggestionRow } from "./DictionarySearch";

export function SuggestionPanel({
  rows,
  prefix,
  selected,
  submit,
  remove,
  clear
}: {
  rows: SuggestionRow[];
  prefix: string;
  selected: number;
  submit: (term: string) => void;
  remove: (term: string) => void;
  clear: () => void;
}) {
  const t = useWebText(webDictionary);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    function fit() {
      const el = panel.current;
      if (!el) return;
      const bottom = viewport
        ? viewport.height + viewport.offsetTop
        : window.innerHeight;
      el.style.setProperty(
        "--available",
        Math.max(100, bottom - el.getBoundingClientRect().top - 12) + "px"
      );
    }
    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, []);
  useEffect(() => {
    if (selected >= 0)
      document
        .getElementById("suggestion-" + selected)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [selected]);
  return (
    <div
      ref={panel}
      className="motion-safe:animate-[popover-in_100ms_ease-out] absolute flex flex-col inset-x-0 top-full z-30 mt-2 max-h-[min(var(--available,50dvh),17rem)] overflow-hidden overscroll-contain rounded-2xl border border-border bg-surface p-1.5 shadow-float md:max-h-[min(var(--available,50dvh),22rem)]"
      onMouseDown={(e) => e.preventDefault()}
    >
      {!prefix && (
        <div className="flex shrink-0 items-center justify-between px-2.5 text-sm text-foreground-muted">
          {t("webDictionary:recent")}
          <Button variant="ghost" type="button" size="compact" onClick={clear}>
            {t("webDictionary:lookup_clear")}
          </Button>
        </div>
      )}
      {rows[0]?.correction && (
        <div
          id="dictionary-correction"
          className="shrink-0 px-3 py-2 text-sm text-foreground-muted"
        >
          {t("webDictionary:lookup_correct")}
        </div>
      )}
      <div
        role="listbox"
        id="dictionary-suggestions"
        aria-label={t("webDictionary:suggestions")}
        className="min-h-0 max-h-52 overflow-y-auto overscroll-contain md:max-h-72"
      >
        {rows.map((item, i) => {
          const Icon = item.recent ? History : Search;
          const n = item.term.toLowerCase().startsWith(prefix)
            ? prefix.length
            : 0;
          return (
            <div key={item.term} className="relative">
              <button
                type="button"
                tabIndex={-1}
                role="option"
                id={"suggestion-" + i}
                aria-selected={i === selected}
                aria-describedby={
                  item.correction ? "dictionary-correction" : undefined
                }
                className={cn(
                  "flex min-h-13 w-full items-center gap-2 rounded-xl px-3 text-left transition-colors duration-75 hover:bg-primary-muted md:min-h-12 md:gap-3",
                  i === selected && "bg-primary-muted",
                  !prefix && "pr-12"
                )}
                onClick={() => submit(item.term)}
              >
                <Icon
                  aria-hidden
                  className="size-[18px] shrink-0 text-foreground-muted"
                />
                <span
                  className={cn(
                    "tsz-words truncate text-base",
                    item.gloss && "max-w-[55%] shrink-0"
                  )}
                >
                  <span className="font-medium text-primary">
                    {item.term.slice(0, n)}
                  </span>
                  {item.term.slice(n)}
                </span>
                {item.gloss && (
                  <span className="min-w-0 truncate text-sm text-foreground-muted">
                    {POS_ABBR[item.pos] ?? item.pos} {item.gloss}
                  </span>
                )}
              </button>
              {!prefix && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-1/2 right-0 size-11 -translate-y-1/2"
                  aria-label={t("webDictionary:delete_history_item_v0", {
                    v0: item.term
                  })}
                  onClick={() => remove(item.term)}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
