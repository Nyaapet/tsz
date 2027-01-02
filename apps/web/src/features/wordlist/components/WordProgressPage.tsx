"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { MeResponse } from "@tsz/types";
import { HttpError } from "@tsz/api-client";
import { Button } from "@nyaapet/ui/components";
import {
  PageHeader,
  PageNotice,
  PageShell,
  Segmented
} from "@/features/shell/Page";
import { limitWordlistSearch } from "@/features/wordlist/search";
import { SearchField } from "@/features/shell/SearchField";
import { ListSkeleton } from "@/features/shell/Loading";
import { useWebText } from "@/i18n/client";
import { webWordProgress } from "@/i18n/messages/wordlist/progress";
import { webWordlistDetail } from "@/i18n/messages/wordlist/detail";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { useWordlistReader } from "../hooks/useWordlistReader";
import {
  useWordlistItems,
  WordlistContentChangedError
} from "../hooks/useWordlistItems";
import { wordListKeys } from "../hooks/useWordLists";
import { ProgressSummary, WordProgress, summarizeList } from "./WordProgress";

export function WordProgressPage({
  id,
  space,
  folder
}: {
  id: string;
  space?: "owned" | "favorites";
  folder?: string;
}) {
  const userId = useUserStore((s) => s.user?.id);
  const t = useWebText(webWordProgress);
  const ui = useWebText(webWordlistDetail);
  const mine = space === "owned";
  const { meta, profile, identity, canSeeProgress } = useWordlistReader(
    id,
    mine,
    userId
  );
  const params = new URLSearchParams();
  if (space) params.set("space", space);
  if (folder) params.set("folder", folder);
  params.set("wordlist", id);
  const href = space
    ? `/account/wordlists?${params}`
    : `/wordlists/${encodeURIComponent(id)}`;
  const failed = meta.isError || profile.isError || identity.error;
  return (
    <PageShell size="xl">
      <PageHeader
        back={{ href, label: ui("webWordlistDetail:back_to_word_list") }}
        title={t("webWordProgress:data")}
        description={meta.data?.name}
      />
      {failed ? (
        <PageNotice tone="error">
          {t("webWordProgress:failed")}{" "}
          <Button variant="ghost" onClick={() => window.location.reload()}>
            {t("webWordProgress:retry")}
          </Button>
        </PageNotice>
      ) : !userId || !meta.data || !profile.data || !identity.ready ? (
        <ListSkeleton>{t("webWordProgress:loading")}</ListSkeleton>
      ) : canSeeProgress ? (
        <ProgressContent
          key={JSON.stringify([
            userId,
            id,
            mine,
            profile.data.learning_settings
          ])}
          id={id}
          mine={mine}
          userId={userId}
          itemCount={meta.data.item_count}
          revision={meta.data.revision}
          settings={profile.data.learning_settings}
          reload={async () => {
            const result = await meta.refetch();
            return result.data?.revision === meta.data?.revision;
          }}
        />
      ) : (
        <PageNotice>{t("webWordProgress:restricted")}</PageNotice>
      )}
    </PageShell>
  );
}

function ProgressContent({
  id,
  mine,
  userId,
  revision,
  itemCount,
  settings,
  reload
}: {
  id: string;
  mine: boolean;
  userId: string;
  revision: number;
  itemCount: number;
  settings: MeResponse["learning_settings"];
  reload: () => Promise<boolean>;
}) {
  const t = useWebText(webWordProgress);
  const ui = useWebText(webWordlistDetail);
  const [expanded, setExpanded] = useState(() => new Set<string>());
  function toggleWord(id: string, open: boolean) {
    setExpanded((previous) => {
      if (previous.has(id) === open) return previous;
      const next = new Set(previous);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  const [filter, setFilter] = useState<"all" | "done" | "todo">("all");
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [composing, setComposing] = useState(false);
  useEffect(() => {
    if (composing) return;
    const timer = setTimeout(() => setQ(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query, composing]);
  const progress = useQuery({
    queryKey: [
      ...wordListKeys.mine(userId),
      "progress",
      id,
      revision,
      settings
    ],
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
    queryFn: async ({ signal }) => {
      const data = await api.wordList.learningProgress(id, { signal });
      if (data.revision !== revision) throw new WordlistContentChangedError();
      return data;
    },
    select: summarizeList
  });
  const items = useWordlistItems(
    { id, mine, userId, revision, sort: "author", requestView: "standard" },
    q,
    true
  );
  const first = items.data?.pages[0];
  const changed =
    progress.error instanceof WordlistContentChangedError ||
    items.error instanceof WordlistContentChangedError ||
    (!!first && first.revision !== revision);
  if (
    progress.error instanceof HttpError &&
    [403, 404].includes(progress.error.status)
  )
    return <PageNotice>{t("webWordProgress:restricted")}</PageNotice>;
  if (changed || progress.isError)
    return (
      <PageNotice tone="error">
        {changed
          ? ui("webWordlistDetail:the_word_list_changed_reload_it")
          : t("webWordProgress:failed")}
        <Button
          variant="ghost"
          disabled={progress.isFetching || items.isFetching}
          onClick={async () => {
            if (changed) {
              if (await reload())
                await Promise.all([items.refetch(), progress.refetch()]);
            } else await progress.refetch();
          }}
        >
          {changed
            ? ui("webWordlistDetail:reload_word_list")
            : t("webWordProgress:retry")}
        </Button>
      </PageNotice>
    );
  if (!progress.data)
    return <ListSkeleton>{t("webWordProgress:loading")}</ListSkeleton>;
  const eligible = progress.data.items.size;
  if (!itemCount)
    return <PageNotice>{t("webWordProgress:empty_list")}</PageNotice>;
  const rows =
    items.data?.pages.flatMap((p) =>
      p.items.filter((i) => {
        if (!i.entry && !i.custom_word) return false;
        if (!eligible || filter === "all") return true;
        const item = progress.data.items.get(i.item_id ?? i.entry_id!);
        return (
          item && (filter === "done" ? item.answered > 0 : item.answered === 0)
        );
      })
    ) ?? [];
  const searching = composing || query.trim() !== q || items.isPlaceholderData;
  return (
    <>
      <ProgressSummary summary={progress.data} itemCount={itemCount} />
      <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:mt-8">
        <h2 className="text-lg font-semibold sm:text-xl">
          {t(eligible ? "webWordProgress:details" : "webWordProgress:reading")}
        </h2>
        <SearchField
          className="w-1/2 min-[360px]:w-3/5 sm:w-72"
          compact
          aria-label={ui("webWordlistDetail:search_entries")}
          placeholder={ui("webWordlistDetail:search_spellings")}
          value={query}
          onValueChange={(value) => setQuery(limitWordlistSearch(value))}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
        />
      </div>
      {!!eligible && (
        <div className="mb-4">
          <Segmented
            label={t("webWordProgress:filter")}
            value={filter}
            options={[
              { value: "all", label: t("webWordProgress:all_words") },
              { value: "done", label: t("webWordProgress:done") },
              { value: "todo", label: t("webWordProgress:todo") }
            ]}
            onChange={setFilter}
          />
        </div>
      )}
      {searching || items.isPending ? (
        <p role="status" className="text-sm text-foreground-muted">
          {q || searching
            ? ui("webWordlistDetail:searching")
            : ui("webWordlistDetail:loading_entries")}
        </p>
      ) : (
        <>
          {rows.length ? (
            <WordProgress
              items={rows}
              summary={progress.data}
              expanded={expanded}
              onToggleWord={toggleWord}
            />
          ) : (
            !items.isError &&
            !items.hasNextPage && (
              <PageNotice>
                {q || filter !== "all"
                  ? ui("webWordlistDetail:no_matching_entries")
                  : ui("webWordlistDetail:all_loaded_entries_are_unavailable")}
              </PageNotice>
            )
          )}
          {items.isError ? (
            <PageNotice tone="error">
              {ui("webWordlistDetail:could_not_load_entries")}
              <Button
                variant="ghost"
                onClick={() =>
                  items.isFetchNextPageError
                    ? void items.fetchNextPage()
                    : void items.refetch()
                }
              >
                {ui("webWordlistDetail:retry")}
              </Button>
            </PageNotice>
          ) : (
            items.hasNextPage && (
              <Button
                variant="outline"
                className="mx-auto mt-5 flex"
                disabled={items.isFetching}
                onClick={() => void items.fetchNextPage()}
              >
                {items.isFetchingNextPage
                  ? ui("webWordlistDetail:loading_entries")
                  : t("webWordProgress:more")}
              </Button>
            )
          )}
        </>
      )}
    </>
  );
}
