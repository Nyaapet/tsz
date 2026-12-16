"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { Button } from "@tsz/ui/components";
import { cn } from "@tsz/ui/lib/cn";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton } from "@/features/shell/Loading";
import { SearchField } from "@/features/shell/SearchField";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import {
  addHistory,
  normalizeTerm,
  readHistory,
  historySnapshot,
  parseHistory,
  subscribeHistory,
  writeHistory
} from "./history";
import { DictionaryResults } from "./DictionaryResults";
import { SearchHistory } from "./SearchHistory";

export function Dictionary({
  query = "",
  page = 1
}: {
  query?: string;
  page?: number;
}) {
  const userId = useUserStore((s) => s.user?.id);
  // The keyed body prevents one account's local history appearing for another.
  return (
    <DictionaryBody key={userId} userId={userId} query={query} page={page} />
  );
}

function DictionaryBody({
  userId,
  query,
  page
}: {
  userId?: string;
  query: string;
  page: number;
}) {
  const uiText = useWebText(webDictionary);
  const router = useRouter();
  const searchInput = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState(query);
  const snapshot = useSyncExternalStore(
    subscribeHistory,
    () => historySnapshot(userId),
    () => "[]"
  );
  const history = parseHistory(snapshot);
  const [invalid, setInvalid] = useState(false);
  const profile = useQuery({
    queryKey: ["student-home", userId, "profile"],
    enabled: !!userId && !!query,
    queryFn: ({ signal }) => api.auth.me({ signal }),
    refetchOnMount: "always"
  });
  const results = useInfiniteQuery({
    queryKey: ["dictionary", userId, "search", query, page],
    enabled: !!userId && !!query,
    initialPageParam: page,
    queryFn: ({ signal, pageParam }) =>
      api.dictionary.search(query, pageParam, { signal }),
    getNextPageParam: ({ pagination, items }) =>
      items.length && pagination.page < pagination.total_pages
        ? pagination.page + 1
        : undefined,
    staleTime: 0
  });
  const total = results.data?.pages[0]?.pagination.total;
  const failed =
    profile.isError || (results.isError && !results.isFetchNextPageError);
  const hasResults = !!profile.data && !!results.data?.pages[0]?.items.length;

  function search(term: string) {
    const q = normalizeTerm(term);
    if (!q || q.length > 100) {
      setInvalid(true);
      return;
    }
    searchInput.current?.blur();
    setInvalid(false);
    if (userId) writeHistory(userId, addHistory(readHistory(userId), q));
    if (q === query && page === 1) {
      setInput(q);
      void results.refetch();
      return;
    }
    router.push(`/dictionary?${new URLSearchParams({ q })}`);
  }
  function remove(term: string) {
    const next = history.filter((t) => t !== term);
    if (userId) writeHistory(userId, next);
  }
  return (
    <div
      className={cn(
        "animate-in mx-auto px-4 sm:px-6",
        query
          ? "pt-4 pb-10 md:pt-6"
          : "flex min-h-[70vh] max-w-2xl flex-col justify-center py-12"
      )}
    >
      <div
        className={cn(
          "grid items-center gap-x-5 gap-y-4",
          query && "grid-cols-[1fr_auto] md:grid-cols-[auto_minmax(0,1fr)_auto]"
        )}
      >
        <h1 className="text-3xl font-bold tracking-tight sm:text-[34px]">
          {uiText("webDictionary:dictionary")}
        </h1>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(input);
          }}
          className={cn(
            "min-w-0",
            query &&
              "col-span-2 row-start-2 md:col-span-1 md:row-start-auto md:max-w-xl"
          )}
        >
          <label
            htmlFor="dictionary-search"
            className={
              query ? "sr-only" : "mb-2 block px-4 text-sm font-medium"
            }
          >
            {uiText("webDictionary:find_english_entries")}
          </label>
          <div className="flex items-center gap-2">
            <SearchField
              ref={searchInput}
              id="dictionary-search"
              value={input}
              maxLength={100}
              onValueChange={(value) => {
                setInput(value);
                setInvalid(false);
              }}
              placeholder={uiText(
                "webDictionary:enter_a_keyword_to_look_up_a_word"
              )}
              autoComplete="off"
              aria-invalid={invalid}
              aria-describedby={
                invalid ? "dictionary-search-message" : undefined
              }
              className="min-w-0 flex-1"
            />
            <Button type="submit" size="lg" className="min-h-12">
              {uiText("webDictionary:search")}
            </Button>
          </div>
          {invalid && (
            <p
              id="dictionary-search-message"
              role="alert"
              className="mt-2 px-4 text-sm text-danger"
            >
              {uiText(
                "webDictionary:enter_an_entry_keyword_of_1_100_characters"
              )}
            </p>
          )}
        </form>
        {!!query && !failed && !!total && (
          <p role="status" className="text-sm text-foreground-muted">
            {uiText("webDictionary:v0_entries_found", { v0: total })}
          </p>
        )}
      </div>
      {history.length > 0 && (
        <SearchHistory terms={history} onSearch={search} onRemove={remove} />
      )}
      {query && (
        <section
          aria-label={uiText("webDictionary:search_results")}
          aria-busy={results.isFetching}
          className="mt-4 md:mt-5"
        >
          {page > 1 && (
            <Button asChild variant="link" className="mb-2">
              <Link href={`/dictionary?${new URLSearchParams({ q: query })}`}>
                {uiText("webDictionary:from_start")}
              </Link>
            </Button>
          )}
          {failed && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-4"
            >
              <p>{uiText("webDictionary:search_failed_try_again")}</p>
              <Button
                type="button"
                variant="outline"
                disabled={results.isFetching || profile.isFetching}
                onClick={() => {
                  if (results.isError) void results.refetch();
                  if (profile.isError) void profile.refetch();
                }}
              >
                {uiText("webDictionary:search_again")}
              </Button>
            </div>
          )}
          {failed && !hasResults ? null : results.isPending ||
            profile.isPending ? (
            <ListSkeleton>{uiText("webDictionary:searching")}</ListSkeleton>
          ) : results.data?.pages[0]?.items.length ? (
            <DictionaryResults
              key={`${query}:${page}`}
              query={query}
              page={page}
              pages={results.data.pages}
              level={profile.data?.learning_settings?.cefr_level ?? "C2"}
              variant={profile.data?.learning_settings?.english_variant ?? null}
              hasMore={results.hasNextPage}
              loading={results.isFetching}
              failed={results.isFetchNextPageError}
              fetchNextPage={results.fetchNextPage}
            />
          ) : (
            <ListEmpty
              icon={SearchX}
              variant="page"
              role="status"
              description={uiText(
                "webDictionary:no_results_for_v0_try_another_spelling_or_a_shorter_keyword",
                { v0: query }
              )}
            />
          )}
        </section>
      )}
    </div>
  );
}
