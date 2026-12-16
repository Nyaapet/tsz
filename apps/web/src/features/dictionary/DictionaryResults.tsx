import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import type {
  CEFRLevel,
  DictionaryEntry,
  DictionaryPage,
  EnglishVariant
} from "@tsz/types";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useUserStore } from "@/stores/user";
import { useMedia } from "@/features/wordlist/hooks/useMedia";
import { selectTexts } from "@/features/wordlist/reading";
import { Phonetic, TargetAudio, Texts } from "./Content";
import { DictionaryDetail } from "./DictionaryDetail";
import {
  baseForms,
  dictionaryDefinition,
  dictionarySpellings,
  POS_ABBR
} from "./reading";

type Preferences = { level: CEFRLevel; variant: EnglishVariant | null };

export function DictionaryResults({
  query,
  page,
  pages,
  level,
  variant,
  hasMore,
  loading,
  failed,
  fetchNextPage
}: Preferences & {
  query: string;
  page: number;
  pages: DictionaryPage[];
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  fetchNextPage: (options: { cancelRefetch: boolean }) => Promise<unknown>;
}) {
  const uiText = useWebText(webDictionary);
  const wide = useMedia("(min-width: 768px)");
  const list = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const client = useQueryClient();
  const userId = useUserStore((s) => s.user?.id);
  const [selected, setSelected] = useState<string>();
  const entries = new Map(
    pages.flatMap(({ items }) =>
      items.map((item) => [item.content.entry_id, item] as const)
    )
  );
  const current =
    selected && entries.has(selected)
      ? selected
      : pages[0]?.items[0]?.content.entry_id;

  useEffect(() => {
    const key = ["dictionary", userId, "scroll", query, page];
    const scroll = client.getQueryData<number>(key);
    if (scroll === undefined || wide) return;
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, scroll);
      client.removeQueries({ queryKey: key, exact: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [client, userId, query, page, wide]);

  useEffect(() => {
    const target = end.current;
    if (
      !target ||
      !hasMore ||
      loading ||
      failed ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void fetchNextPage({ cancelRefetch: false });
      },
      { root: wide ? list.current : null, rootMargin: "0px 0px 200px" }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, failed, fetchNextPage, wide]);

  return (
    <div className="overflow-hidden rounded-[20px] border border-border bg-surface md:grid md:grid-cols-[minmax(17rem,36%)_minmax(0,1fr)] md:rounded-3xl md:[--pane-height:clamp(24rem,calc(var(--tsz-viewport-height)-16rem),52rem)]">
      <div
        ref={list}
        className="min-w-0 md:max-h-(--pane-height) md:overflow-y-auto md:border-r md:border-border"
      >
        {Array.from(entries, ([id, item]) => (
          <Result
            key={id}
            item={item}
            level={level}
            variant={variant}
            query={query}
            page={page}
            active={wide && id === current}
            onSelect={() => {
              if (wide) setSelected(id);
              else
                client.setQueryData(
                  ["dictionary", userId, "scroll", query, page],
                  window.scrollY
                );
            }}
            wide={wide}
          />
        ))}
        {hasMore ? (
          <div
            ref={end}
            className="flex flex-wrap items-center justify-center gap-2 border-t border-border px-3 py-2 text-sm text-foreground-muted"
          >
            {failed && (
              <span role="alert">
                {uiText("webDictionary:load_more_failed")}
              </span>
            )}
            {loading ? (
              <span className="py-2" role="status">
                {uiText("webDictionary:loading_more")}
              </span>
            ) : (
              <Button
                type="button"
                variant="link"
                onClick={() => void fetchNextPage({ cancelRefetch: false })}
              >
                {uiText(
                  failed ? "webDictionary:retry" : "webDictionary:load_more"
                )}
              </Button>
            )}
          </div>
        ) : (
          page === 1 &&
          pages.length > 1 && (
            <p
              role="status"
              className="border-t border-border px-4 py-3 text-center text-xs text-foreground-muted"
            >
              {uiText("webDictionary:end_of_results", { v0: entries.size })}
            </p>
          )
        )}
      </div>
      {wide && current && (
        <div
          key={current}
          className="min-w-0 max-h-(--pane-height) overflow-y-auto"
          aria-live="polite"
        >
          <DictionaryDetail id={current} embedded />
        </div>
      )}
    </div>
  );
}

function Result({
  item,
  level,
  variant,
  query,
  page,
  active,
  wide,
  onSelect
}: Preferences & {
  item: DictionaryEntry;
  query: string;
  page: number;
  active: boolean;
  wide: boolean;
  onSelect: () => void;
}) {
  const uiText = useWebText(webDictionary);
  const entry = item.content;
  const { primary, alternate } = dictionarySpellings(entry, variant);
  const match = primary.toLowerCase().indexOf(query.toLowerCase());
  const pronunciation = entry.pos
    .flatMap((pos) => baseForms(pos, variant))
    .find((v) => v.spelling === primary && v.pronunciations.length)
    ?.pronunciations[0];
  return (
    <article
      className={cn(
        "relative px-4 sm:px-5 [&+article]:border-t [&+article]:border-border/75 has-focus-visible:ring-2 has-focus-visible:ring-primary has-focus-visible:ring-inset",
        active
          ? "bg-primary-muted before:absolute before:inset-y-4 before:left-0 before:w-1 before:rounded-r-full before:bg-primary"
          : "hover:bg-muted"
      )}
    >
      <div className="space-y-1.5 py-4 pr-5 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Link
            href={`/dictionary/${entry.entry_id}?${new URLSearchParams({ q: query, page: String(page) })}`}
            prefetch={false}
            aria-label={`${primary}${uiText("webDictionary:view_entry_details")}`}
            aria-current={active || undefined}
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                event.button !== 0
              )
                return;
              if (wide) event.preventDefault();
              onSelect();
            }}
            className="tsz-words font-bold leading-7 outline-none after:absolute after:inset-0 after:z-10"
            lang="en"
          >
            {match < 0 ? (
              primary
            ) : (
              <>
                {primary.slice(0, match)}
                <span className="text-primary">
                  {primary.slice(match, match + query.length)}
                </span>
                {primary.slice(match + query.length)}
              </>
            )}
          </Link>
          {pronunciation && (
            <span className="min-w-0 text-sm text-foreground-muted">
              <Phonetic pronunciation={pronunciation} />
            </span>
          )}
        </div>
        {alternate && (
          <p className="tsz-words text-foreground-muted" lang="en">
            {alternate}
          </p>
        )}
        {entry.pos.slice(0, 2).map((pos) => {
          const definition = dictionaryDefinition(
            pos.senses[0]?.definitions ?? [],
            level
          );
          const grammar = pos.grammar_structures.find(
            (g) => g.id === definition?.grammar_structure_id
          );
          return (
            <div key={pos.pos_id} className="text-sm leading-6">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="italic text-foreground-muted">
                  {POS_ABBR[pos.pos] ?? pos.label ?? pos.pos}
                </span>
                {definition ? (
                  <>
                    <div className="min-w-0">
                      <Texts
                        texts={definition.texts}
                        variant={variant}
                        textRole="definition"
                      />
                    </div>
                    <span
                      className={cn(
                        "rounded-md px-1.5 text-xs font-medium leading-5 text-primary",
                        active ? "bg-surface" : "bg-primary-muted"
                      )}
                    >
                      {definition.level}
                    </span>
                  </>
                ) : (
                  <p className="text-foreground-muted">
                    {uiText("webDictionary:no_definitions_yet")}
                  </p>
                )}
              </div>
              {grammar && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-foreground-muted">
                  <Texts texts={grammar.variants} variant={variant} />
                  <div className="relative z-20 empty:hidden">
                    <TargetAudio
                      entryId={entry.entry_id}
                      audio={item.audio}
                      targetId={grammar.id}
                      sourceDialects={selectTexts(
                        grammar.variants,
                        variant
                      ).map((t) => t.dialect)}
                      variant={variant}
                      label={uiText("webDictionary:play_grammar_structure")}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <ChevronRight
        aria-hidden
        className={cn(
          "absolute top-1/2 right-3 size-4 -translate-y-1/2",
          active ? "text-primary" : "text-foreground-muted"
        )}
      />
    </article>
  );
}
