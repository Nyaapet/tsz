"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@nyaapet/ui/components";
import type { LibraryItem, LibrarySpace } from "@tsz/types";
import { BookOpen, History } from "@/icons";
import { useWebText } from "@/i18n/client";
import { webWordlistLibrary } from "@/i18n/messages/wordlist/library";
import { api } from "@/lib/request";
import { wordListKeys } from "../hooks/useWordLists";
import { useWordlistReader } from "../hooks/useWordlistReader";

import { selectDefinition, selectTexts } from "../reading";

export function RecentWordlist({
  item,
  userId,
  space,
  href
}: {
  item: LibraryItem;
  userId: string;
  space: LibrarySpace;
  href: string;
}) {
  const t = useWebText(webWordlistLibrary);
  const mine = space === "owned";
  const id = item.wordlist_id!;
  const { meta, profile, identity, canSeeProgress } = useWordlistReader(
    id,
    mine,
    userId
  );
  const revision = item.wordlist?.revision;
  const allowed =
    meta.isSuccess &&
    meta.isFetchedAfterMount &&
    meta.data.revision === revision &&
    !meta.data.practice_expires_at;
  const entries = useQuery({
    queryKey: [...wordListKeys.mine(userId), "preview", space, id, revision],
    enabled: allowed,
    retry: false,
    refetchOnMount: "always",
    queryFn: ({ signal }) => {
      const fetchItems = mine ? api.wordList.myItems : api.wordList.items;
      return fetchItems(
        id,
        { page: 1, page_size: 4, view: "full" },
        { signal }
      );
    }
  });
  const page = entries.data;
  const progress = useQuery({
    queryKey: [
      ...wordListKeys.mine(userId),
      "progress",
      id,
      revision,
      profile.data?.learning_settings
    ],
    enabled: allowed && canSeeProgress,
    retry: false,
    queryFn: ({ signal }) => api.wordList.learningProgress(id, { signal })
  });
  const settings = profile.data?.learning_settings;
  const level = identity.identity === "teacher" ? "C2" : settings?.cefr_level;
  const rows =
    allowed &&
    entries.isSuccess &&
    entries.isFetchedAfterMount &&
    !entries.isFetching &&
    page?.revision === revision
      ? page?.items.filter((row) => row.entry || row.custom_word).slice(0, 4)
      : [];
  return (
    <div>
      <div className="relative isolate overflow-hidden rounded-[20px] bg-primary-muted p-7 pr-[36%]">
        <div
          aria-hidden
          className="absolute inset-y-2 right-3 -z-10 w-[32%] bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: "url(/images/wordlist-books.svg)" }}
        />
        <div className="flex items-center gap-2 text-sm text-primary">
          <History className="size-4" aria-hidden />
          {t("webWordlistLibrary:last_open")}
        </div>
        <h2 className="my-3 text-3xl font-bold tracking-tight wrap-anywhere">
          {item.name}
        </h2>
        <p className="text-sm text-foreground-muted">
          {item.wordlist?.owner_name} · {item.wordlist?.item_count}
        </p>
        <Button asChild className="mt-5">
          <Link href={href}>
            <BookOpen className="size-4" aria-hidden />
            {t("webWordlistLibrary:resume")}
          </Link>
        </Button>
      </div>
      {!!rows?.length && (
        <>
          <h3 className="mt-6 mb-2 text-lg font-semibold">
            {t("webWordlistLibrary:preview")}
          </h3>
          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const entry = row.entry;
              const definition =
                level &&
                entry?.pos
                  .flatMap((pos) => pos.meanings)
                  .map((meaning) =>
                    selectDefinition(meaning.definitions, level, meaning.level)
                  )
                  .find(Boolean);
              const key = row.item_id ?? row.entry_id;
              const result =
                canSeeProgress &&
                progress.isSuccess &&
                progress.data.revision === revision
                  ? progress.data.items.find((i) => i.item_id === key)
                  : undefined;
              return (
                <li
                  key={key}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-center gap-4 py-4 wrap-anywhere"
                >
                  <span className="tsz-words text-lg font-bold">
                    {row.custom_word?.word ?? entry?.label}
                  </span>
                  <span>
                    {row.custom_word?.definition ??
                      (definition &&
                        selectTexts(
                          definition.texts,
                          settings?.english_variant ?? null
                        )[0]?.content.text)}
                  </span>
                  {result && (
                    <span className="text-xs text-foreground-muted">
                      {t(
                        result.read_aloud ||
                          result.units.some((u) => u.results.length)
                          ? "webWordlistLibrary:practiced"
                          : "webWordlistLibrary:unpracticed"
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
