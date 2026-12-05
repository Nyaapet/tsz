import dialogPolyfill from "dialog-polyfill";
import type { ReactElement } from "react";
import { createPortal } from "react-dom";

export function modalInDocument(dialog: ReactElement) {
  return typeof document !== "undefined" &&
    typeof window.HTMLDialogElement?.prototype.showModal !== "function"
    ? createPortal(dialog, document.body)
    : dialog;
}

export function showModal(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal !== "function") {
    dialog.setAttribute("data-dialog-polyfill", "");
    dialogPolyfill.registerDialog(dialog);
  }
  dialog.showModal();
}
