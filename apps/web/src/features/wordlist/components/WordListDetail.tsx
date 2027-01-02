"use client";
import type { ClassSource } from "@tsz/types";
import type { ClassScope } from "../hooks/useWordlistItems";
import { webClass } from "@/i18n/messages/class";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton } from "@/features/shell/Loading";

import { localText, type WebNotice } from "@/i18n/catalog";

import { useWebLocale, useWebText } from "@/i18n/client";
import dynamic from "next/dynamic";
import { phoneBindingRedirect } from "@tsz/shared/auth";
import { webWordlistDetail as webWordlist } from "@/i18n/messages/wordlist/detail";

import { webWordlistLibrary } from "@/i18n/messages/wordlist/library";
import { webWordProgress } from "@/i18n/messages/wordlist/progress";
import { useWordlistReader } from "../hooks/useWordlistReader";
import { DetailInteractions } from "./WordlistInteractions";
import { useEffect, useRef, useState, type ReactNode, Suspense } from "react";
import Link from "next/link";
import {
  useWordlistReturn,
  useRestoreWordlistFocus
} from "../hooks/useWordlistReturn";
import {
  ArrowLeft,
  ChartColumn,
  ChevronRight,
  Ellipsis,
  PencilLine
} from "@/icons";
import { ReadingControls } from "./ReadingControls";
import { compactWordlistQuery, useMedia } from "../hooks/useMedia";
import { HttpError } from "@tsz/api-client";
import { randomUuid, wordlistAudioWord } from "@tsz/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CustomReadingEntry } from "./CustomReadingEntry";
import { ReadingEntry, ReadingTable } from "./ReadingEntry";

import { AudioButton } from "@/features/audio/AudioButton";
import { useReadingSearch } from "../hooks/useReadingSearch";
import { useWordlistPlayback } from "../hooks/useWordlistPlayback";
import { WordlistPlayer, PlaybackAction } from "./WordlistPlayer";
import {
  useWordlistItems,
  WordlistContentChangedError
} from "../hooks/useWordlistItems";
import { useCustomAudio } from "../hooks/useCustomAudio";
import {
  Button,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuItem
} from "@nyaapet/ui/components";
import type {
  CEFRLevel,
  WordlistView,
  WordlistSort,
  MyWordlistItem,
  SubmitWordlist
} from "@tsz/types";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { wordListKeys } from "../hooks/useWordLists";
import { buttonClass, textButtonClass } from "../reading";
import { limitWordlistSearch } from "@/features/wordlist/search";
import { SearchField } from "@/features/shell/SearchField";
import { PageHeader, PageNotice, PageShell } from "@/features/shell/Page";

const AddToClassesDialog = dynamic(
  () => import("@/features/class/components/AddToClassesDialog")
);
const PracticeDialog = dynamic(() =>
  import("@/features/task/components/LearningPlanCreator").then(
    (m) => m.LearningPlanCreator
  )
);
const stateMessages = {
  draft: localText(webWordlist, "webWordlistDetail:private_draft"),
  pending: localText(webWordlist, "webWordlistDetail:pending_review"),
  published: localText(webWordlist, "webWordlistDetail:published"),
  rejected: localText(webWordlist, "webWordlistDetail:rejected"),
  withdrawn: localText(webWordlist, "webWordlistDetail:withdrawn")
};
const audioStatusMessages = {
  queued: localText(webWordlist, "webWordlistDetail:audio_queued"),
  processing: localText(webWordlist, "webWordlistDetail:generating_audio"),
  ready: localText(webWordlist, "webWordlistDetail:audio_generated"),
  refunding: localText(
    webWordlist,
    "webWordlistDetail:audio_incomplete_refund_processing"
  ),
  refunded: localText(
    webWordlist,
    "webWordlistDetail:audio_incomplete_refunded"
  )
};
const unavailableReasonMessages = {
  archived: localText(webWordlist, "webWordlistDetail:moved_to_trash"),
  unpublished: localText(webWordlist, "webWordlistDetail:not_published"),
  unsupported_schema: localText(
    webWordlist,
    "webWordlistDetail:this_publication_version_is_not_supported_yet"
  )
};

const CONTENT_CHANGED = localText(
  webWordlist,
  "webWordlistDetail:the_word_list_changed_reload_its_entries"
);
type ClassMode = ClassScope & {
  source: Pick<
    ClassSource,
    "id" | "name" | "author_name" | "item_count" | "is_private"
  >;
  overview: ReactNode;
  renderError: (error: unknown, retry: () => Promise<unknown>) => ReactNode;
};
export function WordListDetail({
  id,
  mine = false,
  embedded = false,
  workspaceActions,
  folder,
  editHref,
  classMode
}: {
  id: string;
  mine?: boolean;
  embedded?: boolean;
  workspaceActions?: ReactNode;
  folder?: string | null;
  editHref?: string;
  classMode?: ClassMode;
}) {
  const userId = useUserStore((s) => s.user?.id);
  return (
    <Detail
      key={JSON.stringify([
        userId,
        id,
        mine,
        embedded,
        folder,
        classMode?.classId,
        classMode?.role
      ])}
      id={id}
      classMode={classMode}
      mine={!classMode && mine}
      userId={userId}
      embedded={!!classMode || embedded}
      workspaceActions={workspaceActions}
      folder={folder}
      editHref={editHref}
    />
  );
}
function Detail({
  id,
  mine,
  userId,
  embedded,
  workspaceActions,
  folder,
  editHref,
  classMode
}: {
  id: string;
  mine: boolean;
  userId?: string;
  embedded?: boolean;
  workspaceActions?: ReactNode;
  folder?: string | null;
  editHref?: string;
  classMode?: ClassMode;
}) {
  const classText = useWebText(webClass);
  const uiText = useWebText(webWordlist);
  const locale = useWebLocale();
  const singleColumn = useMedia(compactWordlistQuery);
  const compact = singleColumn || !!embedded;
  const searchRef = useReadingSearch();
  const progressText = useWebText(webWordProgress);
  const [adding, setAdding] = useState(false);
  const libraryText = useWebText(webWordlistLibrary);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const canOpenPractice = useUserStore(
    (s) =>
      s.onboarded === true &&
      !phoneBindingRedirect(s.user, "/student/practice/new")
  );
  const toolbar = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const compactTools = singleColumn || narrow;

  const client = useQueryClient();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const lastAvailabilityRefresh = useRef(0);
  const [unavailableOpen, setUnavailableOpen] = useState<boolean>();
  const { saved, save } = useWordlistReturn<{
    query: string;
    view: WordlistView | "simple";
    sort: WordlistSort;
  }>(
    JSON.stringify(
      classMode
        ? [classMode.role, classMode.classId, id]
        : [id, mine, embedded, folder]
    )
  );
  const [q, setQ] = useState(saved?.value.query.trim() ?? "");
  const [query, setQuery] = useState(saved?.value.query ?? "");
  const [composing, setComposing] = useState(false);
  useEffect(() => {
    if (composing) return;
    const timer = setTimeout(() => setQ(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query, composing]);
  const [view, setView] = useState<WordlistView | "simple">(
    saved?.value.view ?? "standard"
  );
  const requestView = view === "full" ? "full" : "standard";
  const [sort, setSort] = useState<WordlistSort>(saved?.value.sort ?? "author");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WebNotice>("");
  const [submit, setSubmit] = useState<SubmitWordlist | null>(null);
  const { keys, meta, profile, identity, hydrated, canSeeProgress } =
    useWordlistReader(id, mine, userId, classMode);
  const hasList = !!classMode || meta.isSuccess;
  const availability = useQuery({
    queryKey: [...keys, "availability", id, meta.data?.revision],
    enabled: !classMode && meta.isSuccess,
    refetchOnMount: "always",
    queryFn: ({ signal }) =>
      mine
        ? api.wordList.myAvailability(id, { signal })
        : api.wordList.availability(id, { signal })
  });
  const source = {
    classScope: classMode
      ? { role: classMode.role, classId: classMode.classId }
      : undefined,
    id,
    mine,
    userId,
    revision: meta.data?.revision,
    sort,
    requestView
  } as const;
  const items = useWordlistItems(source, q, hasList);
  useEffect(() => {
    const target = toolbar.current;
    if (!target || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setNarrow(entry.contentRect.width < 900);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasList]);
  const firstPage = items.data?.pages[0];
  useRestoreWordlistFocus(saved, !!firstPage && hasList);
  useEffect(() => {
    if (
      embedded &&
      userId &&
      meta.isSuccess &&
      meta.isFetchedAfterMount &&
      !meta.data.practice_expires_at &&
      firstPage?.revision === meta.data.revision &&
      !items.isPlaceholderData &&
      firstPage.items.some((item) => item.entry || item.custom_word)
    ) {
      client.setQueryData(
        [...wordListKeys.mine(userId), "recent", mine ? "owned" : "favorites"],
        id
      );
    }
  }, [
    embedded,
    userId,
    mine,
    id,
    client,
    meta.isSuccess,
    meta.isFetchedAfterMount,
    meta.data,
    firstPage,
    items.isPlaceholderData
  ]);
  const availabilityVersionChanged =
    !!availability.data && availability.data.revision !== meta.data?.revision;
  const readingVersionChanged =
    !classMode && !!firstPage && firstPage.revision !== meta.data?.revision;
  const canManage = mine && !meta.data?.practice_expires_at;
  const canAdd =
    canManage &&
    identity.ready &&
    identity.verified &&
    identity.identity === "teacher";
  const reviews = useQuery({
    queryKey: [...keys, "reviews", id],
    enabled: canManage && !!userId && !!meta.data,
    queryFn: ({ signal }) => api.wordList.reviews(id, { signal })
  });
  const ready = classMode
    ? classMode.role === "teacher" || profile.isSuccess
    : hydrated && (!userId || (identity.ready && profile.isSuccess));
  const updatingSearch =
    composing || query.trim() !== q || items.isPlaceholderData;
  const level: CEFRLevel =
    (classMode?.role ?? identity.identity) === "teacher"
      ? "C2"
      : (profile.data?.learning_settings?.cefr_level ??
        (classMode ? "Pre-A1" : "C2"));
  const variant = profile.data?.learning_settings?.english_variant ?? null;
  const loadedItems = items.data?.pages.flatMap((page) => page.items) ?? [];
  const customIds = loadedItems.flatMap((item) =>
    item.custom_word && item.item_id ? [item.item_id] : []
  );
  const audio = useCustomAudio(
    id,
    customIds,
    mine,
    userId,
    !classMode && customIds.length > 0 && !updatingSearch
  );
  const audioByItem = new Map(
    classMode ? [] : audio.data?.items.map((item) => [item.item_id, item])
  );
  const locales =
    variant === "AmE"
      ? (["en-US", "en-GB"] as const)
      : (["en-GB", "en-US"] as const);
  const unavailableItems = loadedItems.filter(
    (item) => !item.entry && !item.custom_word
  );
  const availabilityCountsChanged =
    !!availability.data &&
    (availability.data.unavailable_count < unavailableItems.length ||
      availability.data.available_count <
        loadedItems.length - unavailableItems.length);
  const availabilityData =
    !availabilityVersionChanged && !availabilityCountsChanged
      ? availability.data
      : undefined;
  const allUnavailable = availabilityData?.available_count === 0;
  const playback = useWordlistPlayback(source, {
    level,
    variant,
    allowed:
      ready &&
      meta.isSuccess &&
      !readingVersionChanged &&
      !(items.error instanceof WordlistContentChangedError) &&
      !availabilityVersionChanged &&
      !allUnavailable,
    expiresAt: meta.data?.practice_expires_at
  });
  const listChanged =
    readingVersionChanged || playback.changed || availabilityVersionChanged;
  const activeId = playback.current?.id;
  const playingOrder = playback.session?.source.sort;
  const filtered =
    !!query.trim() ||
    updatingSearch ||
    (!!playingOrder && playingOrder !== sort);
  const activeVisible =
    !!activeId &&
    loadedItems.some((i) => (i.item_id ?? i.entry_id) === activeId);
  const locate = () => {
    if (!playback.session) return;
    setQuery("");
    setQ("");
    setSort(playback.session.source.sort);
    if (
      (filtered || !activeVisible) &&
      requestView !== playback.session.source.requestView
    )
      setView(playback.session.source.requestView);
    playback.setFollow(true);
  };
  const showPublicationCheck =
    canManage &&
    !!meta.data &&
    meta.data.state !== "pending" &&
    meta.data.state !== "published";
  const publicationHasUnavailable =
    (availabilityData?.unavailable_count ?? 0) > 0 ||
    unavailableItems.length > 0;
  const canSubmit =
    !!availabilityData &&
    !availability.isFetching &&
    !availability.isError &&
    !publicationHasUnavailable;
  const unavailableExpanded =
    unavailableOpen ?? (showPublicationCheck && publicationHasUnavailable);
  const {
    dataUpdatedAt: itemsUpdatedAt,
    hasNextPage,
    isFetching,
    isError,
    fetchNextPage
  } = items;
  const { isFetching: availabilityFetching, refetch: refetchAvailability } =
    availability;
  useEffect(() => {
    if (
      availabilityCountsChanged &&
      !availabilityVersionChanged &&
      !availabilityFetching &&
      lastAvailabilityRefresh.current !== itemsUpdatedAt
    ) {
      lastAvailabilityRefresh.current = itemsUpdatedAt;
      void refetchAvailability();
    }
  }, [
    availabilityCountsChanged,
    availabilityVersionChanged,
    availabilityFetching,
    itemsUpdatedAt,
    refetchAvailability
  ]);
  useEffect(() => {
    const target = loadMoreRef.current;
    if (
      !target ||
      !ready ||
      updatingSearch ||
      allUnavailable ||
      !hasNextPage ||
      isFetching ||
      isError
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void fetchNextPage({ cancelRefetch: false });
      },
      { rootMargin: "200px" }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [
    meta.isSuccess,
    ready,
    updatingSearch,
    allUnavailable,
    hasNextPage,
    isFetching,
    isError,
    fetchNextPage
  ]);
  async function reloadWordlist() {
    const revision = meta.data?.revision;
    const result = await meta.refetch();
    if (result.isSuccess && result.data.revision === revision) {
      await Promise.all([
        refetchAvailability(),
        client.resetQueries({ queryKey: [...keys, "items", "infinite", id] })
      ]);
    }
  }
  async function action(kind: "submit" | "withdraw") {
    if (busy || !meta.data || (kind === "submit" && !canSubmit)) return;
    if (
      kind === "withdraw" &&
      !window.confirm(
        uiText(
          "webWordlistDetail:withdrawing_makes_this_list_private_and_removes_recommendations_immediat"
        )
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      if (kind === "submit") {
        const payload = (submit?.expected_revision === meta.data.revision
          ? submit
          : null) ?? {
          expected_revision: meta.data.revision,
          idempotency_key: randomUuid()
        };
        setSubmit(payload);
        await api.wordList.publish(id, payload);
        setSubmit(null);
      } else
        await api.wordList.withdraw(id, {
          expected_revision: meta.data.revision
        });
      await client.invalidateQueries({ queryKey: wordListKeys.all });
    } catch (cause) {
      const rejected =
        cause instanceof HttpError &&
        cause.status >= 400 &&
        cause.status < 500 &&
        cause.status !== 408;
      if (kind === "submit" && rejected) setSubmit(null);
      if (!rejected) {
        setError(
          kind === "submit"
            ? localText(
                webWordlist,
                "webWordlistDetail:could_not_confirm_the_publication_request_reload_to_check_the_list_statu"
              )
            : localText(
                webWordlist,
                "webWordlistDetail:could_not_confirm_withdrawal_reload_to_check_the_list_status_before_tryi"
              )
        );
      } else if (
        kind === "submit" &&
        cause.status === 400 &&
        cause.code === "validation_failed"
      ) {
        setError(
          localText(
            webWordlist,
            "webWordlistDetail:cannot_request_publication_the_list_contains_unavailable_entries_check_t"
          )
        );
        setUnavailableOpen(true);
        void client.invalidateQueries({ queryKey: wordListKeys.all });
      } else if (cause.status === 409) {
        setError(
          localText(
            webWordlist,
            "webWordlistDetail:the_word_list_changed_reload_before_continuing"
          )
        );
      } else {
        setError(
          kind === "submit"
            ? localText(
                webWordlist,
                "webWordlistDetail:could_not_request_publication_reload_and_try_again"
              )
            : localText(
                webWordlist,
                "webWordlistDetail:could_not_withdraw_reload_and_try_again"
              )
        );
      }
    } finally {
      setBusy(false);
    }
  }
  const back = {
    href: mine ? "/account/wordlists" : "/wordlists",
    label: uiText("webWordlistDetail:back_to_word_list")
  };
  if (!classMode && meta.isError)
    return (
      <PageShell size="lg" embedded={embedded}>
        <PageHeader back={back} title={uiText("webWordlistDetail:word_list")} />
        <PageNotice tone="error">
          {uiText(
            "webWordlistDetail:the_word_list_does_not_exist_is_inaccessible_or_cannot_be_loaded"
          )}
          <button
            className={textButtonClass}
            onClick={() => void meta.refetch()}
          >
            {uiText("webWordlistDetail:retry")}
          </button>
        </PageNotice>
      </PageShell>
    );
  const list = classMode?.source ?? meta.data;
  if (!list)
    return (
      <PageShell size="lg" embedded={embedded}>
        <ListSkeleton>
          {uiText("webWordlistDetail:loading_word_list")}
        </ListSkeleton>
      </PageShell>
    );
  const state = meta.data?.state;
  const origin = new URLSearchParams();
  if (mine || embedded) origin.set("space", mine ? "owned" : "favorites");
  if (folder) origin.set("folder", folder);
  const progressHref = `/account/wordlists/${encodeURIComponent(id)}/progress${origin.has("space") ? "?" + origin : ""}`;
  const description = uiText("webWordlistDetail:v0_v1_v2_entries", {
    v0: classMode?.source.author_name ?? meta.data?.owner_name ?? "",
    v1: classMode
      ? classText(
          classMode.source.is_private ? "webClass:private" : "webClass:public"
        )
      : meta.data?.practice_expires_at
        ? uiText("webWordlistDetail:practice_until", {
            v0: new Date(meta.data.practice_expires_at).toLocaleString(locale, {
              dateStyle: "medium",
              timeStyle: "short"
            })
          })
        : uiText(stateMessages[state!]),
    v2: list.item_count
  });
  const practiceButton = {
    size: compact ? "compact" : "default",
    className: compact
      ? "min-h-11 min-w-0 flex-1 whitespace-normal px-2 text-center sm:min-h-11 sm:flex-auto sm:px-4"
      : "min-h-11"
  } as const;
  const inlinePractice = canOpenPractice && canSeeProgress;
  const space = embedded ? (mine ? "owned" : "favorites") : undefined;
  const practiceActions = (
    <>
      {compact && canAdd && (
        <Button {...practiceButton} onClick={() => setAdding(true)}>
          {libraryText("webWordlistLibrary:add_to_classes")}
        </Button>
      )}
      <Button
        {...practiceButton}
        variant={compact && canAdd ? "outline" : "default"}
        asChild
      >
        <Link
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey ||
              event.button !== 0
            )
              return;
            playback.pause();
            save({ query, view, sort }, "practice");
            if (inlinePractice) {
              event.preventDefault();
              setPracticeOpen(true);
            }
          }}
          data-wordlist-return="practice"
          href={`/student/practice/new?${new URLSearchParams({ wordlist: id, source: mine ? "owned" : "public", ...(space ? { space } : {}) })}`}
        >
          <PencilLine className="size-[18px]" aria-hidden />
          {identity.identity === "teacher"
            ? libraryText("webWordlistLibrary:switch_and_practice")
            : uiText("webWordlistDetail:start_practice")}
        </Link>
      </Button>
      <Button
        {...practiceButton}
        variant="outline"
        onClick={playback.toggle}
        disabled={
          !playback.enabled ||
          !firstPage ||
          !list.item_count ||
          playback.changed
        }
      >
        <PlaybackAction player={playback} />
      </Button>
    </>
  );
  const canWithdraw = state === "pending" || state === "published";
  const editLink = canManage && (
    <Link
      href={editHref ?? `/account/wordlists/${id}/edit`}
      onClick={() => save({ query, view, sort }, "edit")}
      data-wordlist-return="edit"
    >
      {uiText(
        canWithdraw
          ? "webWordlistDetail:view_and_edit"
          : "webWordlistDetail:edit_word_list"
      )}
    </Link>
  );
  const pageLink = mine
    ? state === "published" && (
        <Link href={`/wordlists/${id}`}>
          {uiText("webWordlistDetail:view_public_page")}
        </Link>
      )
    : !!meta.data &&
      meta.data.owner_user_id === userId && (
        <Link href={`/account/wordlists/${id}`}>
          {uiText("webWordlistDetail:manage_my_word_lists")}
        </Link>
      );
  const publicationLabel = canWithdraw
    ? uiText(
        busy
          ? "webWordlistDetail:processing"
          : "webWordlistDetail:withdraw_to_private"
      )
    : uiText(
        busy
          ? "webWordlistDetail:submitting"
          : "webWordlistDetail:request_publication"
      );
  const publicationHint =
    showPublicationCheck && canSubmit
      ? uiText(
          "webWordlistDetail:once_approved_other_users_can_find_and_use_this_list"
        )
      : null;
  const publicationProps = {
    disabled: busy || (!canWithdraw && !canSubmit),
    "aria-describedby":
      !canWithdraw && !canSubmit
        ? "publication-availability-message"
        : publicationHint
          ? "publication-hint"
          : undefined
  };
  const togglePublication = () =>
    void action(canWithdraw ? "withdraw" : "submit");
  return (
    <PageShell size="xl" embedded={embedded}>
      {meta.data && canAdd && adding && userId && (
        <AddToClassesDialog
          userId={userId}
          source={{ name: list.name, wordlist: meta.data }}
          onClose={() => setAdding(false)}
        />
      )}
      {meta.data && practiceOpen && inlinePractice && userId && (
        <Suspense
          fallback={
            <p role="status">{uiText("webWordlistDetail:loading_word_list")}</p>
          }
        >
          <PracticeDialog
            userId={userId}
            directPractice
            space={space}
            dialog={{ list: meta.data, onClose: () => setPracticeOpen(false) }}
          />
        </Suspense>
      )}
      <WordlistPlayer
        player={playback}
        total={availabilityData?.available_count ?? list.item_count}
        filtered={filtered}
        visible={activeVisible}
        onLocate={locate}
      />
      {compact ? (
        <header>
          {!embedded && (
            <Link
              className="inline-flex min-h-11 items-center text-sm text-primary"
              href={back.href}
            >
              <ArrowLeft className="inline size-4 mr-1 align-middle" />
              {back.label}
            </Link>
          )}
          <div className="sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-2">
            <div className="min-w-0 sm:flex-1 sm:basis-52">
              <div className="flex items-center gap-2">
                <h1 className="min-w-0 flex-1 text-balance text-xl font-bold leading-7 tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
                  {list.name}
                </h1>
                {(canManage || pageLink) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="-my-1 -mr-2 size-11"
                        aria-label={uiText("webWordlistDetail:actions")}
                      >
                        <Ellipsis className="size-5" aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="max-w-[min(18rem,calc(100vw-2rem))] [&_[role=menuitem]]:min-h-11"
                    >
                      {editLink && (
                        <DropdownMenuItem asChild>{editLink}</DropdownMenuItem>
                      )}
                      {pageLink && (
                        <DropdownMenuItem asChild>{pageLink}</DropdownMenuItem>
                      )}
                      {canManage && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            {...publicationProps}
                            onSelect={togglePublication}
                          >
                            {publicationLabel}
                          </DropdownMenuItem>
                          {publicationHint && (
                            <p
                              id="publication-hint"
                              className="px-3 pb-2 text-xs leading-5 text-foreground-muted"
                            >
                              {publicationHint}
                            </p>
                          )}
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <p className="break-words text-xs leading-5 text-foreground-muted">
                {description}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 sm:mt-0 sm:items-center max-sm:[&>*]:basis-28">
              {!classMode && practiceActions}
              {workspaceActions}
            </div>
          </div>
        </header>
      ) : (
        <PageHeader
          back={embedded ? undefined : back}
          eyebrow={
            embedded
              ? undefined
              : mine
                ? uiText("webWordlistDetail:my_word_lists")
                : uiText("webWordlistDetail:word_list_library")
          }
          title={list.name}
          description={<span className="break-words">{description}</span>}
          actions={
            <>
              {practiceActions}
              {canAdd && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdding(true)}
                >
                  {libraryText("webWordlistLibrary:add_to_classes")}
                </Button>
              )}
              {editLink && (
                <Button asChild variant="outline">
                  {editLink}
                </Button>
              )}
            </>
          }
        />
      )}
      {classMode ? (
        classMode.overview
      ) : (
        <section
          className={compact ? "" : "sm:border-b sm:border-border/70 sm:pb-5"}
        >
          <div>
            <h2 className="sr-only">
              {uiText("webWordlistDetail:word_list_overview")}
            </h2>
            {!compact && (
              <div className="flex flex-wrap gap-2 empty:hidden">
                {canManage && (
                  <button
                    className={buttonClass}
                    {...publicationProps}
                    onClick={togglePublication}
                  >
                    {publicationLabel}
                  </button>
                )}
                {pageLink && (
                  <Button variant="outline" asChild>
                    {pageLink}
                  </Button>
                )}
              </div>
            )}
            {mine && (state === "pending" || (!compact && publicationHint)) && (
              <p
                id="publication-hint"
                className="mt-4 text-sm leading-6 text-foreground-muted"
              >
                {state === "pending"
                  ? uiText(
                      "webWordlistDetail:publication_is_under_review_only_you_can_view_the_list_until_approved"
                    )
                  : publicationHint}
              </p>
            )}
            {showPublicationCheck && !canSubmit && (
              <p
                id="publication-availability-message"
                role="status"
                className="mt-4 text-sm text-foreground-muted"
              >
                {publicationHasUnavailable
                  ? uiText(
                      "webWordlistDetail:remove_or_replace_unavailable_entries_before_requesting_publication"
                    )
                  : availability.isError ||
                      (availability.isSuccess && !availabilityData)
                    ? uiText(
                        "webWordlistDetail:could_not_confirm_all_entries_are_available_retry_below_before_applying"
                      )
                    : uiText(
                        "webWordlistDetail:checking_entry_availability_please_wait"
                      )}
              </p>
            )}
            {error && (
              <p role="alert" className="mt-4 text-sm text-danger">
                {uiText(error)}
              </p>
            )}
            {canManage && reviews.data?.withdraw_reason && (
              <p className="mt-4 rounded-2xl bg-muted/70 px-4 py-3 text-sm leading-6">
                {uiText("webWordlistDetail:withdrawal_reason_v0", {
                  v0: reviews.data.withdraw_reason
                })}
              </p>
            )}
            {canManage && reviews.data?.items[0]?.reason && (
              <p className="mt-4 rounded-2xl bg-muted/70 px-4 py-3 text-sm leading-6">
                {uiText("webWordlistDetail:review_comments_v0", {
                  v0: reviews.data.items[0].reason
                })}
              </p>
            )}
            {canManage && reviews.isError && (
              <p role="alert" className="mt-4 text-sm text-danger">
                {uiText("webWordlistDetail:could_not_load_review_history")}
              </p>
            )}
            {availabilityData &&
              (!compact ||
                availabilityData.available_count !== list.item_count ||
                !!availabilityData.custom_count ||
                availabilityData.unavailable_count > 0) && (
                <p
                  className={
                    compact
                      ? "mt-2 text-xs leading-5 text-foreground-muted"
                      : "mt-4 text-sm text-foreground-muted"
                  }
                >
                  {uiText(
                    "webWordlistDetail:entire_word_list_v0_readable_entries",
                    {
                      v0: availabilityData.available_count
                    }
                  )}
                  {!!availabilityData.custom_count &&
                    uiText("webWordlistDetail:including_v0_custom_entries", {
                      v0: availabilityData.custom_count
                    })}
                  {availabilityData.unavailable_count > 0 &&
                    uiText(
                      "webWordlistDetail:v0_unavailable_and_excluded_from_questions",
                      {
                        v0: availabilityData.unavailable_count
                      }
                    )}
                </p>
              )}
            {(listChanged ||
              availability.isError ||
              (availability.isSuccess && !availabilityData)) && (
              <p role="alert" className="mt-4 text-sm text-foreground-muted">
                {listChanged
                  ? uiText("webWordlistDetail:the_word_list_changed_reload_it")
                  : uiText(
                      "webWordlistDetail:could_not_read_the_available_count_loaded_entries_can_still_be_read"
                    )}{" "}
                <button
                  className={textButtonClass}
                  disabled={availabilityFetching}
                  onClick={() =>
                    void (listChanged
                      ? reloadWordlist()
                      : refetchAvailability())
                  }
                >
                  {listChanged
                    ? uiText("webWordlistDetail:reload_word_list")
                    : uiText("webWordlistDetail:retry")}
                </button>
              </p>
            )}
            {meta.data && !mine && state === "published" && (
              <DetailInteractions list={meta.data} />
            )}
          </div>
        </section>
      )}
      <div
        ref={toolbar}
        className="my-3 flex flex-wrap items-center gap-2 sm:gap-3"
      >
        <SearchField
          ref={searchRef}
          onFocus={() => playback.setFollow(false)}
          compact={compactTools}
          className={`min-w-24 flex-1 pointer-coarse:[&_input]:text-base/5 ${compactTools ? "" : "max-w-sm"}`}
          aria-label={uiText("webWordlistDetail:search_entries")}
          placeholder={uiText("webWordlistDetail:search_spellings")}
          value={query}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(event) => {
            setComposing(false);
            setQuery(limitWordlistSearch(event.currentTarget.value));
          }}
          onValueChange={(value) => {
            playback.setFollow(false);
            setQuery(limitWordlistSearch(value));
          }}
        />
        <ReadingControls
          compact={compactTools}
          view={view}
          onViewChange={setView}
          sort={sort}
          onSortChange={setSort}
        />
        {canSeeProgress && (
          <Button
            asChild
            variant="ghost"
            size="compact"
            className="ml-auto min-h-11 gap-1 px-1 text-sm sm:gap-2 sm:px-3"
          >
            <Link
              href={progressHref}
              prefetch={false}
              data-wordlist-return="progress"
              onClick={() => save({ query, view, sort }, "progress")}
            >
              <ChartColumn
                className="size-[18px] max-[360px]:hidden"
                aria-hidden
              />
              {progressText("webWordProgress:data")}
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          </Button>
        )}
      </div>
      {updatingSearch && (
        <p role="status" className="mb-5 text-xs text-foreground-muted">
          {uiText("webWordlistDetail:searching")}
        </p>
      )}
      {classMode && items.isError ? (
        items.error instanceof WordlistContentChangedError ||
        (items.error instanceof HttpError && items.error.status === 409) ? (
          <PageNotice tone="error">
            {classText("webClass:reader_changed")}
          </PageNotice>
        ) : (
          classMode.renderError(items.error, items.refetch)
        )
      ) : !ready ? (
        profile.isError || identity.error ? (
          <PageNotice tone="error">
            {uiText(
              "webWordlistDetail:could_not_read_reading_settings_reload_definitions_for_unconfirmed_level"
            )}
            {profile.isError && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void profile.refetch()}
              >
                {uiText("webWordlistDetail:retry")}
              </Button>
            )}
          </PageNotice>
        ) : (
          <ListSkeleton>
            {uiText("webWordlistDetail:loading_reading_settings")}
          </ListSkeleton>
        )
      ) : items.isError && loadedItems.length === 0 ? (
        <PageNotice tone="error">
          {view === "full"
            ? uiText(
                "webWordlistDetail:full_content_is_unavailable_switch_to_standard_mode_or"
              )
            : uiText("webWordlistDetail:could_not_load_entries")}
          <button
            className={textButtonClass}
            disabled={items.isFetching}
            onClick={() => void items.refetch()}
          >
            {items.isFetching
              ? uiText("webWordlistDetail:retrying")
              : uiText("webWordlistDetail:retry")}
          </button>
          。
        </PageNotice>
      ) : !items.data ? (
        <ListSkeleton>
          {uiText("webWordlistDetail:loading_entries")}
        </ListSkeleton>
      ) : (
        <>
          {(unavailableItems.length > 0 ||
            (availabilityData?.unavailable_count ?? 0) > 0) && (
            <details
              className="mb-6 break-words rounded-2xl border border-border/60 bg-muted/70 px-4 py-3 text-sm leading-6"
              open={unavailableExpanded}
              onToggle={(event) => setUnavailableOpen(event.currentTarget.open)}
            >
              <summary className="cursor-pointer font-medium">
                {uiText("webWordlistDetail:view_unavailable_entries")}
                {availabilityData
                  ? uiText("webWordlistDetail:v0_in_the_entire_list", {
                      v0: availabilityData.unavailable_count
                    })
                  : uiText("webWordlistDetail:v0_loaded", {
                      v0: unavailableItems.length
                    })}
              </summary>
              <p className="mt-3 text-foreground-muted">
                {uiText(
                  "webWordlistDetail:references_and_notes_are_preserved_reading_resumes_when_entries_return"
                )}
              </p>
              {canManage && (
                <p className="mt-2">
                  <Link
                    className={textButtonClass}
                    href={editHref ?? `/account/wordlists/${id}/edit`}
                  >
                    {uiText("webWordlistDetail:remove_or_replace")}
                  </Link>
                  {(state === "published" || state === "pending") &&
                    uiText(
                      "webWordlistDetail:withdraw_to_private_before_editing_the_list"
                    )}
                </p>
              )}
              {unavailableExpanded && (
                <ul className="mt-3 space-y-2">
                  {unavailableItems.map((item) => (
                    <li
                      key={item.item_id ?? item.entry_id}
                      className="border-t border-border/60 pt-2"
                    >
                      {mine &&
                        typeof (item as MyWordlistItem).entry_label ===
                          "string" && (
                          <span className="tsz-words">
                            {(item as MyWordlistItem).entry_label} ·{" "}
                          </span>
                        )}
                      {uiText(
                        "webWordlistDetail:original_position_v0_entry_unavailable",
                        {
                          v0: item.position + 1
                        }
                      )}
                      {mine && (item as MyWordlistItem).unavailable_reason && (
                        <p className="text-foreground-muted">
                          {uiText("webWordlistDetail:reason_v0", {
                            v0: uiText(
                              unavailableReasonMessages[
                                (item as MyWordlistItem).unavailable_reason!
                              ]
                            )
                          })}
                        </p>
                      )}
                      {item.author_note && (
                        <p className="whitespace-pre-wrap">
                          {uiText("webWordlistDetail:note_v0", {
                            v0: item.author_note
                          })}
                        </p>
                      )}
                      {mine &&
                        "private_note" in item &&
                        (item as MyWordlistItem).private_note && (
                          <p className="whitespace-pre-wrap rounded-2xl border border-dashed border-border px-4 py-3 text-foreground-muted">
                            {uiText("webWordlistDetail:private_note_v0", {
                              v0: (item as MyWordlistItem).private_note
                            })}
                          </p>
                        )}
                    </li>
                  ))}
                </ul>
              )}
              {unavailableExpanded &&
                (allUnavailable ||
                  (showPublicationCheck &&
                    (availabilityData?.unavailable_count ?? 0) >
                      unavailableItems.length)) &&
                hasNextPage &&
                !isError && (
                  <button
                    className={textButtonClass}
                    disabled={isFetching || updatingSearch}
                    onClick={() => void fetchNextPage({ cancelRefetch: false })}
                  >
                    {allUnavailable
                      ? uiText(
                          "webWordlistDetail:load_more_unavailable_entries"
                        )
                      : uiText(
                          "webWordlistDetail:load_more_entries_to_see_reasons"
                        )}
                  </button>
                )}
              {(availabilityData?.unavailable_count ?? 0) >
                unavailableItems.length && (
                <p className="mt-2 text-foreground-muted">
                  {uiText(
                    "webWordlistDetail:only_loaded_items_matching_the_current_search_are_shown_here_other_items"
                  )}
                  {showPublicationCheck && q.trim() && (
                    <button
                      className={textButtonClass}
                      onClick={() => {
                        setQuery("");
                        setQ("");
                      }}
                    >
                      {uiText("webWordlistDetail:clear_search_to_see_reasons")}
                    </button>
                  )}
                </p>
              )}
            </details>
          )}
          {!classMode && audio.isError && customIds.length > 0 && (
            <p role="status" className="mb-4 text-sm text-foreground-muted">
              {uiText(
                "webWordlistDetail:audio_is_unavailable_the_list_content_can_still_be_read"
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void audio.refetch()}
              >
                {uiText("webWordlistDetail:retry_loading_audio")}
              </Button>
            </p>
          )}
          <div aria-busy={updatingSearch}>
            <ReadingTable full={view === "full"} simple={view === "simple"}>
              {loadedItems.map((item) =>
                item.entry || item.custom_word ? (
                  <tbody
                    key={item.item_id ?? item.entry_id}
                    ref={
                      activeId && activeId === (item.item_id ?? item.entry_id)
                        ? playback.rowRef
                        : undefined
                    }
                    aria-current={
                      activeId && activeId === (item.item_id ?? item.entry_id)
                        ? true
                        : undefined
                    }
                    className="break-words border-b border-border/60 last:border-b-0 aria-[current=true]:bg-primary-muted aria-[current=true]:[&_td.sticky]:bg-primary-muted aria-[current=true]:[&_td.sticky]:shadow-[inset_3px_0_var(--color-primary)] aria-[current=true]:[&_h2]:text-primary"
                  >
                    {item.custom_word ? (
                      <CustomReadingEntry
                        word={item.custom_word}
                        full={view === "full"}
                        simple={view === "simple"}
                        speaking={
                          activeId === item.item_id && !!playback.meaning
                        }
                      >
                        {audioByItem.get(item.item_id!)?.word ===
                          wordlistAudioWord(item.custom_word.word) &&
                          (audioByItem.get(item.item_id!)?.status ===
                          "ready" ? (
                            <div className="flex flex-wrap items-center gap-3">
                              {locales.map((locale) => (
                                <span
                                  key={locale}
                                  className="inline-flex items-center text-xs text-foreground-muted"
                                >
                                  {locale === "en-GB"
                                    ? uiText("webWordlistDetail:british")
                                    : uiText("webWordlistDetail:american")}
                                  <AudioButton
                                    label={uiText(
                                      "webWordlistDetail:play_v0_v1_audio",
                                      {
                                        v0: item.custom_word!.word,
                                        v1: uiText(
                                          locale === "en-GB"
                                            ? "webWordlistDetail:british"
                                            : "webWordlistDetail:american"
                                        )
                                      }
                                    )}
                                    onPlayRequest={playback.playSingle}
                                    sign={(signal) =>
                                      mine
                                        ? api.wordList.myCustomAudioUrl(
                                            id,
                                            item.item_id!,
                                            locale,
                                            { signal }
                                          )
                                        : api.wordList.customAudioUrl(
                                            id,
                                            item.item_id!,
                                            locale,
                                            { signal }
                                          )
                                    }
                                  />
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 text-xs text-foreground-muted">
                              {uiText(
                                audioStatusMessages[
                                  audioByItem.get(item.item_id!)!.status
                                ]
                              )}
                            </p>
                          ))}
                      </CustomReadingEntry>
                    ) : (
                      item.entry && (
                        <ReadingEntry
                          full={view === "full"}
                          simple={view === "simple"}
                          speakingMeaning={
                            activeId === (item.item_id ?? item.entry_id)
                              ? playback.meaning?.meaningId
                              : undefined
                          }
                          entry={item.entry}
                          level={level}
                          variant={variant}
                        />
                      )
                    )}
                    {!!(
                      item.author_note ||
                      (mine && "private_note" in item && item.private_note)
                    ) && (
                      <tr>
                        <td
                          colSpan={
                            view === "full" ? 6 : view === "simple" ? 3 : 4
                          }
                        >
                          {item.author_note && (
                            <p className="whitespace-pre-wrap rounded-2xl bg-muted/70 px-4 py-3">
                              {uiText("webWordlistDetail:note_v0", {
                                v0: item.author_note
                              })}
                            </p>
                          )}
                          {mine &&
                            "private_note" in item &&
                            (item as MyWordlistItem).private_note && (
                              <p className="mt-3 whitespace-pre-wrap rounded-2xl border border-dashed border-border px-4 py-3 text-foreground-muted">
                                {uiText("webWordlistDetail:private_note_v0", {
                                  v0: (item as MyWordlistItem).private_note
                                })}
                              </p>
                            )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                ) : null
              )}
            </ReadingTable>
          </div>
          {!updatingSearch &&
            loadedItems.length > 0 &&
            loadedItems.every((item) => !item.entry && !item.custom_word) && (
              <ListEmpty
                description={uiText(
                  "webWordlistDetail:all_loaded_entries_are_unavailable"
                )}
              />
            )}
          {loadedItems.length === 0 ? (
            !updatingSearch && (
              <ListEmpty>
                {q
                  ? uiText("webWordlistDetail:no_matching_entries")
                  : uiText("webWordlistDetail:no_entries_yet")}
                {q && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-2"
                    onClick={() => {
                      setQuery("");
                      setQ("");
                    }}
                  >
                    {uiText("webWordlistDetail:clear_search")}
                  </Button>
                )}
              </ListEmpty>
            )
          ) : (
            <div
              ref={loadMoreRef}
              className="mt-6 py-4 text-center text-sm text-foreground-muted"
            >
              {items.isError ? (
                <p role="alert">
                  {items.error instanceof WordlistContentChangedError
                    ? uiText(CONTENT_CHANGED)
                    : uiText(
                        "webWordlistDetail:could_not_load_more_entries_loaded_content_can_still_be_read"
                      )}{" "}
                  <button
                    className={textButtonClass}
                    disabled={items.isFetching}
                    onClick={() =>
                      void (items.error instanceof WordlistContentChangedError
                        ? reloadWordlist()
                        : items.isFetchNextPageError
                          ? items.fetchNextPage({ cancelRefetch: false })
                          : items.refetch())
                    }
                  >
                    {items.error instanceof WordlistContentChangedError
                      ? uiText("webWordlistDetail:reload")
                      : uiText("webWordlistDetail:retry")}
                  </button>
                </p>
              ) : (
                <p role="status">
                  {items.isFetchingNextPage
                    ? uiText("webWordlistDetail:loading_more_entries")
                    : items.hasNextPage
                      ? allUnavailable
                        ? uiText(
                            "webWordlistDetail:expand_the_list_above_to_load_unavailable_entries_as_needed"
                          )
                        : uiText(
                            "webWordlistDetail:scroll_down_to_load_more_entries_automatically"
                          )
                      : uiText("webWordlistDetail:all_v0_entries_loaded", {
                          v0: loadedItems.length
                        })}
                </p>
              )}
            </div>
          )}
        </>
      )}
      {playback.session && (
        <div
          aria-hidden
          className="h-[calc(7rem+env(safe-area-inset-bottom))]"
        />
      )}
    </PageShell>
  );
}
