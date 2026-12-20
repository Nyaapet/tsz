"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { useMedia } from "@/features/wordlist/hooks/useMedia";
import { X } from "@/icons";
import { useWebText } from "@/i18n/client";
import { webShell } from "@/i18n/messages/shell";
import { modalInDocument, showModal } from "@/lib/show-modal";

export function useNarrowTopbar() {
  return useMedia("(max-width: 639px)");
}

export function TopbarDialog({
  edge,
  title,
  onDismiss,
  trigger,
  children,
  closeLabel
}: {
  edge: "left" | "bottom";
  title: string;
  onDismiss: () => void;
  trigger: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
  closeLabel?: string;
}) {
  const text = useWebText(webShell);
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const button = trigger.current;
    void showModal(dialog);
    return () => {
      if (dialog.open) dialog.close();
      button?.focus({ preventScroll: true });
    };
  }, [trigger]);

  useLayoutEffect(() => {
    close.current?.focus({ preventScroll: true });
    if (ref.current) ref.current.scrollTop = 0;
  }, [title]);

  return modalInDocument(
    <dialog
      ref={ref}
      data-edge={edge}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          onDismiss();
      }}
      className={`topbar-dialog fixed m-0 overflow-y-auto overscroll-contain border-0 bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-float backdrop:bg-black/35 ${edge === "left" ? "inset-y-0 right-auto left-0 h-dvh max-h-dvh w-80 max-w-[88vw] rounded-r-3xl pt-[max(1.25rem,env(safe-area-inset-top))]" : "inset-x-0 top-auto bottom-0 max-h-[90dvh] w-full max-w-none rounded-t-3xl"}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <button
          ref={close}
          type="button"
          aria-label={closeLabel ?? text("webShell:close_v0", { v0: title })}
          onClick={onDismiss}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}
