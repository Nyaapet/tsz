"use client";
import { useWebText } from "@/i18n/client";
import { webWordlistLibrary as webWordlist } from "@/i18n/messages/wordlist/library";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject
} from "react";
import { useWordlistKeyboard } from "./useWordlistKeyboard";
import { X } from "@/icons";
import { Button } from "@nyaapet/ui/components";
import { cn } from "@nyaapet/ui/lib/cn";
import { modalInDocument, showModal } from "@/lib/show-modal";

const keyboardViewportGutter = 32;

// 只滚动弹窗内容，给聚焦的搜索框下方留出候选位置，不移动背景页。
function revealField(dialog: HTMLDialogElement | null) {
  const body = dialog?.querySelector<HTMLElement>("[data-dialog-scroll]");
  const input = body?.querySelector("input:focus:not([type=checkbox])");
  if (!body || !input) return;
  const bounds = body.getBoundingClientRect();
  const field = input.getBoundingClientRect();
  const delta = Math.min(
    field.top - bounds.top - 4,
    Math.max(0, field.bottom + 96 - bounds.bottom)
  );
  if (Math.abs(delta) >= 1) body.scrollTop += delta;
}

export function DialogScrollBody({
  label,
  className,
  children
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      data-dialog-scroll
      aria-label={label}
      className={cn(
        "-mx-1 min-h-24 space-y-4 overflow-y-auto break-words p-1",
        className
      )}
    >
      {children}
    </section>
  );
}

export function LibraryDialog({
  title,
  children,
  onClose,
  busy = false,
  sheet = false,
  fitKeyboard = false,
  className,
  initialFocusRef,
  returnFocusRef
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  sheet?: boolean;
  fitKeyboard?: boolean;
  className?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const uiText = useWebText(webWordlist);
  const viewport = useWordlistKeyboard(fitKeyboard && "dialog");
  const keyboard = viewport && viewport.height > 0 ? viewport : null;
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const height = viewport?.height;
  useLayoutEffect(() => {
    if (height === undefined) return;
    const dialog = ref.current;
    const field = dialog?.querySelector("input:focus, textarea:focus");
    // iPhone 横屏键盘可能连关闭按钮和输入框都放不下，此时退回完整弹窗。
    const closeHeight = closeRef.current?.getBoundingClientRect().height ?? 0;
    if (
      field &&
      height - keyboardViewportGutter <
        closeHeight + field.getBoundingClientRect().height
    ) {
      closeRef.current?.focus({ preventScroll: true });
    } else if (height > 0) {
      revealField(dialog);
    }
  }, [height]);
  useEffect(() => {
    const dialog = ref.current;
    const opener = returnFocusRef?.current ?? document.activeElement;
    const focus = () => {
      if (!dialog?.isConnected) return;
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus({ preventScroll: true });
        return;
      }
      const touch =
        fitKeyboard && window.matchMedia?.("(any-pointer: coarse)").matches;
      if (touch) {
        closeRef.current?.focus({ preventScroll: true });
      } else {
        dialog.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
      }
    };
    const opening = dialog && showModal(dialog);
    if (opening) void opening.then(focus);
    else focus();
    return () => {
      if (dialog?.open) dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [fitKeyboard, initialFocusRef, returnFocusRef]);
  return modalInDocument(
    <dialog
      ref={ref}
      role="dialog"
      aria-modal="true"
      data-centered-dialog
      style={
        keyboard
          ? {
              position: "fixed",
              top: keyboard.top + keyboard.height / 2,
              left: "50%",
              bottom: "auto",
              margin: 0,
              transform: "translate(-50%, -50%)",
              maxHeight: Math.max(0, keyboard.height - keyboardViewportGutter)
            }
          : undefined
      }
      aria-label={title}
      onFocus={
        keyboard ? (event) => revealField(event.currentTarget) : undefined
      }
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (busy || event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
      className={cn(
        sheet
          ? "mx-auto mt-auto mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:px-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:my-auto"
          : "m-auto",
        "max-h-[85vh] supports-[height:1dvh]:max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-border bg-surface text-foreground shadow-float backdrop:bg-foreground/30 backdrop:backdrop-blur-sm",
        fitKeyboard && "open:flex flex-col overscroll-contain",
        keyboard ? "p-3" : fitKeyboard ? "p-4 sm:p-6" : "p-6",
        className
      )}
    >
      <div
        className={`flex shrink-0 items-center justify-between gap-4 ${keyboard ? "mb-2" : fitKeyboard ? "mb-3 sm:mb-5" : "mb-5"}`}
      >
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        <Button
          ref={closeRef}
          className="touch-target"
          type="button"
          variant="ghost"
          size="icon"
          aria-label={uiText("webWordlistLibrary:close")}
          disabled={busy}
          onClick={onClose}
        >
          <X className="size-5" aria-hidden />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
