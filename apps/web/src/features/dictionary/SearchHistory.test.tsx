import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { SearchHistory } from "./SearchHistory";

it("快捷重查保留完整短语", async () => {
  const onSearch = vi.fn();
  render(
    <SearchHistory terms={["take care of", "apple"]} onSearch={onSearch} />
  );
  await userEvent.click(screen.getByRole("button", { name: "take care of" }));
  expect(onSearch).toHaveBeenCalledWith("take care of");
});
