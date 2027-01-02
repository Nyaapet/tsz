import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import type { DictionarySuggestions } from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { SearchField } from "@/features/shell/SearchField";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { api } from "@/lib/request";
import {
  historySnapshot,
  normalizeTerm,
  parseHistory,
  subscribeHistory,
  writeHistory
} from "./history";
import { SuggestionPanel } from "./SuggestionPanel";
import { DictionaryBook } from "./DictionaryBook";
import { SearchHistory } from "./SearchHistory";

export type SuggestionRow = Pick<
  DictionarySuggestions["items"][number],
  "term" | "gloss" | "pos" | "correction"
> & { recent: boolean };

// A published headword can be longer than the dictionary query limit.
function isQueryable(value: string) {
  const length = Array.from(normalizeTerm(value)).length;
  return length > 0 && length <= 100 && !/\p{Cc}/u.test(value);
}

function candidates(
  prefix: string,
  history: string[],
  remote: DictionarySuggestions["items"] = []
) {
  const rows = new Map<string, SuggestionRow>();
  for (const term of history) {
    const key = term.toLowerCase();
    if (key.startsWith(prefix))
      rows.set(key, {
        term,
        gloss: "",
        pos: "",
        correction: false,
        recent: true
      });
  }
  for (const item of remote) {
    if (!isQueryable(item.term)) continue;
    const key = item.term.toLowerCase();
    rows.set(key, { ...item, recent: rows.has(key) });
  }
  function rank(item: SuggestionRow) {
    if (item.correction) return 0;
    if (item.term.toLowerCase() === prefix) return 1;
    return item.recent ? 2 : 3;
  }
  return [...rows.values()]
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, prefix ? 6 : 10);
}

export function DictionarySearch({
  query,
  userId,
  onSearch
}: {
  query: string;
  userId?: string;
  onSearch: (value: string) => void;
}) {
  const t = useWebText(webDictionary);
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const [draft, setDraft] = useState(query);
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const snapshot = useSyncExternalStore(
    subscribeHistory,
    () => historySnapshot(userId),
    () => "[]"
  );
  const history = parseHistory(snapshot);
  const prefix = normalizeTerm(draft).toLowerCase();
  const [debounced, setDebounced] = useState("");
  const request =
    userId &&
    prefix.length >= 2 &&
    prefix.length <= 100 &&
    /^[\p{Script=Latin}\p{M}0-9 '’&.,/-]+$/u.test(prefix)
      ? prefix
      : "";
  useEffect(() => {
    if (!editing) return;
    const timer = setTimeout(() => setDebounced(request), 150);
    return () => clearTimeout(timer);
  }, [editing, request]);
  const suggestions = useQuery({
    queryKey: ["dictionary", userId, "suggest", request],
    enabled: editing && !!request && debounced === request,
    queryFn: ({ signal }) => api.dictionary.suggest(request, { signal }),
    staleTime: 60_000,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false
  });
  const rows = candidates(prefix, history, suggestions.data?.items);
  const visible = editing && rows.length > 0;
  const selected = visible ? rows.findIndex((r) => r.term === preview) : -1;
  const active = rows[selected];
  function dismiss() {
    setEditing(false);
    setPreview(undefined);
  }
  function remove(term: string) {
    if (userId)
      writeHistory(
        userId,
        history.filter((w) => w !== term)
      );
    setPreview(undefined);
  }
  function submit(value: string) {
    const q = normalizeTerm(value);
    if (!isQueryable(value)) {
      setInvalid(true);
      input.current?.focus();
      dismiss();
      return;
    }
    setInvalid(false);
    setDraft(q);
    dismiss();
    input.current?.blur();
    onSearch(q);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key !== "/" ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing ||
        document.querySelector('[aria-modal="true"],dialog[open]')
      )
        return;
      if (
        e.target instanceof Element &&
        e.target.closest(
          'input,textarea,select,[contenteditable],[role="textbox"]'
        )
      )
        return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  return (
    <>
      <div
        className={cn(
          query
            ? "grid items-center gap-x-7 gap-y-4 md:grid-cols-[auto_minmax(0,40rem)_1fr]"
            : "group text-center"
        )}
      >
        {!query && <DictionaryBook />}
        <h1
          className={cn(
            "text-3xl font-bold tracking-tight sm:text-[34px]",
            !query && "mb-7 mt-2"
          )}
        >
          {t("webDictionary:dictionary")}
        </h1>
        <form
          role="search"
          className="relative min-w-0 text-left"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) dismiss();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!composing.current) submit(active?.term ?? draft);
          }}
        >
          <div className="flex items-center gap-2">
            <div className="group/field relative min-w-0 flex-1">
              <SearchField
                ref={input}
                id="dictionary-search"
                className="min-w-0 flex-1 [&_input]:rounded-[14px] [&_input]:text-base"
                role="combobox"
                aria-label={t("webDictionary:find_english_entries")}
                aria-autocomplete="list"
                aria-expanded={visible}
                aria-controls={visible ? "dictionary-suggestions" : undefined}
                aria-activedescendant={
                  active ? "suggestion-" + selected : undefined
                }
                aria-invalid={invalid}
                aria-describedby={
                  invalid ? "dictionary-search-message" : undefined
                }
                value={active?.term ?? draft}
                placeholder={t(
                  "webDictionary:enter_a_keyword_to_look_up_a_word"
                )}
                autoCapitalize="off"
                spellCheck={false}
                onFocus={() => {
                  if (!draft || draft !== query) setEditing(true);
                }}
                onClick={() => {
                  if (!draft || draft !== query) setEditing(true);
                }}
                onCompositionStart={() => {
                  composing.current = true;
                  dismiss();
                }}
                onCompositionEnd={(e) => {
                  composing.current = false;
                  setDraft(e.currentTarget.value);
                  setEditing(true);
                }}
                onValueChange={(value) => {
                  setInvalid(false);
                  setPreview(undefined);
                  setDraft(value);
                  setEditing(!composing.current);
                }}
                onKeyDown={(e) => {
                  if (composing.current || e.nativeEvent.isComposing) return;
                  if (e.key === "Escape" && visible) {
                    e.preventDefault();
                    e.stopPropagation();
                    dismiss();
                    return;
                  }
                  if (
                    e.key === "Delete" &&
                    e.shiftKey &&
                    active &&
                    !prefix &&
                    userId
                  ) {
                    e.preventDefault();
                    remove(active.term);
                    return;
                  }
                  if (e.key === "Tab") {
                    dismiss();
                    return;
                  }
                  if (
                    (e.key === "ArrowDown" || e.key === "ArrowUp") &&
                    rows.length
                  ) {
                    e.preventDefault();
                    setEditing(true);
                    const next =
                      e.key === "ArrowDown"
                        ? selected + 1
                        : selected < 0
                          ? rows.length - 1
                          : selected - 1;
                    setPreview(rows[(next + rows.length) % rows.length]?.term);
                  }
                }}
              />
              {!active && !draft && (
                <kbd
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-border bg-muted px-2 text-sm text-foreground-muted group-focus-within/field:invisible md:block"
                >
                  /
                </kbd>
              )}
            </div>
            <Button type="submit" size="lg" className="min-h-12 rounded-[14px]">
              {t("webDictionary:search")}
            </Button>
          </div>
          {invalid && (
            <p
              role="alert"
              id="dictionary-search-message"
              className="mt-2 px-4 text-sm text-danger"
            >
              {t("webDictionary:enter_an_entry_keyword_of_1_100_characters")}
            </p>
          )}
          {visible && (
            <SuggestionPanel
              rows={rows}
              prefix={prefix}
              selected={selected}
              submit={submit}
              remove={remove}
              clear={() => {
                if (userId) writeHistory(userId, []);
                dismiss();
              }}
            />
          )}
        </form>
      </div>
      {!query && !editing && !draft && history.length > 0 && (
        <SearchHistory terms={history.slice(0, 3)} onSearch={submit} />
      )}
    </>
  );
}
