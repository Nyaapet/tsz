"use client";
import { ListSkeleton } from "@/features/shell/Loading";
import { localText, webCommon } from "@/i18n/catalog";
import { useWebText } from "@/i18n/client";
import { webWordlistLibrary as webWordlist } from "@/i18n/messages/wordlist/library";

import { LIBRARY_DRAG_TYPE, libraryDragIds } from "../library-drag";
import { useEffect, useState, type DragEvent, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileText,
  FolderPlus,
  ListCollapse,
  MoreHorizontal,
  RefreshCw
} from "@/icons";
import type { LibraryItem, LibrarySpace } from "@tsz/types";
import { useWordlistReturn } from "../hooks/useWordlistReturn";
import { SearchField } from "@/features/shell/SearchField";
import { api } from "@/lib/request";
import { wordListKeys } from "../hooks/useWordLists";
import { limitLibrarySearch } from "../search";
import {
  Button,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator
} from "@nyaapet/ui/components";

export type LibraryTreeAction =
  "rename" | "move" | "trash" | "restore" | "purge";
type Props = {
  userId: string;
  space: LibrarySpace;
  trash: boolean;
  editing?: boolean;
  recentId?: string;
  selectedFolder?: string;
  selectedWordlist?: string;
  ancestorIds: string[];
  disabled: boolean;
  onFolder: (id?: string) => void;
  onWordlist: (item: LibraryItem) => void;
  onMove: (ids: string[], target: string | null) => void;
  onCreateFolder: (parent?: string) => void;
  onCreateWordlist: (parent?: string) => void;
  onAddToClasses?: (item: LibraryItem, version: string) => void;
  onAction: (action: LibraryTreeAction, item: LibraryItem) => void;
  onRefresh: () => void;
};
type TreeProps = Props & {
  pages: Record<string, number>;
  changePage: (key: string, page: number) => void;
  search: string;
  enterResult: (id: string) => void;
  expanded: Set<string>;
  toggle: (id: string, open?: boolean) => void;
  dropTarget: string | null | undefined;
  onDropTarget: (id: string | null | undefined) => void;
};
const iconButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground-muted/80 transition-colors hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 lg:pointer-fine:size-6 lg:rounded-md";
export function LibraryTree(props: Props) {
  const uiText = useWebText(webWordlist);
  const { saved, save } = useWordlistReturn<{
    search: string;
    searchFolder?: string;
    expanded: string[];
    pages: Record<string, number>;
  }>(`tree:${props.space}:${props.trash}`);
  const [input, setInput] = useState(saved?.value.search ?? "");
  const [search, setSearch] = useState(saved?.value.search ?? "");
  const [pages, setPages] = useState<Record<string, number>>(
    saved?.value.pages ?? {}
  );
  // Search results may be outside every currently loaded tree page.
  // Read the selected folder directly, keeping the result page for Back.
  const [searchFolder, enterResult] = useState(saved?.value.searchFolder);
  const [composing, setComposing] = useState(false);
  useEffect(() => {
    if (composing) return;
    if (input.trim() === search) return;
    const timer = setTimeout(() => {
      setPages((prev) => ({ ...prev, search: 1 }));
      enterResult(undefined);
      setSearch(input.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [input, composing, search]);
  function clearSearch() {
    enterResult(undefined);
    setInput("");
    setSearch("");
  }
  const searchLabel = uiText(
    props.trash
      ? "webWordlistLibrary:search_trash"
      : props.space === "owned"
        ? "webWordlistLibrary:search_lists"
        : "webWordlistLibrary:search_favorites"
  );
  const [expansion, setExpansion] = useState(
    () =>
      new Map<string, boolean>(saved?.value.expanded.map((id) => [id, true]))
  );
  const [dropTarget, setDropTarget] = useState<string | null>();
  const rootDragOver = dropTarget === null;
  useEffect(() => {
    const clear = () => setDropTarget(undefined);
    document.addEventListener("dragend", clear);
    return () => document.removeEventListener("dragend", clear);
  }, []);
  function dragOverRoot(event: DragEvent<HTMLElement>) {
    if (
      props.trash ||
      props.disabled ||
      !Array.from(event.dataTransfer.types).includes(LIBRARY_DRAG_TYPE)
    )
      return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropTarget(null);
  }
  function leaveRoot(event: DragEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
      setDropTarget(undefined);
  }
  function dropAtRoot(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDropTarget(undefined);
    if (props.trash || props.disabled) return;
    const ids = libraryDragIds(event.dataTransfer, props.space);
    if (ids.length) props.onMove(ids, null);
  }
  const expanded = new Set([
    ...props.ancestorIds.filter((id) => expansion.get(id) !== false),
    ...[...expansion].filter(([, open]) => open).map(([id]) => id)
  ]);
  const toggle = (id: string, open?: boolean) =>
    setExpansion((previous) =>
      new Map(previous).set(id, open ?? !expanded.has(id))
    );
  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (
      !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) ||
      !(event.target instanceof HTMLElement) ||
      !event.target.matches("[data-explorer-item]")
    )
      return;
    const rows = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
        "[data-explorer-item]"
      )
    ];
    const index = rows.indexOf(event.target as HTMLButtonElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? rows.length - 1
          : Math.max(
              0,
              Math.min(
                rows.length - 1,
                index + (event.key === "ArrowDown" ? 1 : -1)
              )
            );
    event.preventDefault();
    rows[next]?.focus();
  }
  return (
    <nav
      aria-label={uiText("webWordlistLibrary:directory")}
      className={`flex min-h-full min-w-0 flex-col ${rootDragOver ? "bg-primary-muted outline outline-1 -outline-offset-1 outline-primary" : ""}`}
      onKeyDown={navigate}
      onDragOver={dragOverRoot}
      onDragLeave={leaveRoot}
      onDrop={dropAtRoot}
      onDropCapture={() => setDropTarget(undefined)}
    >
      <div className="px-3 pb-3">
        <SearchField
          compact
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={input}
          onValueChange={(value) =>
            value ? setInput(limitLibrarySearch(value)) : clearSearch()
          }
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(e) => {
            setInput(limitLibrarySearch(e.currentTarget.value));
            setComposing(false);
          }}
        />
      </div>
      <div className="group/section flex min-h-9 shrink-0 items-center gap-0.5 border-y border-border/60 bg-muted/45 pl-2 pr-1.5 lg:pointer-fine:min-h-7">
        <button
          data-explorer-item
          disabled={props.disabled}
          onClick={() => {
            clearSearch();
            props.onFolder();
          }}
          className="flex min-w-0 flex-1 items-center gap-1 py-1 text-left text-[11px] font-semibold tracking-[0.04em] text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <ChevronDown className="size-3.5 shrink-0 opacity-80" aria-hidden />
          <span className="truncate">
            {props.trash
              ? uiText("webWordlistLibrary:recycle_bin")
              : props.space === "owned"
                ? uiText("webWordlistLibrary:create")
                : uiText("webWordlistLibrary:favourites")}
          </span>
        </button>
        {!props.trash && (
          <button
            className={iconButton}
            aria-label={uiText("webWordlistLibrary:create_folder_here")}
            title={uiText("webWordlistLibrary:new_folder")}
            disabled={props.disabled}
            onClick={() => props.onCreateFolder(props.selectedFolder)}
          >
            <FolderPlus className="size-3.5" aria-hidden />
          </button>
        )}
        <button
          className={iconButton}
          aria-label={uiText("webWordlistLibrary:refresh_directory")}
          title={uiText("webWordlistLibrary:refresh_directory")}
          disabled={props.disabled}
          onClick={props.onRefresh}
        >
          <RefreshCw className="size-3.5" aria-hidden />
        </button>
        <button
          className={iconButton}
          aria-label={uiText("webWordlistLibrary:collapse_all")}
          title={uiText("webWordlistLibrary:collapse_all")}
          onClick={() =>
            setExpansion(new Map([...expanded].map((id) => [id, false])))
          }
        >
          <ListCollapse className="size-3.5" aria-hidden />
        </button>
      </div>
      {searchFolder && (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 self-start"
          disabled={props.disabled}
          onClick={() => {
            enterResult(undefined);
            props.onFolder();
          }}
        >
          {uiText("webWordlistLibrary:back_to_results")}
        </Button>
      )}
      <div
        className="shrink-0 overflow-x-auto py-1"
        aria-busy={input.trim() !== search}
      >
        <TreeLevel
          {...props}
          pages={pages}
          changePage={(key, page) =>
            setPages((prev) => ({ ...prev, [key]: page }))
          }
          onWordlist={(item) => {
            save(
              { search, searchFolder, expanded: [...expanded], pages },
              item.id
            );
            props.onWordlist(item);
          }}
          expanded={expanded}
          toggle={toggle}
          dropTarget={dropTarget}
          onDropTarget={setDropTarget}
          key={search}
          parent={searchFolder}
          search={searchFolder ? "" : search}
          enterResult={enterResult}
          disabled={props.disabled || composing || input.trim() !== search}
          depth={0}
        />
      </div>
      <div
        role="region"
        aria-label={uiText("webWordlistLibrary:root_folder_drop_area")}
        className={`min-h-6 flex-1 lg:min-h-32 px-3 py-4 text-center text-xs ${rootDragOver ? "text-primary" : ""}`}
      >
        {rootDragOver &&
          uiText("webWordlistLibrary:release_to_move_to_root_folder")}
      </div>
    </nav>
  );
}
function TreeLevel(props: TreeProps & { parent?: string; depth: number }) {
  const uiText = useWebText(webWordlist);
  const pageKey = props.search ? "search" : (props.parent ?? "root");
  const page = props.pages[pageKey] ?? 1;
  const setPage = (value: number) => props.changePage(pageKey, value);
  const result = useQuery({
    queryKey: [
      ...wordListKeys.mine(props.userId),
      "library-tree",
      props.space,
      props.trash,
      props.parent,
      page,
      ...(props.search ? [props.search] : [])
    ],
    queryFn: ({ signal }) =>
      api.wordList.library.list(
        props.space,
        {
          parent_id: props.parent,
          trash: props.trash,
          page,
          ...(props.search ? { q: props.search } : {})
        },
        { signal }
      )
  });
  if (result.isError)
    return (
      <Button size="sm" variant="ghost" onClick={() => void result.refetch()}>
        {uiText("webWordlistLibrary:retry_directory")}
      </Button>
    );
  if (!result.data)
    return (
      <ListSkeleton rows={1}>
        {uiText("webWordlistLibrary:loading_2")}
      </ListSkeleton>
    );
  const { version } = result.data;
  const lastPage = Math.max(1, result.data.pagination.total_pages);
  return (
    <ul
      className={
        props.depth
          ? "ml-3.5 border-l border-border/50 pl-0.5 transition-colors hover:border-border"
          : ""
      }
    >
      {result.data.items.map((item) => (
        <TreeItem key={item.id} {...props} item={item} version={version} />
      ))}
      {!result.data.items.length && (
        <li className="px-4 py-3 text-xs text-foreground-subtle">
          {page > 1
            ? uiText(localText(webCommon, "webCommon:empty_page"))
            : uiText(
                props.search
                  ? "webWordlistLibrary:no_results"
                  : props.depth
                    ? "webWordlistLibrary:empty_folder"
                    : props.trash
                      ? "webWordlistLibrary:empty_trash"
                      : props.space === "favorites"
                        ? "webWordlistLibrary:empty_saved"
                        : "webWordlistLibrary:empty_created"
              )}
        </li>
      )}
      {(lastPage > 1 || page > 1) && (
        <li className="flex items-center justify-between px-2 py-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage(Math.min(page - 1, lastPage))}
          >
            {uiText("webWordlistLibrary:previous_page")}
          </Button>
          <span className="text-xs">
            {page}/{lastPage}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= lastPage}
            onClick={() => setPage(page + 1)}
          >
            {uiText("webWordlistLibrary:next_page")}
          </Button>
        </li>
      )}
    </ul>
  );
}
function TreeItem(
  props: TreeProps & { item: LibraryItem; depth: number; version: string }
) {
  const uiText = useWebText(webWordlist);
  const { item } = props;
  const folder = !item.wordlist_id;
  const open = props.expanded.has(item.id);
  const selected = folder
    ? !props.selectedWordlist && props.selectedFolder === item.id
    : props.selectedWordlist === item.wordlist_id;
  const protectedItem =
    props.editing &&
    (selected ||
      props.ancestorIds.includes(item.id) ||
      props.selectedFolder === item.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const action = (kind: LibraryTreeAction) => props.onAction(kind, item);
  return (
    <li
      data-drop-target={folder && props.dropTarget === item.id ? "" : undefined}
      className={
        folder && props.dropTarget === item.id
          ? "bg-primary-muted outline outline-1 -outline-offset-1 outline-primary"
          : undefined
      }
      onDragOver={(event) => {
        if (
          !folder ||
          props.trash ||
          props.disabled ||
          !Array.from(event.dataTransfer.types).includes(LIBRARY_DRAG_TYPE)
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        props.onDropTarget(item.id);
      }}
      onDragLeave={(event) => {
        if (
          folder &&
          !event.currentTarget.contains(event.relatedTarget as Node | null)
        )
          props.onDropTarget(undefined);
      }}
      onDrop={(event) => {
        if (!folder || props.trash || props.disabled) return;
        event.preventDefault();
        event.stopPropagation();
        const ids = libraryDragIds(event.dataTransfer, props.space);
        if (ids.length) props.onMove(ids, item.id);
      }}
    >
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <div
          className={`group relative flex min-h-12 items-center border-l-2 pr-1.5 transition-colors lg:pointer-fine:min-h-7 ${selected ? "border-primary bg-primary/10 font-medium text-foreground" : "border-transparent text-foreground/90 hover:bg-foreground/5"} ${menuOpen ? "bg-foreground/5" : ""}`}
          onContextMenu={(event) => {
            event.preventDefault();
            if (!props.disabled && !protectedItem) setMenuOpen(true);
          }}
          draggable={!props.trash && !props.disabled && !protectedItem}
          onDragStart={(event) =>
            event.dataTransfer.setData(
              LIBRARY_DRAG_TYPE,
              JSON.stringify({ space: props.space, ids: [item.id] })
            )
          }
        >
          {folder && !props.search ? (
            <button
              tabIndex={-1}
              aria-label={`${open ? uiText("webWordlistLibrary:collapse") : uiText("webWordlistLibrary:expand")} ${item.name}`}
              aria-expanded={open}
              className="flex size-11 shrink-0 items-center justify-center rounded-md text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary lg:pointer-fine:size-6"
              onClick={() => props.toggle(item.id)}
            >
              {open ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
            </button>
          ) : (
            <span className="w-10 shrink-0 lg:pointer-fine:w-6" />
          )}
          <button
            data-leaves-page={folder ? undefined : true}
            data-explorer-item
            aria-current={selected ? "page" : undefined}
            title={item.name}
            disabled={props.disabled}
            className="flex min-w-0 flex-1 items-center gap-2 self-stretch py-2 text-left text-[15px] lg:pointer-fine:py-1 lg:text-[13px] leading-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            onClick={() => {
              if (folder) {
                if (props.search) {
                  for (const crumb of item.path) props.toggle(crumb.id, true);
                  props.enterResult(item.id);
                }
                props.toggle(item.id, props.search ? true : undefined);
                props.onFolder(
                  !props.search && open && selected
                    ? (item.parent_id ?? undefined)
                    : item.id
                );
              } else props.onWordlist(item);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" && folder) {
                event.preventDefault();
                if (props.search) {
                  props.enterResult(item.id);
                  props.onFolder(item.id);
                  return;
                }
                props.toggle(item.id, true);
              }
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                if (folder && open) props.toggle(item.id, false);
                else
                  event.currentTarget
                    .closest("ul")
                    ?.closest("li")
                    ?.querySelector<HTMLButtonElement>("[data-explorer-item]")
                    ?.focus();
              }
            }}
          >
            {folder ? (
              open ? (
                <FolderOpen
                  className={`size-3.5 shrink-0 ${selected ? "text-primary" : "text-foreground-muted"}`}
                  aria-hidden
                />
              ) : (
                <Folder
                  className={`size-3.5 shrink-0 ${selected ? "text-primary" : "text-foreground-muted"}`}
                  aria-hidden
                />
              )
            ) : (
              <FileText
                className={`size-3.5 shrink-0 ${selected ? "text-primary" : "text-foreground-muted"}`}
                aria-hidden
              />
            )}
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 wrap-anywhere lg:block lg:truncate">
                {item.name}
              </span>
              {props.search ? (
                <span className="block wrap-anywhere text-xs text-foreground-muted">
                  {[
                    ...item.path.map((c) => c.name),
                    ...(item.wordlist && item.name !== item.wordlist.name
                      ? [item.wordlist.name]
                      : [])
                  ].join(" / ") || uiText("webWordlistLibrary:root_folder")}
                </span>
              ) : (
                item.wordlist && (
                  <span
                    aria-hidden
                    className="block truncate text-xs text-foreground-muted lg:hidden"
                  >
                    {item.wordlist.item_count} ·{" "}
                    {item.wordlist.owner_name || item.wordlist.name}
                  </span>
                )
              )}
            </span>
            {props.recentId &&
              props.recentId === item.wordlist_id &&
              item.wordlist && (
                <span
                  aria-hidden
                  className="shrink-0 text-xs text-primary lg:hidden"
                >
                  {uiText("webWordlistLibrary:last_open")}
                </span>
              )}
          </button>
          <DropdownMenuTrigger asChild>
            <button
              data-explorer-menu
              className={`${iconButton} md:[@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 data-[state=open]:opacity-100`}
              aria-label={uiText("webWordlistLibrary:actions_for_v0", {
                v0: item.name
              })}
              disabled={props.disabled || protectedItem}
            >
              <MoreHorizontal className="size-3.5" aria-hidden />
            </button>
          </DropdownMenuTrigger>
        </div>
        <DropdownMenuContent
          onCloseAutoFocus={(event) => {
            const dialog =
              document.querySelector<HTMLDialogElement>("dialog[open]");
            if (dialog) {
              event.preventDefault();
              (
                dialog.querySelector<HTMLElement>("input:not(:disabled)") ??
                dialog
              ).focus();
            }
          }}
          data-explorer-popup
          align="end"
          className="min-w-44"
          sideOffset={2}
        >
          {!props.trash && folder && (
            <>
              {props.space === "owned" && !props.editing && (
                <DropdownMenuItem
                  data-leaves-page
                  onSelect={() => props.onCreateWordlist(item.id)}
                >
                  {uiText("webWordlistLibrary:new_word_list")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => props.onCreateFolder(item.id)}>
                {uiText("webWordlistLibrary:new_subfolder")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {props.trash ? (
            <>
              <DropdownMenuItem onSelect={() => action("restore")}>
                {uiText("webWordlistLibrary:restore")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => action("purge")}
                className="text-danger"
              >
                {uiText("webWordlistLibrary:delete_permanently_2")}
              </DropdownMenuItem>
            </>
          ) : (
            <>
              {props.onAddToClasses && (
                <DropdownMenuItem
                  onSelect={() => props.onAddToClasses?.(item, props.version)}
                >
                  {uiText("webWordlistLibrary:add_to_classes")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                data-leaves-page
                onSelect={() => action("rename")}
              >
                {props.space === "favorites" && !folder
                  ? uiText("webWordlistLibrary:change_private_label")
                  : uiText("webWordlistLibrary:rename")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => action("move")}>
                {uiText("webWordlistLibrary:move_to_2")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                data-leaves-page
                onSelect={() => action("trash")}
                className="text-danger"
              >
                {uiText("webWordlistLibrary:move_to_recycle_bin")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {folder && open && !props.search && (
        <TreeLevel {...props} parent={item.id} depth={props.depth + 1} />
      )}
    </li>
  );
}
