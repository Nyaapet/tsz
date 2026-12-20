import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { SupportLinks } from "./SupportLinks";

it("未配置时可打开和关闭客服，不显示示例号码", async () => {
  const user = userEvent.setup();
  render(<SupportLinks contact={{}} />);
  await user.click(screen.getByRole("button", { name: "联系客服" }));
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent("暂未提供");
  expect(dialog.querySelector("a")).toBeNull();
  await user.click(screen.getByRole("button", { name: "关闭" }));
  expect(dialog).not.toHaveAttribute("open");
});

it("显示配置的拨号链接、时间和群二维码", async () => {
  const user = userEvent.setup();
  render(
    <SupportLinks
      contact={{
        phone: "12345",
        hours: "9–12",
        qr: "/group.png",
        group: "测试群"
      }}
    />
  );
  await user.click(screen.getByRole("button", { name: "联系客服" }));
  expect(await screen.findByRole("link", { name: "12345" })).toHaveAttribute(
    "href",
    "tel:12345"
  );
  expect(screen.getByRole("dialog")).toHaveTextContent("9–12");
  expect(screen.getByRole("img")).toHaveAttribute("src", "/group.png");
});
