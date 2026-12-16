import { JSDOM, VirtualConsole } from "jsdom";
import { afterEach, expect, it, vi } from "vitest";
import * as recovery from "@tsz/shared/recovery";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const opened: JSDOM[] = [];
afterEach(() => opened.splice(0).forEach(({ window }) => window.close()));

async function boot({ ready = true, path = "/lexicon-next" } = {}) {
  const virtualConsole = new VirtualConsole();
  const reload = vi.fn();
  virtualConsole.on("jsdomError", (error) => {
    if (error.message.includes("navigation")) reload();
  });
  const dom = new JSDOM(
    '<!doctype html><html lang="zh-Hans" data-interface-locale-ready><body></body></html>',
    {
      url: `https://example.test${path}`,
      runScripts: "outside-only",
      virtualConsole
    }
  );
  opened.push(dom);
  const { window } = dom;
  window.fetch = vi.fn(async () => Response.json({ release_id: "B" }));
  const confirm = vi.fn(() => false);
  window.confirm = confirm;
  window.eval(
    recovery.resourceRecoveryScript("A", ["/assets/"], {
      protection: "registered"
    })
  );
  await tick();
  if (ready) window.dispatchEvent(new window.Event("tsz:app-ready"));
  await tick();
  return { window, confirm, reload };
}

function input(window: DOMWindow) {
  const field = window.document.createElement("input");
  window.document.body.append(field);
  field.value = "example";
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
  return field;
}

type DOMWindow = JSDOM["window"];
const update = (window: DOMWindow) =>
  window.document.querySelector<HTMLButtonElement>(".tsz-recovery-action")!;
const message = (window: DOMWindow) =>
  window.document.querySelector(".tsz-recovery-body")?.textContent;

it("searching on a healthy page does not block updates", async () => {
  const { window, confirm, reload } = await boot();
  input(window);
  update(window).click();
  expect(confirm).not.toHaveBeenCalled();
  expect(reload).toHaveBeenCalledOnce();
});

it("saving real edits clears the banner and allows the next update", async () => {
  const { window, confirm, reload } = await boot();
  const state = recovery.getReloadProtection(window as unknown as Window);
  const first = Symbol("editor");
  const second = Symbol("editor");
  state.setState(first, "dirty");
  input(window);
  state.setState(second, "dirty");
  state.setState(first, "clean");
  expect(message(window)).toContain("保存当前修改");
  expect(
    window.dispatchEvent(new window.Event("beforeunload", { cancelable: true }))
  ).toBe(false);
  state.setState(second, "clean");
  expect(message(window)).toBe("刷新即可使用最新内容。");
  expect(
    window.dispatchEvent(new window.Event("beforeunload", { cancelable: true }))
  ).toBe(true);
  update(window).click();
  expect(confirm).not.toHaveBeenCalled();
  expect(reload).toHaveBeenCalledOnce();
});

it("unverified native confirmation cannot silently discard a draft on an error page", async () => {
  const { window, confirm } = await boot();
  const state = recovery.getReloadProtection(window as unknown as Window);
  const editor = Symbol("editor");
  state.setState(editor, "dirty");
  const goHome = vi.fn();
  state.requestNavigation(goHome, "retry");
  expect(confirm).toHaveBeenCalledOnce();
  expect(goHome).not.toHaveBeenCalled();
  expect(
    window.dispatchEvent(new window.Event("beforeunload", { cancelable: true }))
  ).toBe(false);
  confirm.mockReturnValue(true);
  state.requestNavigation(goHome, "retry");
  expect(goHome).toHaveBeenCalledOnce();
  expect(
    window.dispatchEvent(new window.Event("beforeunload", { cancelable: true }))
  ).toBe(false);
  state.setState(editor, "saving");
  state.requestNavigation(goHome, "retry");
  expect(goHome).toHaveBeenCalledOnce();
  expect(confirm).toHaveBeenCalledTimes(2);
});

it("startup input blocks automatic recovery until the form hands off or leaves", async () => {
  const { window, confirm, reload } = await boot({
    ready: false,
    path: "/login"
  });
  const field = input(window);
  window.dispatchEvent(new window.Event("tsz:resource-error"));
  await tick();
  expect(reload).not.toHaveBeenCalled();
  expect(window.sessionStorage.getItem("tsz:resource-reload")).toBeNull();
  update(window).click();
  expect(confirm).toHaveBeenCalledOnce();
  field.remove();
  window.history.replaceState(null, "", "/lexicon-next");
  window.dispatchEvent(new window.Event("tsz:app-ready"));
  update(window).click();
  expect(confirm).toHaveBeenCalledOnce();
  expect(reload).toHaveBeenCalledOnce();
});
