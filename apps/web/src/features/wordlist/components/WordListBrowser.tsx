"use client";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { UpdatingList } from "@/features/shell/Loading";

import { localText } from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webWordlistBrowser as webWordlist } from "@/i18n/messages/wordlist/browser";

import Link from "next/link";
import {
  useWordlistReturn,
  useRestoreWordlistFocus
} from "../hooks/useWordlistReturn";
import { useUserStore } from "@/stores/user";
import { useEffect, useState } from "react";
import { Button } from "@nyaapet/ui/components";
import { BookOpen, SearchX, Plus, ChevronRight } from "@/icons";
import { limitWordlistSearch } from "@/features/wordlist/search";
import { SearchField } from "@/features/shell/SearchField";
import { useWordlistInteractions } from "../hooks/useWordlistInteractions";
import { WordlistInteractions } from "./WordlistInteractions";
import { WordlistFavorites } from "./WordlistFavorites";
import { useWordLists } from "../hooks/useWordLists";
import { cn } from "@nyaapet/ui/lib/cn";
import { buttonClass, primaryButtonClass } from "../reading";
import {
  PageHeader,
  PageNotice,
  PageShell,
  Pager,
  Segmented,
  listCardClass
} from "@/features/shell/Page";

const stateMessages = {
  draft: localText(webWordlist, "webWordlistBrowser:private_draft"),
  pending: localText(webWordlist, "webWordlistBrowser:pending_review"),
  published: localText(webWordlist, "webWordlistBrowser:published"),
  rejected: localText(webWordlist, "webWordlistBrowser:rejected"),
  withdrawn: localText(webWordlist, "webWordlistBrowser:withdrawn")
};
export function WordListBrowser({ mine = false }: { mine?: boolean }) {
  const id = useUserStore((s) => s.user?.id);
  return <Browser key={JSON.stringify([id, mine])} mine={mine} />;
}
function Browser({ mine }: { mine: boolean }) {
  const uiText = useWebText(webWordlist);
  const { saved, save } = useWordlistReturn<{
    page: number;
    q: string;
    recommended: boolean;
  }>(mine ? "personal" : "public");
  const [page, setPage] = useState(saved?.value.page ?? 1);
  const [q, setQ] = useState(saved?.value.q ?? "");
  const [input, setInput] = useState(q);
  const [composing, setComposing] = useState(false);
  const pending = input !== q;
  function applySearch(value: string) {
    setQ(value);
    setPage(1);
  }
  useEffect(() => {
    if (!pending || composing) return;
    const timer = window.setTimeout(() => applySearch(input), 250);
    return () => window.clearTimeout(timer);
  }, [pending, composing, input]);
  const [recommended, setRecommended] = useState(
    saved?.value.recommended ?? false
  );
  const [favorites, setFavorites] = useState(false);
  const result = useWordLists(mine, page, q, recommended, !favorites);
  useRestoreWordlistFocus(saved, !!result.data && !result.isPlaceholderData);
  const interactions = useWordlistInteractions(
    !mine ? (result.data?.items.map((w) => w.id) ?? []) : []
  );
  return (
    <PageShell size="lg">
      <PageHeader
        title={
          mine
            ? uiText("webWordlistBrowser:my_word_lists")
            : uiText("webWordlistBrowser:public_word_lists")
        }
        actions={
          <>
            <Link
              className={cn(buttonClass, "min-h-11")}
              href={mine ? "/wordlists" : "/account/wordlists"}
            >
              {mine
                ? uiText("webWordlistBrowser:browse_public_word_lists")
                : uiText("webWordlistBrowser:my_word_lists")}
            </Link>
            <Link
              className={cn(primaryButtonClass, "min-h-11 px-5")}
              href="/wordlists/new"
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden />
              {uiText("webWordlistBrowser:create_word_list")}
            </Link>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center">
        {mine && (
          <Segmented
            label={uiText("webWordlistBrowser:my_word_list_categories")}
            value={favorites}
            options={[
              { value: false, label: uiText("webWordlistBrowser:create") },
              { value: true, label: uiText("webWordlistBrowser:favourites") }
            ]}
            onChange={(value) => {
              setFavorites(value);
              applySearch(composing ? q : input);
            }}
          />
        )}
        {!mine && (
          <Segmented
            label={uiText("webWordlistBrowser:word_list_categories")}
            value={recommended}
            options={[
              {
                value: false,
                label: uiText("webWordlistBrowser:all_public_word_lists")
              },
              { value: true, label: uiText("webWordlistBrowser:recommended") }
            ]}
            onChange={(value) => {
              setRecommended(value);
              applySearch(composing ? q : input);
            }}
          />
        )}
        <SearchField
          className="flex-1"
          aria-label={uiText("webWordlistBrowser:search_word_lists")}
          placeholder={uiText("webWordlistBrowser:search_word_list_names")}
          value={input}
          onValueChange={(value) => {
            setInput(limitWordlistSearch(value));
            if (!value && !composing) applySearch("");
          }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(event) => {
            setComposing(false);
            const value = limitWordlistSearch(event.currentTarget.value);
            setInput(value);
            if (!value) applySearch("");
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !composing &&
              !event.nativeEvent.isComposing &&
              pending
            )
              applySearch(input);
          }}
        />
      </div>
      {favorites ? (
        <UpdatingList busy={pending}>
          <WordlistFavorites page={page} q={q} onPageChange={setPage} />
        </UpdatingList>
      ) : result.isError && !pending ? (
        <PageNotice tone="error">
          {uiText("webWordlistBrowser:could_not_load_word_lists_please")}
          <button
            className="mx-1 font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => void result.refetch()}
          >
            {uiText("webWordlistBrowser:retry")}
          </button>
          。
        </PageNotice>
      ) : result.isPending ||
        result.isError ||
        (pending && !result.data.items.length) ? (
        <div
          className="grid gap-4 sm:grid-cols-2"
          data-page-pending=""
          aria-busy
        >
          <p className="sr-only">
            {uiText("webWordlistBrowser:loading_word_lists")}
          </p>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="glass h-[132px] motion-safe:animate-pulse rounded-3xl"
            />
          ))}
        </div>
      ) : (
        <UpdatingList busy={pending || result.isPlaceholderData}>
          {result.data.items.length === 0 ? (
            <ListEmpty
              icon={q ? SearchX : BookOpen}
              variant="page"
              heading={
                q
                  ? uiText("webWordlistBrowser:no_word_lists_contain_v0", {
                      v0: q
                    })
                  : uiText(
                      recommended
                        ? "webWordlistBrowser:no_recommendations"
                        : "webWordlistBrowser:no_word_lists"
                    )
              }
            >
              {!q && recommended && (
                <Button
                  type="button"
                  variant="link"
                  className="mt-2 min-h-11"
                  onClick={() => {
                    setRecommended(false);
                    setPage(1);
                  }}
                >
                  {uiText("webWordlistBrowser:view_all_public")}
                </Button>
              )}
            </ListEmpty>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {result.data.items.map((list) => (
                <li key={list.id}>
                  <div
                    className={cn(
                      listCardClass,
                      "wordlist-card group h-full max-sm:p-4"
                    )}
                  >
                    <Link
                      data-wordlist-return={list.id}
                      onClick={() => save({ page, q, recommended }, list.id)}
                      href={`${mine ? "/account" : ""}/wordlists/${list.id}`}
                      className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-muted text-primary">
                        <BookOpen className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="min-w-0 wrap-anywhere text-base font-semibold tracking-tight sm:text-lg text-foreground transition-colors group-hover:text-primary">
                            {list.name}
                          </h2>
                          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-foreground-muted">
                            {uiText(stateMessages[list.state])}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm text-foreground-muted">
                          <p className="flex shrink-0 gap-1">
                            <span className="tabular-nums">
                              {list.item_count}
                            </span>
                            <span className="text-sm text-foreground-muted">
                              {uiText("webWordlistBrowser:entries_2", {
                                count: list.item_count
                              })}
                            </span>
                          </p>
                          <p className="min-w-0 truncate">
                            {list.owner_user_id === null
                              ? uiText("webWordlistBrowser:platform_v0", {
                                  v0: list.owner_name
                                })
                              : list.owner_name}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className="size-4 shrink-0 text-foreground-muted"
                        aria-hidden
                      />
                    </Link>
                    {!mine && (
                      <WordlistInteractions
                        list={list}
                        stats={interactions.stats.data?.items.find(
                          (s) => s.wordlist_id === list.id
                        )}
                        state={interactions.states.data?.items.find(
                          (s) => s.wordlist_id === list.id
                        )}
                        tipState={interactions.tips.data?.items.find(
                          (s) => s.wordlist_id === list.id
                        )}
                        tipFailed={interactions.tips.isError}
                        failed={
                          interactions.stats.isError ||
                          (!!interactions.userId && interactions.states.isError)
                        }
                        onRetry={() => {
                          void interactions.stats.refetch();
                          if (interactions.userId) {
                            void interactions.states.refetch();
                            void interactions.tips.refetch();
                          }
                        }}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pager
            page={page}
            total={result.data.pagination.total_pages}
            onChange={setPage}
          />
        </UpdatingList>
      )}
    </PageShell>
  );
}
