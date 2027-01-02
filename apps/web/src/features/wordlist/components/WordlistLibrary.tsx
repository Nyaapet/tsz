"use client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { ListSkeleton } from "@/features/shell/Loading";
import { localText, type WebNotice, webErrorText } from "@/i18n/catalog";
import { HttpError } from "@tsz/api-client";

import { useWebText } from "@/i18n/client";
import { webWordlistLibrary as webWordlist } from "@/i18n/messages/wordlist/library";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  LoaderCircle,
  Plus,
  X,
  Trash2
} from "@/icons";
import { Button, Input } from "@nyaapet/ui/components";
import type {
  LibraryAction,
  LibraryImpact,
  LibraryItem,
  LibraryOperation,
  LibrarySpace
} from "@tsz/types";
import { api } from "@/lib/request";
import { useUserStore } from "@/stores/user";
import { PageHeader, PageNotice, Segmented } from "@/features/shell/Page";
import { wordListKeys } from "../hooks/useWordLists";
import { LibraryTree, type LibraryTreeAction } from "./LibraryTree";
import { RecentWordlist } from "./RecentWordlist";
import { WordListDetail } from "./WordListDetail";
import { WordListCreator } from "./WordListCreator";
import { compactWordlistQuery, useMedia } from "../hooks/useMedia";
import { ResponsiveExplorer } from "./ResponsiveExplorer";
import { LibraryDialog } from "./LibraryDialog";
import { LibraryFolderPicker } from "./LibraryFolderPicker";
const AddToClassesDialog = dynamic(
  () => import("@/features/class/components/AddToClassesDialog")
);

type Modal = { expectedVersion: string } & (
  | { kind: "create"; parentId?: string | null }
  | { kind: "rename"; item: LibraryItem }
  | { kind: "move"; ids: string[] }
  | { kind: "restore"; ids: string[] }
  | { kind: "confirm"; input: LibraryOperation; impact: LibraryImpact }
);
export function WordlistLibrary() {
  const userId = useUserStore((s) => s.user?.id);
  return userId ? <Library key={userId} userId={userId} /> : null;
}
function Library({ userId }: { userId: string }) {
  const uiText = useWebText(webWordlist);
  const params = useSearchParams();
  const router = useRouter();
  const client = useQueryClient();
  const space: LibrarySpace =
    params.get("space") === "favorites" ? "favorites" : "owned";
  const parent = params.get("folder") ?? undefined;
  const trash = params.get("trash") === "true";
  const teacher = useTeacherIdentity();
  const canAdd =
    teacher.ready &&
    teacher.verified &&
    teacher.identity === "teacher" &&
    space === "owned" &&
    !trash;
  const [addition, setAddition] = useState<{
    item: LibraryItem;
    version: string;
  }>();
  const locateId = params.get("wordlist") ?? undefined;
  const mode = params.get("mode") ?? "read";
  const location = `${space}:${parent ?? "root"}:${trash}:${locateId ?? ""}:${mode}`;
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const resizeOrigin = useRef({ x: 0, width: 260 });
  const [modal, setModal] = useState<Modal | null>(null);
  const dialogOpener = useRef<HTMLElement | null>(null);
  function rememberOpener(target: EventTarget | null) {
    if (modal || !(target instanceof Element)) return;
    const control = target.closest<HTMLElement>("button,a");
    if (control && !control.closest('[role="menu"]'))
      dialogOpener.current = control;
  }
  const [name, setName] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<WebNotice>("");
  const [notice, setNotice] = useState<WebNotice>("");
  const [busy, setBusy] = useState(false);
  const nameChanged =
    modal?.kind === "create"
      ? !!name.trim()
      : modal?.kind === "rename" && name.trim() !== modal.item.name;
  useReloadProtection(
    "wordlist-library",
    busy ? "saving" : nameChanged ? "dirty" : "clean"
  );
  useEffect(() => {
    if (
      error &&
      !busy &&
      (modal?.kind === "create" || modal?.kind === "rename")
    )
      nameInput.current?.focus();
  }, [error, busy, modal]);
  const working = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const result = useQuery({
    queryKey: [
      ...wordListKeys.mine(userId),
      "library",
      locateId,
      space,
      parent,
      trash
    ],
    queryFn: ({ signal }) =>
      api.wordList.library.list(
        space,
        {
          parent_id: parent,
          wordlist_id: locateId,
          trash
        },
        { signal }
      ),
    refetchOnMount: "always"
  });
  const trashRoot = useQuery({
    queryKey: [
      ...wordListKeys.mine(userId),
      "library-tree",
      space,
      true,
      undefined,
      1
    ],
    queryFn: ({ signal }) =>
      api.wordList.library.list(space, { trash: true, page: 1 }, { signal }),
    enabled: trash
  });
  const current = useRef(location);
  useEffect(() => {
    if (current.current === location) return;
    current.current = location;
    setAddition(undefined);
    setModal(null);
    setError("");
    setNotice("");
  }, [location]);
  function go(folder?: string, targetTrash = trash, targetSpace = space) {
    if (working.current) return;
    setModal(null);
    setNotice("");
    const p = new URLSearchParams({ space: targetSpace });
    if (folder) p.set("folder", folder);
    if (targetTrash) p.set("trash", "true");
    router.push(`/account/wordlists?${p}`);
  }
  const alive = () =>
    mounted.current && useUserStore.getState().user?.id === userId;
  async function run(
    task: () => Promise<unknown>,
    message: WebNotice,
    close = true
  ) {
    if (working.current || !alive()) return;
    working.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      if (!alive()) return;
      if (close) {
        setModal(null);
      }
      setNotice(message);
      await client.invalidateQueries({ queryKey: wordListKeys.all });
    } catch (e) {
      if (!alive()) return;
      const detail =
        e instanceof Error ? e.message.trim().replace(/[。.!！]+$/u, "") : "";
      setError(
        e instanceof HttpError && e.requestLocale
          ? webErrorText(e, "")
          : detail
            ? localText(
                webWordlist,
                "webWordlistLibrary:action_incomplete_v0",
                {
                  v0: detail
                }
              )
            : localText(
                webWordlist,
                "webWordlistLibrary:the_action_did_not_complete_try_again_later"
              )
      );
      await result.refetch();
    } finally {
      working.current = false;
      if (alive()) setBusy(false);
    }
  }
  function operation(
    action: LibraryAction,
    ids: string[],
    expectedVersion = result.data!.version
  ): LibraryOperation {
    return { expected_version: expectedVersion, action, ids };
  }
  async function confirm(
    action: "trash" | "purge",
    ids: string[],
    empty = false
  ) {
    if (!result.data) return;
    const input = { ...operation(action, ids), empty_trash: empty };
    await run(
      async () => {
        const impact = await api.wordList.library.preview(space, input);
        if (alive())
          setModal({
            expectedVersion: result.data!.version,
            kind: "confirm",
            input,
            impact
          });
      },
      "",
      false
    );
  }
  function move(ids: string[], target: string | null) {
    if (!result.data) return;
    void run(
      () =>
        api.wordList.library.operate(space, {
          ...operation("move", ids),
          target_id: target
        }),
      localText(webWordlist, "webWordlistLibrary:moved")
    );
  }
  const items = result.data?.items ?? [];
  const activeItem = locateId
    ? items.find((item) => item.wordlist_id === locateId)
    : undefined;
  const compact = useMedia(compactWordlistQuery);
  const browsing = !locateId && mode !== "new";
  const recentId =
    !trash && browsing
      ? client.getQueryData<string>([
          ...wordListKeys.mine(userId),
          "recent",
          space
        ])
      : undefined;
  const localRecent = items.find((item) => item.wordlist_id === recentId);
  // A folder may contain more than one page. The locator verifies the current
  // parent without enumerating the other pages or loading every list.
  const located = useQuery({
    queryKey: [
      ...wordListKeys.mine(userId),
      "recent-location",
      space,
      recentId,
      result.data?.version
    ],
    enabled:
      !!recentId &&
      !compact &&
      !localRecent &&
      !!result.data &&
      result.data.pagination.total_pages > 1,
    queryFn: ({ signal }) =>
      api.wordList.library.list(space, { wordlist_id: recentId }, { signal }),
    retry: false
  });
  const candidate =
    localRecent ??
    (located.isSuccess && located.data.version === result.data?.version
      ? located.data.items.find((item) => item.wordlist_id === recentId)
      : undefined);
  const recent =
    recentId &&
    result.isSuccess &&
    result.isFetchedAfterMount &&
    !result.isFetching &&
    candidate?.parent_id === (parent ?? null) &&
    candidate.wordlist &&
    !candidate.trashed_at
      ? candidate
      : undefined;
  const compactDetail = compact && mode === "read" && !!locateId && !trash;
  const showReadingHeader =
    mode === "read" && !!activeItem?.wordlist && !trash && !result.isPending;
  const currentFolder = activeItem ? activeItem.parent_id : (parent ?? null);
  const closeButton = (
    <Button
      data-leaves-page
      variant="ghost"
      size="sm"
      className={compactDetail ? "min-h-11" : undefined}
      onClick={() => go(currentFolder ?? undefined)}
    >
      {uiText("webWordlistLibrary:close_word_list")}
    </Button>
  );
  const workspaceHref = (
    id?: string,
    nextMode = "read",
    folder: string | null = currentFolder
  ) => {
    const p = new URLSearchParams({ space });
    if (folder) p.set("folder", folder);
    if (trash) p.set("trash", "true");
    if (id) p.set("wordlist", id);
    if (nextMode !== "read") p.set("mode", nextMode);
    return `/account/wordlists?${p}`;
  };
  const openWordlist = (item: LibraryItem) => {
    if (!working.current && item.wordlist_id) {
      router.push(workspaceHref(item.wordlist_id, "read", item.parent_id));
    }
  };
  function treeAction(action: LibraryTreeAction, item: LibraryItem) {
    if (!result.data || working.current) return;
    window.dispatchEvent(new Event("tsz:page-leave-finished"));
    setError("");
    if (action === "trash" || action === "purge") {
      void confirm(action, [item.id]);
      return;
    }
    if (action === "rename") {
      setName(item.name);
      setModal({ kind: "rename", item, expectedVersion: result.data.version });
    } else
      setModal({
        kind: action,
        ids: [item.id],
        expectedVersion: result.data.version
      });
  }
  return (
    <div
      style={{
        marginLeft: compactDetail
          ? "-50vw"
          : "calc(0px - min(50vw - 1.5rem, 780px))"
      }}
      onPointerDownCapture={(event) => rememberOpener(event.target)}
      onFocusCapture={(event) => rememberOpener(event.target)}
      className={`relative left-1/2 max-w-[1560px] ${compactDetail ? "w-screen pb-6" : "w-[calc(100vw-3rem)] py-6 sm:py-8"}`}
    >
      {!locateId && mode !== "new" && (
        <PageHeader
          title={uiText(
            trash
              ? "webWordlistLibrary:recycle_bin"
              : "webWordlistLibrary:my_word_lists"
          )}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {!trash && space === "owned" && (
                <Button asChild size="compact" className="min-h-11">
                  <Link href={workspaceHref(undefined, "new")}>
                    <Plus className="size-4" aria-hidden />
                    {uiText("webWordlistLibrary:new_word_list")}
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="ghost"
                size="compact"
                className={
                  space === "owned"
                    ? "hidden min-h-11 lg:inline-flex"
                    : "min-h-11"
                }
              >
                <Link href="/wordlists">
                  {uiText("webWordlistLibrary:browse_public_word_lists")}
                </Link>
              </Button>
            </div>
          }
        />
      )}
      <div
        style={{ "--explorer-width": `${sidebarWidth}px` } as CSSProperties}
        className={`grid lg:min-h-[calc(var(--tsz-viewport-height)*0.7)] grid-rows-[auto_1fr] overflow-clip bg-surface/80 lg:grid-cols-[var(--explorer-width)_minmax(0,1fr)] lg:grid-rows-1 ${compactDetail ? "" : "rounded-3xl border border-border/70 shadow-glass"}`}
      >
        <ResponsiveExplorer
          inline={browsing}
          overlayActive={!!modal || !!addition}
          mobileAction={
            compactDetail ? (
              <>
                {activeItem &&
                  activeItem.name !== activeItem.wordlist?.name && (
                    <span className="min-w-0 truncate text-xs text-foreground-muted">
                      {activeItem.name}
                    </span>
                  )}
                {closeButton}
              </>
            ) : undefined
          }
        >
          {({ closeDrawer }) => (
            <>
              <div className="hidden h-9 shrink-0 items-center justify-between px-3 pt-1 lg:flex">
                <h2 className="text-[11px] font-semibold tracking-[0.08em] text-foreground-muted">
                  {uiText("webWordlistLibrary:word_list_directory")}
                </h2>
              </div>
              <div data-leaves-page className="px-3 py-3 lg:pt-1">
                <Segmented
                  label={uiText("webWordlistLibrary:my_word_list_categories")}
                  value={space}
                  options={[
                    {
                      value: "owned",
                      label: uiText("webWordlistLibrary:my_created")
                    },
                    {
                      value: "favorites",
                      label: uiText("webWordlistLibrary:my_saved")
                    }
                  ]}
                  disabled={busy}
                  onChange={(value) => go(undefined, false, value)}
                />
              </div>
              <div
                data-explorer-scroll
                className={
                  browsing
                    ? "min-h-0 flex-1 lg:overflow-auto"
                    : "min-h-0 flex-1 overflow-auto"
                }
              >
                <LibraryTree
                  key={`${userId}:${space}:${trash}`}
                  userId={userId}
                  space={space}
                  trash={trash}
                  recentId={recentId}
                  editing={mode === "new" || mode === "edit"}
                  selectedFolder={currentFolder ?? undefined}
                  selectedWordlist={locateId}
                  ancestorIds={(
                    activeItem?.path ??
                    result.data?.ancestors ??
                    []
                  ).map((p) => p.id)}
                  disabled={busy}
                  onFolder={(id) => {
                    if (browsing) go(id);
                  }}
                  onWordlist={(item) => {
                    openWordlist(item);
                    closeDrawer();
                  }}
                  onMove={move}
                  onCreateFolder={(folder) => {
                    if (!result.data) return;
                    setError("");
                    setName("");
                    setModal({
                      kind: "create",
                      parentId: folder ?? null,
                      expectedVersion: result.data.version
                    });
                  }}
                  onCreateWordlist={(folder) => {
                    router.push(
                      workspaceHref(undefined, "new", folder ?? null)
                    );
                    closeDrawer();
                  }}
                  onAddToClasses={
                    canAdd
                      ? (item, version) => setAddition({ item, version })
                      : undefined
                  }
                  onAction={treeAction}
                  onRefresh={() =>
                    void client.invalidateQueries({
                      queryKey: wordListKeys.mine(userId)
                    })
                  }
                />
              </div>
              <div className="shrink-0 border-t border-border/60 px-2 py-1.5">
                {browsing && space === "owned" && (
                  <Button
                    asChild
                    variant="ghost"
                    className="min-h-11 lg:hidden"
                  >
                    <Link href="/wordlists">
                      {uiText("webWordlistLibrary:browse_public_word_lists")}
                    </Link>
                  </Button>
                )}
                <button
                  type="button"
                  data-leaves-page
                  disabled={busy}
                  onClick={() => {
                    go(undefined, !trash);
                    closeDrawer();
                  }}
                  aria-pressed={trash}
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-foreground-muted transition-colors hover:bg-foreground/6 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:bg-primary/10 aria-pressed:text-primary lg:min-h-8"
                >
                  {trash ? (
                    <ArrowLeft
                      className="size-3.5 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  ) : (
                    <Trash2
                      className="size-3.5 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  )}
                  {trash
                    ? uiText("webWordlistLibrary:back_to_word_list")
                    : uiText("webWordlistLibrary:recycle_bin")}
                </button>
                {trash && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 min-h-11 w-full justify-start rounded-lg px-2.5 text-xs text-foreground-muted lg:min-h-8"
                    disabled={
                      busy || !result.data || !trashRoot.data?.pagination.total
                    }
                    onClick={() => void confirm("purge", [], true)}
                  >
                    <Trash2 className="size-3.5 shrink-0" aria-hidden />
                    {uiText("webWordlistLibrary:empty_recycle_bin")}
                  </Button>
                )}
              </div>
              <div
                role="separator"
                aria-label={uiText("webWordlistLibrary:resize_directory")}
                aria-orientation="vertical"
                aria-valuemin={200}
                aria-valuemax={420}
                aria-valuenow={sidebarWidth}
                tabIndex={0}
                className="group/sash absolute inset-y-0 -right-1 z-10 hidden w-2 touch-none cursor-col-resize focus-visible:outline-none lg:flex lg:justify-center"
                onPointerDown={(event) => {
                  event.preventDefault();
                  resizeOrigin.current = {
                    x: event.clientX,
                    width: sidebarWidth
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId))
                    setSidebarWidth(
                      Math.max(
                        200,
                        Math.min(
                          420,
                          resizeOrigin.current.width +
                            event.clientX -
                            resizeOrigin.current.x
                        )
                      )
                    );
                }}
                onPointerUp={(event) =>
                  event.currentTarget.releasePointerCapture(event.pointerId)
                }
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    event.preventDefault();
                    setSidebarWidth((width) =>
                      Math.max(
                        200,
                        Math.min(
                          420,
                          width + (event.key === "ArrowRight" ? 16 : -16)
                        )
                      )
                    );
                  }
                }}
              >
                <span className="h-full w-[2px] bg-transparent transition-colors group-hover/sash:bg-primary/50 group-focus-visible/sash:bg-primary" />
              </div>
            </>
          )}
        </ResponsiveExplorer>
        <section
          aria-label={uiText("webWordlistLibrary:content_area")}
          className={
            compactDetail
              ? "min-w-0 px-4 pt-2 sm:px-6 sm:pt-3"
              : browsing
                ? "min-w-0 empty:hidden lg:block lg:p-7"
                : "min-w-0 p-4 sm:p-6 lg:p-8"
          }
          aria-busy={busy || result.isFetching}
        >
          {result.isError && (
            <PageNotice tone="error">
              {uiText("webWordlistLibrary:could_not_load_the_directory")}{" "}
              <Button variant="link" onClick={() => void result.refetch()}>
                {uiText("webWordlistLibrary:retry")}
              </Button>
            </PageNotice>
          )}
          {error && !modal && (
            <PageNotice tone="error">{uiText(error)}</PageNotice>
          )}
          {notice && (
            <div
              role="status"
              className="mb-4 flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/70 py-2 pl-4 pr-1 text-sm"
            >
              <CheckCircle2
                className="size-5 shrink-0 text-success"
                aria-hidden
              />
              <span className="min-w-0 flex-1">{uiText(notice)}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={uiText("webWordlistLibrary:dismiss_action_notice")}
                onClick={() => setNotice("")}
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          )}

          {result.isError && !result.data && mode !== "new" ? null : locateId ||
            mode === "new" ? (
            <>
              {mode !== "new" &&
                mode !== "edit" &&
                !compactDetail &&
                !showReadingHeader && (
                  <div className="mb-6 flex items-center justify-between gap-3 border-b border-border pb-3">
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <BookOpen
                        className="size-4 shrink-0 text-primary"
                        aria-hidden
                      />
                      <span className="truncate">
                        {activeItem?.name ??
                          uiText("webWordlistLibrary:word_list")}
                      </span>
                    </span>
                    {closeButton}
                  </div>
                )}
              {mode === "new" && space === "owned" && !trash ? (
                <WordListCreator
                  embedded
                  folderId={parent}
                  folderPath={
                    result.data?.ancestors.map((a) => a.name).join(" / ") ||
                    undefined
                  }
                  onSaved={(id) => router.push(workspaceHref(id))}
                  onCancel={() => go(currentFolder ?? undefined)}
                />
              ) : result.isPending ? (
                <ListSkeleton>
                  {uiText("webWordlistLibrary:loading_word_list")}
                </ListSkeleton>
              ) : !activeItem ? (
                <PageNotice tone="error">
                  {uiText(
                    "webWordlistLibrary:the_word_list_does_not_exist_or_is_in_the_recycle_bin_select_another_on"
                  )}
                </PageNotice>
              ) : trash ? (
                <PageNotice>
                  {uiText(
                    "webWordlistLibrary:this_list_is_in_the_recycle_bin_restore_it_to_open_it"
                  )}
                  <Button
                    variant="outline"
                    onClick={() =>
                      setModal({
                        kind: "restore",
                        ids: [activeItem.id],
                        expectedVersion: result.data!.version
                      })
                    }
                  >
                    {uiText("webWordlistLibrary:restore_word_list")}
                  </Button>
                </PageNotice>
              ) : !activeItem.wordlist ? (
                <PageNotice>
                  {uiText(
                    "webWordlistLibrary:the_original_list_is_unavailable_your_favourite_location_and_private_not"
                  )}
                </PageNotice>
              ) : mode === "edit" && space === "owned" ? (
                <WordListCreator
                  key={locateId}
                  embedded
                  id={locateId}
                  folderPath={
                    activeItem.path.map((a) => a.name).join(" / ") || undefined
                  }
                  onSaved={(id) => router.push(workspaceHref(id))}
                  onCancel={() => router.push(workspaceHref(locateId))}
                />
              ) : (
                <WordListDetail
                  folder={currentFolder}
                  embedded
                  id={locateId!}
                  workspaceActions={
                    !compactDetail &&
                    showReadingHeader && (
                      <>
                        {activeItem.name !== activeItem.wordlist?.name && (
                          <span className="min-w-0 max-w-44 truncate text-xs text-foreground-muted">
                            {activeItem.name}
                          </span>
                        )}
                        {closeButton}
                      </>
                    )
                  }
                  mine={space === "owned"}
                  editHref={workspaceHref(locateId, "edit")}
                />
              )}
            </>
          ) : (
            !compact && (
              <div className="hidden lg:block">
                {result.data && (
                  <div className="mb-4 flex items-center justify-between gap-4 text-sm text-foreground-muted">
                    <span className="truncate">
                      {[
                        uiText(
                          space === "owned"
                            ? "webWordlistLibrary:my_created"
                            : "webWordlistLibrary:my_saved"
                        ),
                        ...result.data.ancestors.map((a) => a.name)
                      ].join(" / ")}
                    </span>
                    <span>{result.data.pagination.total}</span>
                  </div>
                )}
                {recent && recent.wordlist_id ? (
                  <RecentWordlist
                    key={recent.wordlist_id}
                    item={recent}
                    space={space}
                    userId={userId}
                    href={workspaceHref(recent.wordlist_id)}
                  />
                ) : (
                  <div className="flex min-h-80 flex-col items-center justify-center px-6 py-12 text-center">
                    <div
                      aria-hidden
                      className="mb-4 h-36 w-60 bg-contain bg-center bg-no-repeat"
                      style={{
                        backgroundImage: "url(/images/wordlist-books.svg)"
                      }}
                    />
                    <h2 className="text-lg font-semibold">
                      {uiText(
                        result.data?.pagination.total === 0
                          ? trash
                            ? "webWordlistLibrary:empty_trash"
                            : parent
                              ? "webWordlistLibrary:empty_folder"
                              : space === "favorites"
                                ? "webWordlistLibrary:empty_saved"
                                : "webWordlistLibrary:empty_created"
                          : "webWordlistLibrary:select_a_word_list_from_the_directory"
                      )}
                    </h2>
                    {result.data?.pagination.total !== 0 && (
                      <p className="mt-2 text-sm leading-6 text-foreground-muted">
                        {trash
                          ? uiText(
                              "webWordlistLibrary:restore_the_word_list_to_view_its_content"
                            )
                          : space === "favorites"
                            ? uiText(
                                "webWordlistLibrary:open_a_word_list_to_view_entries_here"
                              )
                            : uiText(
                                "webWordlistLibrary:open_a_word_list_to_view_and_edit_entries_here"
                              )}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          )}
        </section>
      </div>
      {canAdd && addition && (
        <AddToClassesDialog
          userId={userId}
          source={{
            name: addition.item.name,
            input: {
              node_ids: [addition.item.id],
              expected_version: addition.version
            }
          }}
          onClose={() => setAddition(undefined)}
        />
      )}
      {modal && (
        <LibraryDialog
          fitKeyboard={modal.kind === "create" || modal.kind === "rename"}
          returnFocusRef={dialogOpener}
          busy={busy}
          title={
            modal.kind === "create"
              ? uiText("webWordlistLibrary:new_folder")
              : modal.kind === "rename"
                ? uiText("webWordlistLibrary:change_name")
                : modal.kind === "move"
                  ? uiText("webWordlistLibrary:move_to")
                  : modal.kind === "restore"
                    ? uiText("webWordlistLibrary:restore_to")
                    : modal.input.action === "trash"
                      ? uiText("webWordlistLibrary:move_to_recycle_bin")
                      : uiText("webWordlistLibrary:delete_permanently")
          }
          onClose={() => setModal(null)}
        >
          {error && (
            <p
              id="library-form-error"
              role="alert"
              className="mb-4 rounded-2xl bg-danger-muted px-4 py-3 text-sm text-danger"
            >
              {uiText(error)}
            </p>
          )}
          {(modal.kind === "create" || modal.kind === "rename") && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (
                  !result.data ||
                  !name.trim() ||
                  (modal.kind === "rename" && name.trim() === modal.item.name)
                )
                  return;
                void run(
                  () =>
                    modal.kind === "create"
                      ? api.wordList.library.createFolder(space, {
                          expected_version: modal.expectedVersion,
                          parent_id:
                            modal.parentId === undefined
                              ? (parent ?? null)
                              : modal.parentId,
                          name
                        })
                      : api.wordList.library.rename(space, modal.item!.id, {
                          expected_version: modal.expectedVersion,
                          name
                        }),
                  localText(webWordlist, "webWordlistLibrary:name_saved")
                );
              }}
            >
              <label
                className="mb-2 block px-4 text-sm font-medium"
                htmlFor="library-name"
              >
                {uiText("webWordlistLibrary:name")}
              </label>
              <Input
                id="library-name"
                className="text-base sm:text-sm"
                ref={nameInput}
                disabled={busy}
                aria-describedby={
                  error ? "library-form-error" : "library-name-hint"
                }
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p
                id="library-name-hint"
                className="mt-2 px-4 text-xs text-foreground-muted"
              >
                {modal.kind === "rename" &&
                space === "favorites" &&
                modal.item.wordlist_id
                  ? uiText(
                      "webWordlistLibrary:your_private_label_is_visible_only_to_you_and_does_not_rename_the_origin"
                    )
                  : uiText("webWordlistLibrary:up_to_100_characters")}
              </p>
              <div className="mt-4 flex justify-end gap-2 border-t border-border/60 pt-3 sm:mt-6 sm:pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setModal(null)}
                >
                  {uiText("webWordlistLibrary:cancel")}
                </Button>
                <Button
                  disabled={
                    busy ||
                    !name.trim() ||
                    (modal.kind === "rename" && name.trim() === modal.item.name)
                  }
                  type="submit"
                >
                  {busy && (
                    <LoaderCircle
                      className="size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden
                    />
                  )}
                  {busy
                    ? uiText("webWordlistLibrary:saving")
                    : uiText("webWordlistLibrary:save")}
                </Button>
              </div>
            </form>
          )}
          {(modal.kind === "move" || modal.kind === "restore") && (
            <>
              <p className="mb-3 text-sm text-foreground-muted">
                {uiText(
                  "webWordlistLibrary:v0_items_selected_browse_folders_and_confirm_the_destination",
                  {
                    v0: modal.ids.length
                  }
                )}
              </p>
              {modal.kind === "restore" && (
                <Button
                  className="mb-4"
                  disabled={busy}
                  variant="outline"
                  onClick={() =>
                    void run(
                      () =>
                        api.wordList.library.operate(space, {
                          ...operation(
                            "restore",
                            modal.ids,
                            modal.expectedVersion
                          ),
                          original_location: true
                        }),
                      localText(
                        webWordlist,
                        "webWordlistLibrary:restored_items_without_a_valid_original_location_return_to_the_root_fold"
                      )
                    )
                  }
                >
                  {uiText("webWordlistLibrary:restore_to_original_location")}
                </Button>
              )}
              <LibraryFolderPicker
                actionLabel={
                  modal.kind === "move"
                    ? uiText("webWordlistLibrary:move_here")
                    : uiText("webWordlistLibrary:restore_here")
                }
                pendingLabel={
                  modal.kind === "move"
                    ? uiText("webWordlistLibrary:moving")
                    : uiText("webWordlistLibrary:restoring")
                }
                onCancel={() => setModal(null)}
                space={space}
                busy={busy}
                exclude={modal.ids}
                onPick={(target) =>
                  void run(
                    () =>
                      api.wordList.library.operate(space, {
                        ...operation(
                          modal.kind === "move" ? "move" : "restore",
                          modal.ids,
                          modal.expectedVersion
                        ),
                        target_id: target
                      }),
                    modal.kind === "move"
                      ? localText(webWordlist, "webWordlistLibrary:moved")
                      : localText(webWordlist, "webWordlistLibrary:restored")
                  )
                }
              />
            </>
          )}
          {modal.kind === "confirm" && (
            <>
              <p className="mb-3">
                {uiText(
                  modal.input.action === "trash"
                    ? "webWordlistLibrary:trash_impact"
                    : "webWordlistLibrary:purge_impact",
                  {
                    v0: modal.impact.folder_count,
                    v1: modal.impact.wordlist_count
                  }
                )}
              </p>
              <p className="mb-5 text-sm text-foreground-muted">
                {modal.input.action === "purge"
                  ? uiText("webWordlistLibrary:this_action_cannot_be_undone")
                  : space === "owned"
                    ? uiText(
                        "webWordlistLibrary:public_word_lists_will_be_withdrawn_and_restored_as_private_lists"
                      )
                    : uiText(
                        "webWordlistLibrary:only_your_favourite_is_removed_the_author_s_original_list_is_unaffected"
                      )}
              </p>
              <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setModal(null)}
                >
                  {uiText("webWordlistLibrary:cancel")}
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      async () => {
                        await api.wordList.library.operate(space, modal.input);
                        if (modal.input.empty_trash && alive())
                          router.push(
                            `/account/wordlists?space=${space}&trash=true`
                          );
                      },
                      modal.input.action === "trash"
                        ? localText(
                            webWordlist,
                            "webWordlistLibrary:moved_to_recycle_bin"
                          )
                        : localText(
                            webWordlist,
                            "webWordlistLibrary:deleted_permanently"
                          )
                    )
                  }
                >
                  {busy && (
                    <LoaderCircle
                      className="size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden
                    />
                  )}
                  {busy
                    ? uiText("webWordlistLibrary:deleting")
                    : uiText("webWordlistLibrary:confirm_v0", {
                        v0: uiText(
                          modal.input.action === "trash"
                            ? "webWordlistLibrary:delete"
                            : "webWordlistLibrary:delete_permanently"
                        )
                      })}
                </Button>
              </div>
            </>
          )}
        </LibraryDialog>
      )}
    </div>
  );
}
