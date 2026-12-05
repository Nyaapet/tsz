import dialogPolyfill from "dialog-polyfill";

export function showModal(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal !== "function") {
    dialog.setAttribute("data-dialog-polyfill", "");
    dialogPolyfill.registerDialog(dialog);
  }
  dialog.showModal();
}
