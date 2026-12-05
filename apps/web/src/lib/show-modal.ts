import type { ReactElement } from "react";
import { createPortal } from "react-dom";

export function modalInDocument(dialog: ReactElement) {
  return typeof document !== "undefined" &&
    typeof window.HTMLDialogElement?.prototype.showModal !== "function"
    ? createPortal(dialog, document.body)
    : dialog;
}

export function showModal(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
    return;
  }
  return import("dialog-polyfill").then(({ default: dialogPolyfill }) => {
    // The dialog can unmount while the browser loads the fallback chunk.
    if (!dialog.isConnected || dialog.open) return;
    dialog.setAttribute("data-dialog-polyfill", "");
    dialogPolyfill.registerDialog(dialog);
    dialog.showModal();
  });
}
