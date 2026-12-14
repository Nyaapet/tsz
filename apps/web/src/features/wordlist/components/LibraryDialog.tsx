"use client";
import { useWebText } from "@/i18n/client";
import { webWordlistLibrary as webWordlist } from "@/i18n/messages/wordlist/library";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useWordlistKeyboard } from "./useWordlistKeyboard";
import { X } from "lucide-react";
import { Button } from "@tsz/ui/components";
import { modalInDocument, showModal } from "@/lib/show-modal";

export function LibraryDialog({
  title,
  children,
  onClose,
  busy = false,
  fitKeyboard = false,
  returnFocusRef
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  fitKeyboard?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const uiText = useWebText(webWordlist);
  const keyboard = useWordlistKeyboard(fitKeyboard && "dialog");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const opener = returnFocusRef?.current ?? document.activeElement;
    const focus = () => {
      if (dialog?.isConnected)
        dialog.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
    };
    const opening = dialog && showModal(dialog);
    if (opening) void opening.then(focus);
    else focus();
    return () => {
      if (dialog?.open) dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [returnFocusRef]);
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
              maxHeight: Math.max(0, keyboard.height - 32)
            }
          : undefined
      }
      aria-label={title}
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
      className={`m-auto max-h-[85vh] supports-[height:1dvh]:max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-border bg-surface p-6 text-foreground shadow-float backdrop:bg-foreground/30 backdrop:backdrop-blur-sm ${fitKeyboard ? "max-sm:p-4" : ""}`}
    >
      <div
        className={`mb-5 flex items-center justify-between gap-4 ${fitKeyboard ? "max-sm:mb-3" : ""}`}
      >
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        <Button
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
