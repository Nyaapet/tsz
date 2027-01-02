"use client";
import { ListEmpty } from "@/features/shell/ListEmpty";
import { ListSkeleton } from "@/features/shell/Loading";

import { webCommon, localText, webErrorText } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import {
  limitLibrarySearch,
  limitWordlistSearch
} from "@/features/wordlist/search";
import { SearchField } from "@/features/shell/SearchField";
import { webTask } from "@/i18n/messages/task";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  LibraryCrumb,
  LibraryItem,
  LibrarySpace,
  Wordlist
} from "@tsz/types";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { ChevronRight, Folder } from "@/icons";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import {
  DialogScrollBody,
  LibraryDialog
} from "@/features/wordlist/components/LibraryDialog";
import { PageNotice, Pager, Segmented } from "@/features/shell/Page";
import styles from "./plan-source-picker.module.css";
export interface SelectedSource {
  wordlist: Wordlist;
  personalName?: string;
}
export function PlanSourcePicker({
  userId,
  selected,
  teaching,
  onConfirm,
  onClose
}: {
  userId: string;
  selected: SelectedSource[];
  teaching?: {
    existing: string[];
    limit: number;
    hint: string;
    disabledReason: (w: Wordlist) => string | undefined;
  };
  onConfirm: (items: SelectedSource[]) => void;
  onClose: () => void;
}) {
  const uiText = useWebText(webTask);
  const [practiceSpace, setPracticeSpace] = useState<LibrarySpace | "public">(
    "owned"
  );
  const space = teaching ? "owned" : practiceSpace;
  const [parent, setParent] = useState<string | undefined>();
  const [folderPath, setFolderPath] = useState<LibraryCrumb[]>([]);
  const directoryNav = useRef<HTMLElement>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(selected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const limit = teaching?.limit ?? 5;
  const limitHint = teaching?.hint ?? uiText("webTask:picker_limit");
  const selectedIds = new Set(draft.map((s) => s.wordlist.id));
  const library = useQuery({
    queryKey: ["plan-sources", userId, space, parent, search, page],
    enabled: space !== "public",
    queryFn: ({ signal }) =>
      api.wordList.library.list(
        space as LibrarySpace,
        {
          include_descendants: true,
          parent_id: parent,
          q: search,
          page,
          page_size: 20
        },
        { signal }
      )
  });
  const publicLists = useQuery({
    queryKey: ["plan-sources", userId, "public", search, page],
    enabled: space === "public",
    queryFn: ({ signal }) =>
      api.wordList.list({ q: search, page, page_size: 20 }, { signal })
  });
  const data = space === "public" ? publicLists : library;
  const ownedRoot = uiText("webTask:created_by_me");
  const root =
    space === "favorites" ? uiText("webTask:my_favourites") : ownedRoot;
  const visibleFolderPath = library.data?.ancestors ?? folderPath;
  useLayoutEffect(() => {
    const nav = directoryNav.current;
    if (nav) nav.scrollLeft = nav.scrollWidth;
  }, [visibleFolderPath]);
  const crumbs = [{ id: undefined, name: root }, ...visibleFolderPath];
  const selectedCount = uiText("webTask:selected_word_lists_v0", {
    v0: draft.length
  });
  function openFolder(path: LibraryCrumb[]) {
    setError("");
    setFolderPath(path);
    setParent(path.at(-1)?.id);
    setSearch("");
    setPage(1);
    directoryNav.current?.focus();
  }
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    return () => c.abort();
  }, []);
  const current = () =>
    !controller.current?.signal.aborted &&
    useUserStore.getState().user?.id === userId;
  function toggle(w: Wordlist, personalName?: string) {
    setError("");
    if (selectedIds.has(w.id)) {
      if (draft.length === 1) setReview(false);
      setDraft(draft.filter((s) => s.wordlist.id !== w.id));
    } else if (draft.length >= limit) {
      setError(limitHint);
    } else setDraft([...draft, { wordlist: w, personalName }]);
  }
  async function toggleFolder(
    item: LibraryItem,
    ids: string[],
    checked: boolean
  ) {
    if (busy || !library.data || space === "public") return;
    setError("");
    const target = new Set(ids);
    if (checked) {
      setDraft(draft.filter((s) => !target.has(s.wordlist.id)));
      return;
    }
    const total = new Set([...selectedIds, ...ids]).size;
    if (total > limit) {
      setError(uiText("webTask:folder_over_limit", { n: total, limit }));
      return;
    }
    setBusy(true);
    try {
      const input = {
        expected_version: library.data.version,
        node_ids: [item.id]
      };
      const options = { signal: controller.current?.signal };
      const expanded = teaching
        ? await api.teacherClasses.wordlistSelection(input, options)
        : await api.wordList.library.selection(space, input, options);
      if (!current()) return;
      const additions = expanded.wordlists.filter(
        (w) => target.has(w.id) && !selectedIds.has(w.id)
      );
      const reason = additions
        .map((w) => teaching?.disabledReason(w))
        .find(Boolean);
      if (reason) {
        setError(reason);
        return;
      }
      if (
        expanded.unshareable_wordlist_ids?.some((id) => target.has(id)) ||
        additions.length + draft.length !== total ||
        additions.some((w) => !w.item_count)
      ) {
        setError(uiText("webTask:unavailable_folder"));
        return;
      }
      setDraft([...draft, ...additions.map((wordlist) => ({ wordlist }))]);
    } catch (e) {
      if (current()) {
        setError(
          uiText(
            webErrorText(
              e,
              localText(webTask, "webTask:could_not_select_try_again")
            )
          )
        );
        void library.refetch();
      }
    } finally {
      if (current()) setBusy(false);
    }
  }
  const searchLabel = uiText(
    space === "public"
      ? "webTask:search_lists"
      : "webTask:search_word_lists_or_folders"
  );
  const content = (
    <div className={styles.content}>
      {!review && (
        <div className="shrink-0 space-y-2 pb-2">
          {!teaching && (
            <fieldset disabled={busy} className="min-w-0">
              <Segmented
                label={uiText("webTask:word_list_sources")}
                value={space}
                options={[
                  { value: "owned", label: ownedRoot },
                  {
                    value: "favorites",
                    label: uiText("webTask:my_favourites")
                  },
                  {
                    value: "public",
                    label: uiText("webTask:public_word_lists")
                  }
                ]}
                onChange={(s) => {
                  setPracticeSpace(s);
                  openFolder([]);
                }}
              />
            </fieldset>
          )}
          <SearchField
            className="[&_input]:text-base"
            aria-label={searchLabel}
            value={search}
            disabled={busy}
            placeholder={uiText("webTask:search_with_limit", {
              v0: searchLabel
            })}
            onValueChange={(value) => {
              setSearch(
                space === "public"
                  ? limitWordlistSearch(value)
                  : limitLibrarySearch(value)
              );
              setPage(1);
            }}
          />
          {space !== "public" && (
            <nav
              ref={directoryNav}
              tabIndex={-1}
              aria-label={uiText("webTask:word_list_directory")}
              className="-mx-2 flex items-center gap-x-1 overflow-x-auto overscroll-x-contain rounded-lg px-2 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              {crumbs.map((crumb, index) => (
                <span
                  key={crumb.id ?? "root"}
                  className="flex max-w-full shrink-0 items-center gap-1"
                >
                  {index > 0 && (
                    <ChevronRight
                      className="size-3.5 shrink-0 text-foreground-muted"
                      aria-hidden
                    />
                  )}
                  {crumb.id === parent ? (
                    <span
                      aria-current="location"
                      title={crumb.name}
                      className="min-w-0 truncate py-2 font-medium"
                    >
                      {crumb.name}
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-9 min-w-0 justify-start rounded-lg px-2 text-foreground-muted focus-visible:-outline-offset-2"
                      title={crumb.name}
                      disabled={busy}
                      onClick={() =>
                        openFolder(visibleFolderPath.slice(0, index))
                      }
                    >
                      <span className="truncate">{crumb.name}</span>
                    </Button>
                  )}
                </span>
              ))}
            </nav>
          )}
        </div>
      )}
      <DialogScrollBody
        key={review ? "review" : (parent ?? space)}
        className="min-h-12 flex-1 overscroll-contain [@container_source-picker_(max-height:16rem)]:min-h-0 [@container_source-picker_(max-height:16rem)]:flex-none [@container_source-picker_(max-height:16rem)]:overflow-visible"
        label={uiText("webTask:choose_word_lists")}
      >
        {review ? (
          <section
            aria-label={uiText("webTask:word_lists_to_confirm")}
            className="space-y-2"
          >
            <h3 className="text-sm font-medium">
              {uiText("webTask:word_lists_to_confirm")}
            </h3>
            <ul className="space-y-2">
              {draft.map((s) => (
                <li
                  key={s.wordlist.id}
                  className="flex items-start gap-3 rounded-2xl bg-muted/70 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words text-sm">
                      {s.wordlist.name}
                    </p>
                    <p className="text-xs text-foreground-muted">
                      {uiText("webTask:v0_v1_entries", {
                        v0: s.wordlist.owner_name,
                        v1: s.wordlist.item_count
                      })}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    aria-label={uiText("webTask:deselect_v0", {
                      v0: s.wordlist.name
                    })}
                    onClick={() => toggle(s.wordlist)}
                  >
                    {uiText("webTask:remove")}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            {data.isError ? (
              <PageNotice tone="error">
                {data.error instanceof Error
                  ? uiText(
                      webErrorText(
                        data.error,
                        localText(webCommon, "webCommon:response_unavailable")
                      )
                    )
                  : uiText("webTask:could_not_load")}
                <Button variant="link" onClick={() => void data.refetch()}>
                  {uiText("webTask:retry")}
                </Button>
              </PageNotice>
            ) : data.isPending ? (
              <ListSkeleton>
                {uiText("webTask:loading_word_lists")}
              </ListSkeleton>
            ) : !data.data.items.length ? (
              <ListEmpty
                variant="compact"
                description={
                  page > 1
                    ? uiText(localText(webCommon, "webCommon:empty_page"))
                    : uiText(
                        search.trim()
                          ? "webTask:no_matching_sources"
                          : "webTask:no_sources_here"
                      )
                }
              />
            ) : (
              <ul className="divide-y divide-border/60 rounded-2xl border border-border/60">
                {space === "public"
                  ? publicLists.data?.items.map((w) => (
                      <li key={w.id} className="p-1">
                        <SourceChoice
                          item={{ wordlist: w }}
                          checked={selectedIds.has(w.id)}
                          disabled={busy}
                          reason={teaching?.disabledReason(w)}
                          toggle={() => toggle(w)}
                        />
                      </li>
                    ))
                  : library.data?.items.map((n) => {
                      const location = search.trim()
                        ? [root, ...n.path.map((c) => c.name)].join(" / ")
                        : undefined;
                      const all = n.descendant_wordlist_ids ?? [];
                      const ids = all.filter(
                        (id) => !teaching?.existing.includes(id)
                      );
                      const count = ids.filter((id) =>
                        selectedIds.has(id)
                      ).length;
                      const checked = count > 0 && count === ids.length;
                      return (
                        <li key={n.id} className="p-1">
                          {n.wordlist_id === null ? (
                            <div className="flex items-center rounded-xl pl-3 hover:bg-muted has-checked:bg-primary-muted">
                              <input
                                type="checkbox"
                                className="size-5 shrink-0 accent-primary"
                                aria-label={uiText("webTask:select_folder_v0", {
                                  v0: n.name
                                })}
                                ref={(node) => {
                                  if (node)
                                    node.indeterminate = count > 0 && !checked;
                                }}
                                checked={checked}
                                disabled={busy || !ids.length}
                                onChange={() =>
                                  void toggleFolder(n, ids, checked)
                                }
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                className="min-h-11 min-w-0 flex-1 justify-start gap-2 rounded-xl px-3 py-2 text-left whitespace-normal"
                                disabled={busy}
                                onClick={() =>
                                  openFolder([
                                    ...n.path,
                                    { id: n.id, name: n.name }
                                  ])
                                }
                              >
                                <Folder
                                  className="size-5 shrink-0 text-primary"
                                  aria-hidden
                                />
                                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                  {n.name}
                                  {!ids.length && (
                                    <span className="ml-2 text-xs font-normal text-foreground-muted">
                                      {uiText(
                                        all.length
                                          ? "webTask:already_included"
                                          : "webTask:empty_folder"
                                      )}
                                    </span>
                                  )}
                                  {location && (
                                    <span className="block text-xs font-normal text-foreground-muted">
                                      {location}
                                    </span>
                                  )}
                                </span>
                                <ChevronRight
                                  className="size-4 shrink-0 text-foreground-muted"
                                  aria-hidden
                                />
                              </Button>
                            </div>
                          ) : n.wordlist ? (
                            <SourceChoice
                              item={{
                                wordlist: n.wordlist,
                                personalName: n.name
                              }}
                              checked={selectedIds.has(n.wordlist.id)}
                              disabled={busy}
                              reason={teaching?.disabledReason(n.wordlist)}
                              hideAuthor={!!teaching}
                              location={location}
                              toggle={() => toggle(n.wordlist!, n.name)}
                            />
                          ) : (
                            <p className="px-3 py-2 text-sm text-foreground-muted">
                              {uiText("webTask:v0_source_unavailable", {
                                v0: n.name
                              })}
                            </p>
                          )}
                        </li>
                      );
                    })}
              </ul>
            )}
            {data.data && (
              <Pager
                page={page}
                total={data.data.pagination.total_pages}
                disabled={busy}
                onChange={setPage}
              />
            )}
          </>
        )}
      </DialogScrollBody>
    </div>
  );
  return (
    <LibraryDialog
      fitKeyboard
      className={cn(
        "h-[32rem] sm:h-[40rem] [@media(max-height:360px)]:p-3",
        styles.dialog
      )}
      title={uiText("webTask:choose_word_lists")}
      busy={busy}
      onClose={onClose}
    >
      {content}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
        <div className="text-sm">
          <button
            type="button"
            className="font-medium enabled:text-primary enabled:hover:underline"
            aria-pressed={review}
            disabled={busy || !draft.length}
            onClick={() => setReview(!review)}
          >
            {review ? uiText("webTask:back_to_lists") : selectedCount}
          </button>
          <p className="text-xs text-foreground-muted" role="status">
            {review ? selectedCount : limitHint}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            {uiText("webTask:cancel")}
          </Button>
          <Button
            type="button"
            disabled={busy || !draft.length || draft.length > limit}
            onClick={() => onConfirm(draft)}
          >
            {busy
              ? uiText("webTask:expanding")
              : uiText("webTask:confirm_selection")}
          </Button>
        </div>
      </div>
    </LibraryDialog>
  );
}
export function SourceChoice({
  item,
  checked,
  disabled,
  reason,
  hideAuthor = false,
  location,
  toggle
}: {
  item: SelectedSource;
  checked: boolean;
  disabled: boolean;
  reason?: string;
  hideAuthor?: boolean;
  location?: string;
  toggle: () => void;
}) {
  const uiText = useWebText(webTask);
  const w = item.wordlist;
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl px-3 py-2 text-sm hover:bg-muted has-checked:bg-primary-muted has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-primary">
      <input
        className="mt-0.5 size-5 shrink-0 accent-primary"
        type="checkbox"
        checked={checked}
        disabled={disabled || !!reason}
        onChange={toggle}
      />
      <span className="min-w-0">
        <span className="line-clamp-2 break-words font-medium">{w.name}</span>
        {item.personalName && item.personalName !== w.name && (
          <span className="block text-sm text-foreground-muted">
            {uiText("webTask:note_v0_2", { v0: item.personalName })}
          </span>
        )}
        <span className="mt-1 block text-xs text-foreground-muted">
          {!hideAuthor && `${w.owner_name} · `}
          {w.state === "published"
            ? uiText("webTask:public")
            : uiText("webTask:private")}{" "}
          {uiText("webTask:v0_entries_3", { v0: w.item_count })}
        </span>
        {location && (
          <span className="block text-xs text-foreground-muted [overflow-wrap:anywhere]">
            {location}
          </span>
        )}
        {reason && (
          <span className="block text-xs text-foreground-muted">{reason}</span>
        )}{" "}
      </span>
    </label>
  );
}
