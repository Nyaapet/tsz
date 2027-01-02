"use client";
import { localText, type WebNotice, webErrorText } from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { webHomeAccount as webHome } from "@/i18n/messages/home/account";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Settings,
  X,
  Badge,
  BookOpen,
  GraduationCap,
  LogOut,
  UserRound
} from "@/icons";
import { useCoinWallet } from "@/features/coins/useCoinWallet";
import { formatCoins } from "@tsz/shared/format";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode
} from "react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from "@nyaapet/ui/components/dropdown-menu";
import { useUserStore } from "@/stores/user";
import { displayNameOf } from "@/lib/user";

import { useLogout } from "@/features/auth/hooks/useLogout";
import { useTeacherIdentity } from "@/features/teacher-certification/TeacherIdentityProvider";
import { TopbarDialog, useNarrowTopbar } from "@/features/shell/TopbarDialog";
import { AccountAvatar } from "./AccountAvatar";

const MENU_ITEM_CLASS =
  "min-h-11 gap-2.5 rounded-xl text-foreground data-[highlighted]:bg-primary-muted";

// 随菜单浮层挂载，关闭菜单时不额外请求；与钱包页面共用账号级缓存。
function CoinBalance({ id }: { id: string }) {
  const uiText = useWebText(webHome);
  const wallet = useCoinWallet(id);
  return (
    <span className="min-w-0 break-all" aria-live="polite">
      {wallet.isError
        ? uiText("webHomeAccount:balance_unavailable")
        : wallet.isPending || wallet.isFetching
          ? uiText("webHomeAccount:loading_balance")
          : uiText("webHomeAccount:v0", {
              v0: formatCoins(wallet.data.balance).replace(" 天生币", "")
            })}
    </span>
  );
}

// 账户菜单——头像触发的下拉。收纳个人中心、身份切换与退出入口。
// 头像优先用后端 avatar_url 字段;缺失或加载失败时回退到昵称首字母色块作默认头像。
export interface AccountMenuPopoverProps {
  initialHover?: boolean;
  initialOpen?: boolean;
  initialKeyboard?: boolean;
  restoreTriggerFocus?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  otherPanelOpen?: boolean;
  preferences?: ReactNode;
}

export function AccountMenuPopover({
  initialHover = false,
  initialOpen = false,
  initialKeyboard = false,
  restoreTriggerFocus = false,
  open: controlledOpen,
  onOpenChange,
  otherPanelOpen = false,
  preferences
}: AccountMenuPopoverProps = {}) {
  const uiText = useWebText(webHome);
  const preferencesTitle = uiText("webHomeAccount:preferences");
  const user = useUserStore((s) => s.user);
  const router = useRouter();
  const pointerType = useRef("mouse");
  const logout = useLogout();
  const narrow = useNarrowTopbar();
  const mobilePreferences = useRef<HTMLButtonElement>(null);
  const teacher = useTeacherIdentity();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<WebNotice>("");
  const [internalOpen, setInternalOpen] = useState(initialOpen);
  const open = controlledOpen ?? internalOpen;
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [preferencesSideOffset, setPreferencesSideOffset] = useState(8);
  function setOpen(next: boolean | ((previous: boolean) => boolean)) {
    const value = typeof next === "function" ? next(open) : next;
    if (controlledOpen === undefined) setInternalOpen(value);
    if (!value) setPreferencesOpen(false);
    onOpenChange?.(value);
  }
  const [loading, setLoading] = useState(false);
  const [avatarOffsetX, setAvatarOffsetX] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const tabExiting = useRef(false);
  const preferencesTriggerRef = useRef<HTMLDivElement>(null);
  const preferencesContentRef = useRef<HTMLDivElement>(null);
  const openedByHover = useRef(initialHover);
  const initialKeyboardFocus = useRef(initialKeyboard);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const positionAvatar = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    // 与 224px 浮层及默认 12px 视口避让保持一致。
    const panelCenter = Math.max(
      124,
      Math.min(window.innerWidth - 124, center)
    );
    setAvatarOffsetX(panelCenter - center);
  }, []);

  useLayoutEffect(() => {
    if (initialOpen) positionAvatar();
    if (restoreTriggerFocus) triggerRef.current?.focus();
  }, [initialOpen, positionAvatar, restoreTriggerFocus]);

  useEffect(() => {
    window.addEventListener("resize", positionAvatar);
    return () => window.removeEventListener("resize", positionAvatar);
  }, [positionAvatar]);

  useLayoutEffect(() => {
    if (!preferencesOpen || narrow) return;
    function positionPreferences() {
      const rect = preferencesTriggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(330, window.innerWidth - 24);
      if (
        rect.left >= width + 20 ||
        window.innerWidth - rect.right >= width + 20
      ) {
        setPreferencesSideOffset(8);
      } else {
        // 两侧均放不下时叠在账户菜单上，保留视口两侧的 12px 边距。
        const left = Math.max(
          12,
          Math.min(window.innerWidth - width - 12, rect.left)
        );
        setPreferencesSideOffset(left - rect.right);
      }
    }
    positionPreferences();
    window.addEventListener("resize", positionPreferences);
    // Radix 在 resize 后异步更新父菜单位置，按实际 portal transform 再测一次。
    const wrapper = contentRef.current?.parentElement;
    const observer = new MutationObserver(positionPreferences);
    if (wrapper)
      observer.observe(wrapper, {
        attributes: true,
        attributeFilter: ["style"]
      });
    return () => {
      window.removeEventListener("resize", positionPreferences);
      observer.disconnect();
    };
  }, [preferencesOpen, narrow]);

  useEffect(
    () => () => {
      if (openTimer.current !== null) window.clearTimeout(openTimer.current);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [user?.id]
  );

  useEffect(() => {
    if (!open || otherPanelOpen) {
      if (openTimer.current !== null) window.clearTimeout(openTimer.current);
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      openTimer.current = null;
      closeTimer.current = null;
    }
  }, [open, otherPanelOpen]);

  if (!user) return null;

  const busy = switching || loading;
  function clearHoverTimers() {
    if (openTimer.current !== null) window.clearTimeout(openTimer.current);
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }
  function openOnHover(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    clearHoverTimers();
    if (open || busy) return;
    openTimer.current = window.setTimeout(() => {
      openTimer.current = null;
      openedByHover.current = true;
      positionAvatar();
      setOpen(true);
    }, 120);
  }
  function closeAfterHover(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    clearHoverTimers();
    const target = event.relatedTarget;
    if (
      target instanceof Node &&
      (triggerRef.current?.contains(target) ||
        contentRef.current?.contains(target) ||
        preferencesContentRef.current?.contains(target))
    )
      return;
    if (!openedByHover.current || busy) return;
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
    }, 160);
  }
  function beginDirectInteraction() {
    clearHoverTimers();
    openedByHover.current = false;
  }
  function blockBusyNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (busy) event.preventDefault();
  }

  const displayName = displayNameOf(user, uiText("webCommon:user"));

  async function handleLogout() {
    setLoading(true);
    await logout();
  }

  const identityAction = (
    <>
      {teacher.identity === "teacher" ? (
        <BookOpen size={18} strokeWidth={1.5} className="shrink-0" />
      ) : (
        <GraduationCap size={18} strokeWidth={1.5} className="shrink-0" />
      )}
      {switching
        ? uiText("webHomeAccount:switching")
        : teacher.identity === "teacher"
          ? uiText("webHomeAccount:switch_to_student")
          : uiText("webHomeAccount:switch_to_teacher")}
    </>
  );
  const logoutAction = (
    <>
      <LogOut size={18} strokeWidth={1.5} className="shrink-0" />
      {loading
        ? uiText("webHomeAccount:signing_out")
        : uiText("webHomeAccount:sign_out")}
    </>
  );
  const accountAction = (
    <>
      <UserRound size={18} strokeWidth={1.5} className="shrink-0" />
      {uiText("webHomeAccount:account")}
    </>
  );
  const applyAction = (
    <>
      <GraduationCap size={18} strokeWidth={1.5} className="shrink-0" />
      {uiText("webHomeAccount:apply_for_teacher_certification")}
    </>
  );
  const profile = (
    <>
      <div className="flex items-center justify-center gap-1.5">
        <p className="min-w-0 truncate text-sm font-medium text-foreground">
          {displayName}
        </p>
        {teacher.verified && (
          <Badge
            size={16}
            className="shrink-0 text-primary"
            role="img"
            aria-label={uiText("webHomeAccount:certified_teacher")}
          >
            <title>{uiText("webHomeAccount:certified_teacher")}</title>
          </Badge>
        )}
      </div>
    </>
  );
  async function switchIdentity() {
    setSwitching(true);
    setSwitchError("");
    try {
      await teacher.select(
        teacher.identity === "teacher" ? "student" : "teacher"
      );
      setOpen(false);
    } catch (error) {
      setSwitchError(
        webErrorText(
          error,
          localText(webHome, "webHomeAccount:could_not_switch_try_again")
        )
      );
    } finally {
      // A failed or cancelled switch may leave an unsaved editor open.
      window.dispatchEvent(new Event("tsz:page-leave-finished"));
      setSwitching(false);
    }
  }

  if (narrow) {
    const title = uiText("webHomeAccount:account_menu");
    const row =
      "flex w-full min-h-12 items-center gap-3 rounded-xl px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50";
    function dismiss() {
      if (preferencesOpen) {
        setPreferencesOpen(false);
        requestAnimationFrame(() => mobilePreferences.current?.focus());
      } else setOpen(false);
    }
    function follow(event: MouseEvent<HTMLAnchorElement>) {
      if (busy) event.preventDefault();
      else setOpen(false);
    }
    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          aria-label={title}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
            }
          }}
          className="group flex size-8 shrink-0 rounded-full"
        >
          <AccountAvatar user={user} />
        </button>
        {open && (
          <TopbarDialog
            trigger={triggerRef}
            edge="bottom"
            title={preferencesOpen ? preferencesTitle : title}
            onDismiss={dismiss}
            closeLabel={
              preferencesOpen
                ? uiText("webHomeAccount:close_preferences")
                : undefined
            }
          >
            {preferencesOpen ? (
              preferences
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-border pb-3">
                  <span className="size-11 shrink-0">
                    <AccountAvatar user={user} />
                  </span>
                  <div className="min-w-0">
                    {profile}
                    <Link
                      href="/account/coins"
                      aria-disabled={busy}
                      onClick={follow}
                      onAuxClick={blockBusyNavigation}
                      className="flex min-h-8 items-center text-xs text-foreground-muted"
                    >
                      <CoinBalance id={user.id} />
                    </Link>
                  </div>
                  <span className="ml-auto shrink-0 rounded-full bg-muted px-2 py-1 text-xs">
                    {uiText(
                      teacher.identity === "teacher"
                        ? "webHomeAccount:teacher"
                        : "webHomeAccount:student"
                    )}
                  </span>
                </div>
                <Link
                  href="/account"
                  aria-disabled={busy}
                  className={row}
                  onClick={follow}
                  onAuxClick={blockBusyNavigation}
                >
                  {accountAction}
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  ref={mobilePreferences}
                  className={row}
                  onClick={() => setPreferencesOpen(true)}
                >
                  <Settings size={18} strokeWidth={1.5} aria-hidden />
                  {preferencesTitle}
                  <ChevronRight className="ml-auto size-4" aria-hidden />
                </button>
                {teacher.verified ? (
                  <button
                    type="button"
                    data-leaves-page=""
                    disabled={busy}
                    className={row}
                    onClick={switchIdentity}
                  >
                    {identityAction}
                  </button>
                ) : (
                  <Link
                    href="/apply-teacher"
                    aria-disabled={busy}
                    className={row}
                    onClick={follow}
                    onAuxClick={blockBusyNavigation}
                  >
                    {applyAction}
                  </Link>
                )}
                {switchError && (
                  <p role="alert" className="px-3 py-2 text-xs text-danger">
                    {uiText(switchError)}
                  </p>
                )}
                <div className="mt-2 border-t border-border pt-2">
                  <button
                    type="button"
                    data-leaves-page=""
                    disabled={busy}
                    className={row + " text-danger"}
                    onClick={handleLogout}
                  >
                    {logoutAction}
                  </button>
                </div>
              </>
            )}
          </TopbarDialog>
        )}
      </>
    );
  }

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        clearHoverTimers();
        if (next) positionAvatar();
        setOpen(next);
      }}
      modal={false}
    >
      <DropdownMenuTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label={uiText("webHomeAccount:account_menu")}
          onPointerEnter={openOnHover}
          onPointerLeave={closeAfterHover}
          onPointerDown={(event) => {
            beginDirectInteraction();
            pointerType.current = event.pointerType || "mouse";
            event.currentTarget.toggleAttribute(
              "data-leaves-page",
              pointerType.current === "mouse" && !busy
            );
            if (pointerType.current === "mouse") event.preventDefault();
          }}
          onKeyDown={(event) => {
            event.currentTarget.removeAttribute("data-leaves-page");
            beginDirectInteraction();
            if (open && event.key === "ArrowDown") {
              event.preventDefault();
              contentRef.current
                ?.querySelector<HTMLElement>(
                  '[role="menuitem"]:not([data-disabled])'
                )
                ?.focus();
            }
          }}
          onClick={(event) => {
            if (
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            if (event.detail === 0) {
              beginDirectInteraction();
              positionAvatar();
              setOpen((value) => !value);
            } else if (pointerType.current === "mouse" && !busy) {
              beginDirectInteraction();
              setOpen(false);
              router.push("/account");
            }
          }}
          className="group relative z-50 flex h-8 w-8 shrink-0 items-center justify-center rounded-full focus:outline-hidden"
        >
          <AccountAvatar
            user={user}
            open={open}
            offsetX={avatarOffsetX}
            identity={teacher.identity}
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        ref={contentRef}
        align="center"
        sideOffset={16}
        className="account-menu-motion z-40 w-56 p-2"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") clearHoverTimers();
        }}
        onPointerLeave={closeAfterHover}
        onPointerDown={beginDirectInteraction}
        onInteractOutside={(event) => {
          if (preferencesContentRef.current?.contains(event.target as Node))
            event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          if (openedByHover.current) event.preventDefault();
          else if (initialKeyboardFocus.current) {
            // 首次按键发生在 Radix 挂载前，显式接续它尚未监听到的键盘意图。
            event.preventDefault();
            contentRef.current
              ?.querySelector<HTMLElement>(
                '[role="menuitem"]:not([data-disabled])'
              )
              ?.focus();
          }
          initialKeyboardFocus.current = false;
        }}
        onKeyDownCapture={(event) => {
          beginDirectInteraction();
          if (
            event.key !== "Tab" ||
            !event.currentTarget.contains(event.target as Node)
          )
            return;
          event.stopPropagation();
          tabExiting.current = true;
          triggerRef.current?.focus();
          setOpen(false);
        }}
        onCloseAutoFocus={(event) => {
          if (otherPanelOpen || tabExiting.current || openedByHover.current) {
            event.preventDefault();
            tabExiting.current = false;
          }
          openedByHover.current = false;
        }}
      >
        <DropdownMenuLabel className="pt-8 pb-0 text-center">
          {profile}
        </DropdownMenuLabel>
        <DropdownMenuItem
          asChild
          disabled={busy}
          className="mx-2 min-h-7 justify-center py-0 text-xs text-foreground-muted data-[highlighted]:bg-transparent data-[highlighted]:text-primary"
        >
          <Link
            href="/account/coins"
            onClick={blockBusyNavigation}
            onAuxClick={blockBusyNavigation}
          >
            <CoinBalance id={user.id} />
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="my-2" />
        <DropdownMenuItem asChild disabled={busy} className={MENU_ITEM_CLASS}>
          <Link
            href="/account"
            onClick={blockBusyNavigation}
            onAuxClick={blockBusyNavigation}
          >
            {accountAction}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSub
          open={preferencesOpen}
          onOpenChange={setPreferencesOpen}
        >
          <DropdownMenuSubTrigger
            ref={preferencesTriggerRef}
            disabled={busy}
            className={`${MENU_ITEM_CLASS} data-[state=open]:bg-primary-muted`}
          >
            <Settings
              className="size-[18px] shrink-0"
              strokeWidth={1.5}
              aria-hidden
            />
            {preferencesTitle}
            <ChevronRight
              className="ml-auto size-4 text-foreground-muted"
              strokeWidth={1.5}
              aria-hidden
            />
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            ref={preferencesContentRef}
            sideOffset={preferencesSideOffset}
            onPointerMove={(event) => event.stopPropagation()}
            avoidCollisions={preferencesSideOffset >= 0}
            role="dialog"
            onFocusOutside={(event) => {
              // 父菜单的鼠标离开逻辑会临时聚焦容器，仍保留子菜单的指针宽限区。
              if (event.target === contentRef.current) event.preventDefault();
            }}
            aria-label={preferencesTitle}
            className="w-[330px] rounded-3xl border-border/60 bg-surface/95 p-5 backdrop-blur-xl"
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") clearHoverTimers();
            }}
            onPointerLeave={closeAfterHover}
            onKeyDown={(event) => {
              if (event.key === "Tab" && event.target === event.currentTarget) {
                event.preventDefault();
                event.currentTarget
                  .querySelector<HTMLButtonElement>("button")
                  ?.focus();
              }
            }}
          >
            <div
              onKeyDown={(event) => {
                if (
                  event.key !== "Escape" &&
                  !(
                    event.key === "ArrowLeft" &&
                    event.target instanceof HTMLButtonElement
                  )
                )
                  event.stopPropagation();
              }}
            >
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold tracking-tight">
                  {preferencesTitle}
                </h2>
                <button
                  type="button"
                  aria-label={uiText("webHomeAccount:close_preferences")}
                  onClick={() => {
                    setPreferencesOpen(false);
                    preferencesTriggerRef.current?.focus();
                  }}
                  className="inline-flex size-9 items-center justify-center rounded-full bg-muted text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <X className="size-[18px]" strokeWidth={1.5} aria-hidden />
                </button>
              </div>
              {preferences}
            </div>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {teacher.verified && (
          <DropdownMenuItem
            data-leaves-page=""
            disabled={switching || loading}
            className={MENU_ITEM_CLASS}
            onSelect={async (event) => {
              event.preventDefault();
              await switchIdentity();
            }}
          >
            {identityAction}
          </DropdownMenuItem>
        )}
        {switchError && (
          <p role="alert" className="px-3 py-2 text-xs text-danger">
            {uiText(switchError)}
          </p>
        )}
        {!teacher.verified && (
          <DropdownMenuItem asChild disabled={busy} className={MENU_ITEM_CLASS}>
            <Link
              href="/apply-teacher"
              onClick={blockBusyNavigation}
              onAuxClick={blockBusyNavigation}
            >
              {applyAction}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator className="my-2" />
        <DropdownMenuItem
          data-leaves-page=""
          onSelect={(event) => {
            event.preventDefault();
            void handleLogout();
          }}
          disabled={loading || switching}
          className={`${MENU_ITEM_CLASS} data-[highlighted]:bg-danger-highlight data-[highlighted]:text-danger`}
        >
          {logoutAction}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
