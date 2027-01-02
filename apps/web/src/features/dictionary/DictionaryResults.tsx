import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, ChevronDown, SearchX } from "@/icons";
import type {
  CEFRLevel,
  DictionaryEntry,
  DictionaryPage,
  LookupResponse,
  LookupCandidate,
  EnglishVariant
} from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useUserStore } from "@/stores/user";
import { useMedia } from "@/features/wordlist/hooks/useMedia";
import { selectTexts } from "@/features/wordlist/reading";
import { Phonetic, TargetAudio, Texts } from "./Content";
import { api } from "@/lib/request";
import { Feedback } from "./Feedback";
import { DictionaryDetail } from "./DictionaryDetail";
import type { ReturnPosition } from "./history";
import {
  baseForms,
  dictionaryDefinition,
  dictionarySpellings,
  lookupTerm,
  formMessage,
  surfaceKey,
  meaningExamples,
  POS_ABBR
} from "./reading";

type Preferences = { level: CEFRLevel; variant: EnglishVariant | null };

export function DictionaryResults({
  query,
  page,
  pages,
  onSearch,
  level,
  variant,
  hasMore,
  loading,
  failed,
  fetchNextPage
}: Preferences & {
  query: string;
  page: number;
  pages: (DictionaryPage | LookupResponse)[];
  onSearch: (term: string) => void;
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
  const first = pages[0];
  const lookup = first && "outcome" in first ? first : undefined;
  const exact = lookup?.exact_groups ?? [];
  const entries = new Map<string, DictionaryEntry | LookupCandidate>();
  for (const item of exact) entries.set(item.entry_id, item);
  const related = new Map<string, LookupCandidate>();
  for (const batch of pages) {
    if ("items" in batch) {
      for (const item of batch.items) entries.set(item.content.entry_id, item);
    } else {
      for (const item of batch.related)
        if (!entries.has(item.entry_id)) related.set(item.entry_id, item);
    }
  }
  // Legacy responses have no match metadata. Only open a verified unique spelling.
  const verified = lookup
    ? exact.map((item) => item.entry_id)
    : Array.from(entries.values())
        .filter(
          (item): item is DictionaryEntry =>
            "content" in item &&
            (surfaceKey(item.content.label) === surfaceKey(query) ||
              item.content.pos.some((p) =>
                p.forms?.some((f) =>
                  f.variants.some(
                    (v) => surfaceKey(v.spelling) === surfaceKey(query)
                  )
                )
              ))
        )
        .map((item) => item.content.entry_id);
  // 每个账号只保留最近一次返回坐标，不延长词条内容的缓存时间。
  const [position] = useState(() =>
    client.getQueryData<ReturnPosition>(["dictionary", userId, "scroll"])
  );
  const [expanded, setExpanded] = useState(
    () =>
      !!position?.expanded && position.query === query && position.page === page
  );
  const current =
    selected && (entries.has(selected) || (expanded && related.has(selected)))
      ? selected
      : verified.length === 1 &&
          page === 1 &&
          (!lookup || lookup.outcome === "exact")
        ? verified[0]
        : undefined;
  const activeItem = current
    ? (entries.get(current) ?? related.get(current))
    : undefined;
  const noAnswer = !!lookup && !exact.length;
  const showMore = !lookup || expanded;
  const onSelect = (id: string) => {
    if (wide) {
      setSelected(id);
      return;
    }
    const key = ["dictionary", userId, "scroll"];
    client.setQueryDefaults(key, { gcTime: Infinity });
    client.setQueryData<ReturnPosition>(key, {
      entryId: id,
      query,
      page,
      pageCount: pages.length,
      scroll: window.scrollY,
      expanded
    });
  };
  useEffect(() => {
    const key = ["dictionary", userId, "scroll"];
    if (!position || client.getQueryData(key) !== position) return;
    if (wide || position.query !== query || position.page !== page) {
      client.removeQueries({ queryKey: key, exact: true });
      return;
    }
    if (pages.length < position.pageCount && hasMore) {
      if (!loading && !failed) void fetchNextPage({ cancelRefetch: false });
      return;
    }
    const frame = requestAnimationFrame(() => {
      list.current
        ?.querySelectorAll<HTMLAnchorElement>("a[data-entry]")
        .forEach((link) => {
          if (link.dataset.entry === position.entryId)
            link.focus({ preventScroll: true });
        });
      window.scrollTo(0, position.scroll);
      client.removeQueries({ queryKey: key, exact: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [
    client,
    userId,
    query,
    page,
    wide,
    position,
    pages.length,
    hasMore,
    loading,
    failed,
    fetchNextPage
  ]);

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
  }, [hasMore, loading, failed, fetchNextPage, wide, showMore]);

  if (lookup?.outcome === "unsupported")
    return (
      <div
        role="status"
        className="rounded-2xl border border-border bg-surface p-6 text-center"
      >
        {uiText("webDictionary:lookup_english")}
      </div>
    );
  const showPane = wide && !!(entries.size || (expanded && related.size));
  const corrections =
    lookup?.suggestions.filter((s) => s.kind === "correction") ?? [];
  const prefixes =
    lookup?.suggestions
      .filter((s) => s.kind === "prefix")
      .map(({ candidate: c }) => ({
        id: c.entry_id,
        term:
          c.matches.find((m) => m.kind === "headword")?.surface ??
          c.matches[0]?.surface ??
          c.headword
      })) ?? [];
  function row(id: string, item: DictionaryEntry | LookupCandidate) {
    const props = {
      query,
      page,
      active: wide && id === current,
      onSelect: () => onSelect(id),
      wide
    };
    return "content" in item ? (
      <Result key={id} item={item} level={level} variant={variant} {...props} />
    ) : (
      <Candidate
        level={level}
        key={id}
        item={item}
        variant={variant}
        preview={!wide && lookup?.outcome === "exact" && current === id}
        {...props}
      />
    );
  }
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[20px] border border-border bg-surface",
        showPane &&
          "grid grid-cols-[minmax(17rem,36%)_minmax(0,1fr)] rounded-3xl [--pane-height:clamp(24rem,calc(var(--tsz-viewport-height)-16rem),52rem)]"
      )}
    >
      <div
        ref={list}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          const links = Array.from(
            e.currentTarget.querySelectorAll<HTMLAnchorElement>("a[data-entry]")
          );
          const i = links.findIndex((link) => link === e.target);
          if (i < 0) return;
          e.preventDefault();
          links[
            (i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length
          ]?.focus();
        }}
        className={cn(
          "min-w-0",
          showPane &&
            "max-h-(--pane-height) overflow-y-auto border-r border-border"
        )}
      >
        {noAnswer && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
            <div className="min-w-0 space-y-2">
              <h2
                role="status"
                className="flex items-center gap-2 text-lg font-semibold [overflow-wrap:anywhere]"
              >
                <SearchX
                  aria-hidden
                  className="size-5 shrink-0 text-foreground-muted"
                />
                {uiText("webDictionary:lookup_missing", { term: query })}
              </h2>
              {corrections.length ? (
                <div className="flex flex-wrap items-center gap-2 text-foreground-muted">
                  {uiText("webDictionary:lookup_correct")}
                  {corrections.map(({ candidate: c }) => (
                    <Button
                      className="tsz-words text-lg"
                      key={c.entry_id}
                      onClick={() => onSearch(c.headword)}
                    >
                      {c.headword}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground-muted">
                  {uiText("webDictionary:lookup_empty_hint")}
                </p>
              )}
            </div>
            <Feedback target={{ term: lookupTerm(query) }} />
          </div>
        )}
        {!!prefixes.length && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border p-4 text-sm text-foreground-muted">
            {uiText("webDictionary:lookup_prefix")}
            {prefixes.map((c) => (
              <Button
                className="tsz-words"
                variant="outline"
                key={c.id}
                onClick={() => onSearch(c.term)}
              >
                {c.term}
              </Button>
            ))}
          </div>
        )}
        {lookup?.outcome === "ambiguous" && (
          <p className="bg-muted px-5 py-3 text-sm" role="status">
            {uiText("webDictionary:lookup_choose")}
          </p>
        )}
        {!lookup && !verified.length && page === 1 && (
          <p className="bg-muted px-5 py-3 text-sm" role="status">
            {uiText("webDictionary:lookup_missing", { term: query })}
          </p>
        )}
        {Array.from(entries, ([id, item]) => row(id, item))}
        {lookup?.has_related && (
          <button
            type="button"
            aria-expanded={expanded}
            className="flex min-h-12 w-full items-center justify-between gap-2 border-t border-border px-5 text-left text-sm text-foreground-muted hover:bg-muted"
            onClick={() => {
              setExpanded(!expanded);
              if (!expanded && pages.length === 1 && hasMore && !loading)
                void fetchNextPage({ cancelRefetch: false });
              if (expanded && selected && related.has(selected))
                setSelected(undefined);
            }}
          >
            {uiText("webDictionary:lookup_contains")}
            <ChevronDown
              className={cn("size-4", expanded && "rotate-180")}
              aria-hidden
            />
          </button>
        )}
        {expanded && Array.from(related, ([id, item]) => row(id, item))}
        {showMore &&
          (hasMore ? (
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
                {uiText("webDictionary:end_of_results", {
                  v0: entries.size + related.size
                })}
              </p>
            )
          ))}
      </div>
      {showPane && !current && (
        <p className="m-auto p-6 text-sm text-foreground-muted">
          {uiText("webDictionary:lookup_open")}
        </p>
      )}
      {showPane && current && (
        <div
          key={current}
          className="min-w-0 max-h-(--pane-height) overflow-y-auto"
          aria-live="polite"
        >
          <DictionaryDetail
            id={current}
            embedded
            legacy={!lookup}
            query={query}
            expectedPublication={
              activeItem && "publication_id" in activeItem
                ? activeItem.publication_id
                : undefined
            }
          />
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
        "relative px-4 sm:px-5 [&+article]:border-t [&+article]:border-border/75",
        active
          ? "bg-primary-muted before:absolute before:inset-y-4 before:left-0 before:w-1 before:rounded-r-full before:bg-primary"
          : "hover:bg-muted"
      )}
    >
      <div className="space-y-1.5 py-4 pr-5 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Link
            data-entry={entry.entry_id}
            href={`/dictionary/${entry.entry_id}?${new URLSearchParams({ q: query, page: String(page), legacy: "1" })}`}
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
            className="tsz-words font-bold leading-7 after:absolute after:inset-0 after:z-10 focus-visible:outline-2 focus-visible:outline-primary"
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
            level === "Pre-A1" && pos.meanings[0]?.level !== "Pre-A1"
              ? []
              : (pos.meanings[0]?.definitions ?? []),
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
                    {uiText(
                      pos.meanings[0]?.definitions.length
                        ? "webDictionary:no_level_definition"
                        : "webDictionary:no_definitions_yet"
                    )}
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

function Candidate({
  level,
  item,
  preview,
  variant,
  query,
  page,
  active,
  onSelect,
  wide
}: {
  level: CEFRLevel;
  item: LookupCandidate;
  preview: boolean;
  variant: EnglishVariant | null;
  query: string;
  page: number;
  active: boolean;
  onSelect: () => void;
  wide: boolean;
}) {
  const t = useWebText(webDictionary);
  const headword = item.matches.some((m) => m.kind === "headword");
  const inflections = item.matches.filter(
    (m) =>
      m.kind === "inflection" &&
      (!!m.form_type || (!headword && !item.matches.some((v) => v.form_type)))
  );
  const regional = item.matches.find((m) => m.kind === "regional");
  const labels = new Set(inflections.map((m) => t(formMessage(m.form_type))));
  if (regional && !headword) labels.add(t("webDictionary:lookup_regional"));
  if (item.kind === "phrase") labels.add(t("webDictionary:lookup_phrase"));
  const ids = new Set(item.matches.flatMap((m) => m.meaning_ids));
  const meanings = item.meanings.filter(
    (s) =>
      (level !== "Pre-A1" || s.level === "Pre-A1") &&
      (headword || !ids.size || ids.has(s.meaning_id))
  );
  const surface = inflections[0]?.surface ?? regional?.surface;
  return (
    <Link
      data-entry={item.entry_id}
      href={`/dictionary/${item.entry_id}?${new URLSearchParams({ q: query, page: String(page), publication: item.publication_id })}`}
      aria-current={active || undefined}
      prefetch={false}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
          return;
        if (wide) e.preventDefault();
        onSelect();
      }}
      className={cn(
        "group flex min-h-16 items-center gap-3 border-b border-border/70 px-5 py-4 last:border-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        active ? "bg-primary-muted" : "hover:bg-muted"
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-baseline gap-2">
          {surface && !headword && (
            <span
              lang="en"
              className="tsz-words text-base text-foreground-muted"
            >
              {surface} →
            </span>
          )}
          <span className="tsz-words text-xl font-bold" lang="en">
            {item.headword}
          </span>
          {Array.from(labels, (label) => (
            <span
              key={label}
              className="rounded-md bg-primary-muted px-2 py-0.5 text-xs font-medium text-primary"
            >
              {label}
            </span>
          ))}
        </div>
        {meanings.map((s) => (
          <div
            key={s.meaning_id}
            className="flex items-baseline gap-2 text-sm leading-6"
          >
            <span className="shrink-0 text-foreground-muted italic">
              {POS_ABBR[s.pos] ??
                (item.kind === "phrase"
                  ? t("webDictionary:lookup_phrase")
                  : s.pos)}
            </span>
            <span>{s.gloss}</span>
          </div>
        ))}
        {preview && level !== "Pre-A1" && meanings[0] && (
          <ExamplePreview
            item={item}
            meaningId={meanings[0].meaning_id}
            variant={variant}
            word={surface ?? item.headword}
          />
        )}
      </div>
      <ChevronRight
        className="size-4 shrink-0 text-foreground-muted group-hover:text-primary"
        aria-hidden
      />
    </Link>
  );
}

// Keep the preview on the same frozen publication and meaning as the summary.
function ExamplePreview({
  item,
  meaningId,
  variant,
  word
}: {
  item: LookupCandidate;
  meaningId: string;
  variant: EnglishVariant | null;
  word: string;
}) {
  const userId = useUserStore((s) => s.user?.id);
  const detail = useQuery({
    queryKey: ["dictionary", userId, "entry", item.entry_id],
    enabled: !!userId,
    queryFn: ({ signal }) => api.dictionary.get(item.entry_id, { signal }),
    retry: false
  });
  if (
    !detail.isSuccess ||
    detail.data.content.publication_id !== item.publication_id
  )
    return null;
  const example = meaningExamples(
    detail.data.examples,
    meaningId,
    variant,
    word
  )[0];
  if (!example) return null;
  return (
    <div className="mt-3 space-y-1 border-l-2 border-primary pl-3 text-sm leading-6">
      <Texts
        texts={example.texts}
        variant={variant}
        textRole="example"
        exampleWord={word}
      />
      {example.translation.text.trim() && (
        <p className="text-foreground-muted">{example.translation.text}</p>
      )}
    </div>
  );
}
