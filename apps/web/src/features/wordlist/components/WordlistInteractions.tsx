"use client";
import { localText, type WebNotice } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webWordlistInteractions as webWordlist } from "@/i18n/messages/wordlist/interactions";

import { LibraryDialog } from "./LibraryDialog";
import { LibraryFolderPicker } from "./LibraryFolderPicker";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Heart, Bookmark, Coins } from "@/icons";
import type {
  Wordlist,
  WordlistInteractionState,
  WordlistInteractionStats,
  WordlistTipState
} from "@tsz/types";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { wordListKeys } from "../hooks/useWordLists";
import { useWordlistInteractions } from "../hooks/useWordlistInteractions";
import { buttonClass } from "../reading";
import {
  TipPanel,
  interactionKind,
  type InteractionList
} from "./WordlistTips";

const interactionClass =
  "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-md px-0.5 text-xs sm:gap-1.5 sm:text-sm tabular-nums text-foreground-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:text-primary after:pointer-events-none after:absolute after:left-1/2 after:top-full after:z-30 after:mt-1 after:-translate-x-1/2 after:whitespace-nowrap after:rounded-md after:bg-foreground after:px-2 after:py-1 after:text-xs after:font-normal after:text-background after:opacity-0 after:content-[attr(data-tooltip)] hover:after:opacity-100 focus:after:opacity-100";

export function WordlistInteractions(props: {
  list: InteractionList;
  stats?: WordlistInteractionStats;
  state?: WordlistInteractionState;
  tipState?: WordlistTipState;
  tipFailed?: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const userId = useUserStore((s) => s.user?.id);
  return (
    <InteractionControls
      key={`${userId ?? "guest"}:${props.list.id}`}
      {...props}
      userId={userId}
    />
  );
}
function InteractionControls({
  list,
  stats,
  state,
  tipState,
  tipFailed = false,
  failed,
  onRetry,
  userId
}: {
  list: InteractionList;
  stats?: WordlistInteractionStats;
  state?: WordlistInteractionState;
  tipState?: WordlistTipState;
  tipFailed?: boolean;
  failed: boolean;
  onRetry: () => void;
  userId?: string;
}) {
  const uiText = useWebText(webWordlist);
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<WebNotice>("");
  const [tipOpen, setTipOpen] = useState(false);
  const [favoriteOpen, setFavoriteOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const owner = interactionKind(list, userId);
  const own = owner === "own";
  async function change(
    kind: "like" | "favorite",
    active: boolean,
    folderId?: string | null
  ) {
    if (
      request.current ||
      !userId ||
      useUserStore.getState().user?.id !== userId
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      await api.wordList.setInteraction(
        list.id,
        { kind, active, ...(folderId ? { folder_id: folderId } : {}) },
        { signal: controller.signal }
      );
      if (
        controller.signal.aborted ||
        useUserStore.getState().user?.id !== userId
      )
        return;
      setFavoriteOpen(false);
      await client.invalidateQueries({ queryKey: wordListKeys.all });
    } catch {
      if (
        !controller.signal.aborted &&
        useUserStore.getState().user?.id === userId
      ) {
        setError(
          localText(
            webWordlist,
            "webWordlistInteractions:the_result_is_unconfirmed_refresh_the_status_and_try_again"
          )
        );
        onRetry();
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  const controls = [
    {
      kind: "like" as const,
      label: localText(webWordlist, "webWordlistInteractions:like"),
      activeLabel: localText(webWordlist, "webWordlistInteractions:unlike"),
      active: state?.liked,
      count: stats?.like_count,
      Icon: Heart
    },
    {
      kind: "favorite" as const,
      label: localText(webWordlist, "webWordlistInteractions:favourites"),
      activeLabel: localText(
        webWordlist,
        "webWordlistInteractions:remove_favourite"
      ),
      active: state?.favorited,
      count: stats?.favorite_count,
      Icon: Bookmark
    }
  ];
  return (
    <div className="mt-3 border-t border-border/60 pt-1">
      <div
        role="group"
        className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1 sm:justify-start sm:gap-x-6 group-[.wordlist-card]:justify-between"
        aria-label={uiText("webWordlistInteractions:word_list_interactions")}
        aria-busy={busy}
      >
        {controls.map(({ kind, label, activeLabel, active, count, Icon }) =>
          userId ? (
            <button
              key={kind}
              type="button"
              className={interactionClass}
              data-tooltip={
                own
                  ? uiText(
                      kind === "like"
                        ? "webWordlistInteractions:own_like"
                        : "webWordlistInteractions:own_favourite"
                    )
                  : active
                    ? uiText(activeLabel)
                    : uiText(label)
              }
              disabled={busy || own || !stats || !state || failed}
              aria-pressed={active ?? false}
              aria-label={
                own
                  ? uiText(
                      kind === "like"
                        ? "webWordlistInteractions:own_like"
                        : "webWordlistInteractions:own_favourite"
                    )
                  : active
                    ? uiText(activeLabel)
                    : uiText(label)
              }
              onClick={() =>
                kind === "favorite"
                  ? setFavoriteOpen(true)
                  : void change(kind, !active)
              }
            >
              <Icon
                className={`size-[18px] ${active ? "fill-primary" : ""}`}
                aria-hidden
              />
              <span>{uiText(label)}</span>
              <span>{count ?? "—"}</span>
            </button>
          ) : (
            <Link
              key={kind}
              className={interactionClass}
              data-tooltip={uiText(
                kind === "like"
                  ? "webWordlistInteractions:sign_in_like"
                  : "webWordlistInteractions:sign_in_favourite"
              )}
              href={`/login?redirect=${encodeURIComponent(`/wordlists/${list.id}`)}`}
              aria-label={uiText(
                kind === "like"
                  ? "webWordlistInteractions:sign_in_like"
                  : "webWordlistInteractions:sign_in_favourite"
              )}
            >
              <Icon className="size-5" aria-hidden />
              <span>{uiText(label)}</span>
              <span>{count ?? "—"}</span>
            </Link>
          )
        )}
        {userId || owner === "platform" ? (
          <button
            type="button"
            className={interactionClass}
            data-tooltip={
              owner === "platform"
                ? uiText(
                    "webWordlistInteractions:platform_word_lists_cannot_receive_tips"
                  )
                : own
                  ? uiText(
                      "webWordlistInteractions:you_cannot_tip_your_own_word_list_2"
                    )
                  : tipState && BigInt(tipState.tip_amount) > 0n
                    ? uiText("webWordlistInteractions:tipped")
                    : uiText("webWordlistInteractions:tip_2")
            }
            disabled={owner === "platform" || own || !stats || busy}
            aria-haspopup="dialog"
            aria-expanded={tipOpen}
            aria-pressed={!!tipState && BigInt(tipState.tip_amount) > 0n}
            aria-label={
              own
                ? uiText(
                    "webWordlistInteractions:you_cannot_tip_your_own_word_list_2"
                  )
                : `${tipState && BigInt(tipState.tip_amount) > 0n ? uiText("webWordlistInteractions:tipped") : uiText("webWordlistInteractions:tip_2")} ${stats?.tip_amount ?? "—"}`
            }
            onClick={() => setTipOpen(true)}
          >
            <Coins className="size-[18px]" aria-hidden />
            <span>{uiText("webWordlistInteractions:tip_2")}</span>
            <span>{stats?.tip_amount ?? "—"}</span>
          </button>
        ) : (
          <Link
            className={interactionClass}
            data-tooltip={uiText("webWordlistInteractions:sign_in_to_tip")}
            href={`/login?redirect=${encodeURIComponent(`/wordlists/${list.id}`)}`}
            aria-label={uiText("webWordlistInteractions:sign_in_to_tip")}
          >
            <Coins className="size-[18px]" aria-hidden />
            <span>{uiText("webWordlistInteractions:tip_2")}</span>
            <span>{stats?.tip_amount ?? "—"}</span>
          </Link>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {uiText("webWordlistInteractions:could_not_load_interaction_status")}
          <button type="button" className={buttonClass} onClick={onRetry}>
            {uiText("webWordlistInteractions:retry")}
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {uiText(error)}
        </p>
      )}
      {favoriteOpen && (
        <LibraryDialog
          title={
            state?.favorited
              ? uiText("webWordlistInteractions:move_favourite_to_recycle_bin")
              : uiText("webWordlistInteractions:save_favourite_to_folder")
          }
          busy={busy}
          onClose={() => setFavoriteOpen(false)}
        >
          {error && (
            <p role="alert" className="mb-3 text-sm text-danger">
              {uiText(error)}
            </p>
          )}
          {state?.favorited ? (
            <>
              <p className="mb-4">
                {uiText(
                  "webWordlistInteractions:this_favourite_will_move_to_the_favourites_recycle_bin_and_can_be_restor"
                )}
              </p>
              <button
                disabled={busy}
                className={buttonClass}
                onClick={() => void change("favorite", false)}
              >
                {uiText("webWordlistInteractions:confirm_move_to_recycle_bin")}
              </button>
              <Link
                className={buttonClass}
                href={`/account/wordlists?space=favorites&wordlist=${list.id}`}
              >
                {uiText("webWordlistInteractions:locate_favourited_list")}
              </Link>
            </>
          ) : (
            <LibraryFolderPicker
              space="favorites"
              busy={busy}
              onPick={(folder) => void change("favorite", true, folder)}
            />
          )}
        </LibraryDialog>
      )}
      {tipOpen && (
        <TipPanel
          list={list}
          tipped={tipState?.tip_amount}
          failed={tipFailed}
          onRetry={onRetry}
          onClose={() => setTipOpen(false)}
        />
      )}
    </div>
  );
}
export function DetailInteractions({ list }: { list: Wordlist }) {
  const { stats, states, tips, userId } = useWordlistInteractions([list.id]);
  return (
    <WordlistInteractions
      list={list}
      stats={stats.data?.items[0]}
      state={states.data?.items[0]}
      tipState={tips.data?.items[0]}
      tipFailed={tips.isError}
      failed={stats.isError || (!!userId && states.isError)}
      onRetry={() => {
        void stats.refetch();
        if (userId) {
          void states.refetch();
          void tips.refetch();
        }
      }}
    />
  );
}
