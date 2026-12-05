import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { LibraryDialog } from "./LibraryDialog";

it("opens outside the page stacking context when the native modal API is unavailable", async () => {
  vi.stubGlobal("HTMLDialogElement", undefined);
  const onClose = vi.fn();
  const view = render(
    <section style={{ transform: "translateX(0)" }}>
      <LibraryDialog title="Choose a folder" onClose={onClose}>
        <input aria-label="Folder name" />
      </LibraryDialog>
    </section>
  );
  try {
    const dialog = await screen.findByRole("dialog", {
      name: "Choose a folder"
    });
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog).toHaveAttribute("open");
    const input = within(dialog).getByRole("textbox", { name: "Folder name" });
    expect(input).toHaveFocus();
    await userEvent.type(input, "Vocabulary");
    expect(input).toHaveValue("Vocabulary");
    fireEvent.keyDown(input, { key: "Escape", keyCode: 27 });
    expect(onClose).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
});
