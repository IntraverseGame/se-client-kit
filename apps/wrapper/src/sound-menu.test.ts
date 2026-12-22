// T-99's Wrapper half (W-38, W-57, ADR-020): the menu's Sound switch, only for
// a game whose accepted `hello` declared `sound`, right after "This session",
// on at first and kept in memory only; the game is told it may sound while the
// switch is on and the page is visible; a cover changes nothing; a request of
// the game's own button counts only while the frame takes input and is always
// answered; the frame gets `allow="autoplay"`.

import type { GameMountOptions } from "@intraverse/se-client-shell";
import { afterEach, describe, expect, it, vi } from "vitest";

import { snapshotRead } from "./fixtures/fake-session.ts";
import { wired } from "./fixtures/wired.ts";

const mountedGame = async (read = snapshotRead("coinflip-idle")) => {
  const sound = vi.fn<(on: boolean) => void>();
  const answerSound = vi.fn<(on: boolean) => void>();
  let mount: GameMountOptions | undefined;
  const ui = await wired(fake => {
    fake.reads.push(read);
    fake.setMount(options => {
      mount = options;
      return {
        ok: true,
        gameOrigin: "https://game.example.net",
        gamePath: "/",
        layout: () => {},
        settings: () => {},
        sound,
        answerSound,
      };
    });
  });
  if (mount === undefined) throw new Error("game did not mount");
  const openMenu = (): void => {
    ui.host.querySelector<HTMLButtonElement>(".se-menu-button")?.click();
  };
  const switchOf = (): HTMLButtonElement | null =>
    ui.host.querySelector<HTMLButtonElement>(".se-sound");
  return { ...ui, mount, sound, answerSound, openMenu, switchOf };
};

const required = (found: HTMLButtonElement | null): HTMLButtonElement => {
  if (found === null) throw new Error("no Sound switch");
  return found;
};

const visibility = (): ((state: DocumentVisibilityState) => void) => {
  const spy = vi.spyOn(document, "visibilityState", "get");
  spy.mockReturnValue("visible");
  return state => {
    spy.mockReturnValue(state);
    document.dispatchEvent(new Event("visibilitychange"));
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the menu's Sound switch (T-99, ADR-020)", () => {
  it("is offered only to a compatible game that declared sound", async () => {
    const ui = await mountedGame();
    ui.openMenu();
    expect(ui.switchOf()).toBeNull();
    ui.mount.onCapabilities?.(["turbo"]);
    expect(ui.switchOf()).toBeNull();
    ui.mount.onCapabilities?.(["turbo", "sound"]);
    ui.openMenu();
    ui.openMenu();
    const control = required(ui.switchOf());
    expect(control.getAttribute("role")).toBe("switch");
    expect(control.getAttribute("aria-checked")).toBe("true");
    expect(control.textContent).toContain("Sound");
    ui.mount.onIncompatible();
    ui.openMenu();
    ui.openMenu();
    expect(ui.switchOf()).toBeNull();
  });

  it("sits right after This session", async () => {
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    ui.openMenu();
    const session = ui.host.querySelector(".se-session");
    expect(session?.nextElementSibling).toBe(required(ui.switchOf()));
  });

  it("starts the game on, sends each press, keeps the focus, and stores nothing", async () => {
    const write = vi.spyOn(Storage.prototype, "setItem");
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    expect(ui.mount.soundEnabled?.()).toBe(true);
    ui.openMenu();
    const control = required(ui.switchOf());
    control.focus();
    control.click();
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(document.activeElement).toBe(control);
    control.click();
    expect(ui.sound.mock.calls).toEqual([[false], [true]]);
    expect(write).not.toHaveBeenCalled();
  });

  it("tells the game it may not sound when the page loads hidden", async () => {
    const show = visibility();
    show("hidden");
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    expect(ui.mount.soundEnabled?.()).toBe(false);
    show("visible");
    expect(ui.sound).toHaveBeenLastCalledWith(true);
  });

  it("is off for the game while the page is hidden, and keeps the player's choice", async () => {
    const show = visibility();
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    ui.openMenu();
    const control = required(ui.switchOf());
    show("hidden");
    expect(ui.sound).toHaveBeenLastCalledWith(false);
    expect(control.getAttribute("aria-checked")).toBe("true");
    show("visible");
    expect(ui.sound).toHaveBeenLastCalledWith(true);
    control.click();
    show("hidden");
    show("visible");
    expect(ui.mount.soundEnabled?.()).toBe(false);
  });

  it("changes nothing for the game when a cover shows", async () => {
    const ui = await mountedGame(snapshotRead("coinflip-active"));
    ui.mount.onCapabilities?.(["sound"]);
    ui.app.block("out-of-sync");
    expect(ui.sound).not.toHaveBeenCalled();
    expect(ui.mount.soundEnabled?.()).toBe(true);
  });

  it("delegates autoplay to the frame", async () => {
    const ui = await mountedGame();
    expect(ui.host.querySelector("iframe")?.getAttribute("allow")).toBe(
      "autoplay",
    );
  });
});

describe("the game's own sound button (T-99, ADR-020)", () => {
  it("is refused while the frame is inert, and gets no answer", async () => {
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    expect(ui.host.querySelector("iframe")?.hasAttribute("inert")).toBe(true);
    ui.mount.onSoundRequest?.(false);
    expect(ui.answerSound).not.toHaveBeenCalled();
    expect(ui.mount.soundEnabled?.()).toBe(true);
  });

  it("sets the switch while the frame takes input, and is always answered", async () => {
    const show = visibility();
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    // The idle frame is inert; each update of the view sets it so again.
    const ask = (on: boolean): void => {
      ui.host.querySelector("iframe")?.toggleAttribute("inert", false);
      ui.mount.onSoundRequest?.(on);
    };
    ask(false);
    expect(ui.answerSound).toHaveBeenLastCalledWith(false);
    ask(false);
    expect(ui.answerSound).toHaveBeenCalledTimes(2);
    show("hidden");
    ask(true);
    expect(ui.answerSound).toHaveBeenLastCalledWith(false);
    show("visible");
    expect(ui.sound).toHaveBeenLastCalledWith(true);
    ui.openMenu();
    expect(required(ui.switchOf()).getAttribute("aria-checked")).toBe("true");
    // A request away from the default shows in the menu too.
    ask(false);
    ui.openMenu();
    ui.openMenu();
    expect(required(ui.switchOf()).getAttribute("aria-checked")).toBe("false");
  });

  it("updates an open switch, so the player's next press mutes", async () => {
    const ui = await mountedGame();
    ui.mount.onCapabilities?.(["sound"]);
    ui.openMenu();
    ui.host.querySelector("iframe")?.toggleAttribute("inert", false);
    ui.mount.onSoundRequest?.(false);
    const control = required(ui.switchOf());
    expect(control.getAttribute("aria-checked")).toBe("false");
    control.click();
    expect(ui.sound).toHaveBeenLastCalledWith(true);
    expect(required(ui.switchOf()).getAttribute("aria-checked")).toBe("true");
  });
});
