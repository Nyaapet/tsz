"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient
} from "@tanstack/react-query";
import { HttpError } from "@tsz/api-client";
import { SearchX } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton } from "@/features/shell/Loading";
import { DictionarySearch } from "./DictionarySearch";
import { useWebText } from "@/i18n/client";
import { webDictionary } from "@/i18n/messages/dictionary";
import { useUserStore } from "@/stores/user";
import { api } from "@/lib/request";
import { addHistory, readHistory, writeHistory } from "./history";
import { DictionaryResults } from "./DictionaryResults";

type ResultsCursor = { page: number; group: "legacy" | "all" | "contains" };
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
  const client = useQueryClient();
  const profile = useQuery({
    queryKey: ["student-home", userId, "profile"],
    enabled: !!userId && !!query,
    queryFn: ({ signal }) => api.auth.me({ signal }),
    refetchOnMount: "always"
  });
  const results = useInfiniteQuery({
    queryKey: ["dictionary", userId, "search", query, page],
    enabled: !!userId && !!query,
    initialPageParam: {
      page,
      group: page === 1 ? "all" : "legacy"
    } as ResultsCursor,
    queryFn: async ({ signal, pageParam }) => {
      // Old deep links refer to the original, ungrouped pagination.
      if (pageParam.group !== "legacy") {
        try {
          return await api.dictionary.lookup(
            {
              q: query,
              page: pageParam.page,
              group: pageParam.group,
              page_size: 20
            },
            { signal }
          );
        } catch (e) {
          if (
            pageParam.group !== "all" ||
            !(e instanceof HttpError && e.status === 404)
          )
            throw e;
        }
      }
      return api.dictionary.search(query, pageParam.page, { signal });
    },
    getNextPageParam: (result, _pages, cursor): ResultsCursor | undefined => {
      if ("outcome" in result) {
        if (cursor.group === "all")
          return result.has_related
            ? { page: 1, group: "contains" }
            : undefined;
        return result.pagination.has_more
          ? { page: cursor.page + 1, group: "contains" }
          : undefined;
      }
      const { items, pagination } = result;
      return items.length && pagination.page < pagination.total_pages
        ? { page: pagination.page + 1, group: "legacy" }
        : undefined;
    },
    staleTime: 0
  });
  const first = results.data?.pages[0];
  const failed =
    profile.isError || (results.isError && !results.isFetchNextPageError);
  const hasResults = first && ("outcome" in first || first.items.length);
  // Carry an explicit search across App Router remounts. Opening a deep link,
  // revalidation and returning after deleting a record must not recreate it.
  useEffect(() => {
    if (
      !userId ||
      page !== 1 ||
      results.isFetching ||
      !results.isFetchedAfterMount
    )
      return;
    const key = ["dictionary", userId, "pending-history"];
    if (client.getQueryData(key) !== query) return;
    client.removeQueries({ queryKey: key, exact: true });
    if (failed || !first) return;
    const hit =
      "outcome" in first
        ? first.exact_groups.length > 0
        : first.items.some(
            ({ content }) => content.label.toLowerCase() === query.toLowerCase()
          );
    if (hit) writeHistory(userId, addHistory(readHistory(userId), query));
  }, [
    client,
    failed,
    first,
    page,
    query,
    results.isFetching,
    results.isFetchedAfterMount,
    userId
  ]);
  function search(q: string) {
    if (userId)
      client.setQueryData(["dictionary", userId, "pending-history"], q);
    if (q === query && page === 1) {
      void results.refetch();
      return;
    }
    router.push(`/dictionary?${new URLSearchParams({ q })}`);
  }
  return (
    <div
      className={cn(
        "animate-in mx-auto px-4 sm:px-6",
        query
          ? "pt-4 pb-10 md:pt-6"
          : "max-w-2xl pt-[clamp(3rem,22svh,15rem)] pb-12 has-[form:focus-within]:max-md:pt-4"
      )}
    >
      <DictionarySearch
        key={query}
        userId={userId}
        query={query}
        onSearch={search}
      />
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
          {profile.isError ||
          (failed && !hasResults) ? null : results.isPending ||
            profile.isPending ? (
            <ListSkeleton>{uiText("webDictionary:searching")}</ListSkeleton>
          ) : hasResults && results.data ? (
            <DictionaryResults
              key={`${query}:${page}`}
              query={query}
              page={page}
              pages={results.data.pages}
              onSearch={search}
              level={profile.data?.learning_settings?.cefr_level ?? "A1"}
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
