// The menu's Sound switch (W-57, W-38's `sound`, RFC-012, ADR-020): offered for
// a game whose `hello` declared `sound`, right after "This session"; the
// player's choice, on at first, flipped by a press that leaves the menu open
// and sends "audible now" (the choice, the page visible, no cover) to the game;
// the game's own button sets it only while the frame takes input (W-58). The
// game's report that its audio stayed blocked asks the player to tap the game,
// or, for a book game whose frame takes no press, replaces the switch with
// "Sound is unavailable in this browser", as does a document policy that
// refuses `autoplay` to a book game; `blocked: false` or the next `sound`
// clears the notice. Hidden while the game is granted the HUD (W-108).

import type {
  GameMountOptions,
  SessionRead,
} from "@intraverse/se-client-shell";
import { afterEach, describe, expect, it } from "vitest";

import { bookRead } from "./fixtures/autoplay-reads.ts";
import { MOUNT_SENDS } from "./fixtures/fake-mount.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { HELD } from "./fixtures/screen.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

/** A wired UI whose `sound` game mounted, recording each `sound` sent. */
const soundGame = async (
  read: SessionRead = snapshotRead("coinflip-idle"),
): Promise<
  Wired & {
    readonly sent: boolean[];
    readonly mounted: () => GameMountOptions;
  }
> => {
  const sent: boolean[] = [];
  let options: GameMountOptions | undefined;
  const ui = await wired(fake => {
    fake.reads.push(read);
    fake.setMount(given => {
      options = given;
      return {
        ok: true,
        gameOrigin: "https://game.example.net",
        gamePath: "/",
        ...MOUNT_SENDS,
        sound: on => sent.push(on),
        layout: () => {},
        settings: () => {},
      };
    });
  });
  const mounted = (): GameMountOptions => {
    if (options === undefined) throw new Error("not mounted");
    return options;
  };
  mounted().audible?.();
  mounted().onCapabilities?.(["sound"]);
  return { ...ui, sent, mounted };
};

const openMenu = (ui: Wired): HTMLElement => {
  ui.host.querySelector<HTMLButtonElement>(".se-menu-button")?.click();
  const menu = ui.host.querySelector<HTMLElement>(".se-menu .se-popover");
  if (menu === null) throw new Error("no menu");
  return menu;
};

const soundSwitch = (ui: Wired): HTMLButtonElement | null =>
  ui.host.querySelector<HTMLButtonElement>(".se-sound__switch");

const soundText = (ui: Wired): string =>
  ui.host.querySelector(".se-sound")?.textContent ?? "";

/** Sets the document's Permissions Policy answer for `autoplay`. */
const policy = (allows: boolean): void => {
  Object.defineProperty(document, "permissionsPolicy", {
    configurable: true,
    value: { allowsFeature: () => allows },
  });
};

afterEach(() => {
  Reflect.deleteProperty(document, "permissionsPolicy");
});

describe("the menu's Sound switch (W-57, RFC-012)", () => {
  it("is not offered for a game that did not declare sound", async () => {
    const ui = await soundGame();
    ui.mounted().onCapabilities?.(["turbo"]);
    openMenu(ui);
    expect(soundSwitch(ui)).toBeNull();
  });

  it("follows This session, on at first, a switch named Sound", async () => {
    const ui = await soundGame();
    openMenu(ui);
    const toggle = soundSwitch(ui);
    expect(toggle?.getAttribute("role")).toBe("switch");
    expect(toggle?.getAttribute("aria-checked")).toBe("true");
    expect(toggle?.textContent).toBe(m["sound.label"]);
    expect(
      toggle?.closest(".se-sound")?.previousElementSibling?.className,
    ).toBe("se-session");
  });

  it("flips the choice on a press, sends it, and leaves the menu open with the focus", async () => {
    const ui = await soundGame();
    const menu = openMenu(ui);
    soundSwitch(ui)?.focus();
    soundSwitch(ui)?.click();
    expect(ui.sent).toEqual([false]);
    expect(soundSwitch(ui)?.getAttribute("aria-checked")).toBe("false");
    expect(menu.hidden).toBe(false);
    expect(document.activeElement).toBe(soundSwitch(ui));
  });

  it("is not audible while the page is hidden, though the choice stays on", async () => {
    const ui = await soundGame();
    expect(ui.mounted().audible?.()).toBe(true);
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "visibilityState");
    expect(ui.sent).toEqual([false]);
    openMenu(ui);
    expect(soundSwitch(ui)?.getAttribute("aria-checked")).toBe("true");
  });

  it("refuses the game's own button while the frame is inert", async () => {
    const ui = await soundGame();
    expect(ui.mounted().onSound?.(false)).toBeUndefined();
  });

  it("takes the game's own button while the frame takes input", async () => {
    const ui = await soundGame();
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: snapshotVector("coinflip-active"),
        check: HELD,
      },
      "poll",
    );
    expect(ui.mounted().onSound?.(false)).toBe(false);
    openMenu(ui);
    expect(soundSwitch(ui)?.getAttribute("aria-checked")).toBe("false");
  });

  it("is hidden while the game is granted the HUD (W-108)", async () => {
    const ui = await soundGame();
    ui.app.hud({ toasts: "wrapper", dialogOpen: false });
    expect(soundSwitch(ui)).toBeNull();
  });
});

describe("the game's report of blocked audio (W-57, RFC-012 decision 10)", () => {
  it("asks for a tap under the switch of a game whose frame takes presses", async () => {
    const ui = await soundGame();
    ui.mounted().onSoundBlocked?.(true);
    openMenu(ui);
    expect(soundSwitch(ui)).not.toBeNull();
    expect(soundText(ui)).toContain(m["sound.blocked"]);
  });

  it("clears on the game's blocked: false", async () => {
    const ui = await soundGame();
    ui.mounted().onSoundBlocked?.(true);
    ui.mounted().onSoundBlocked?.(false);
    openMenu(ui);
    expect(soundText(ui)).not.toContain(m["sound.blocked"]);
  });

  it("clears when the Wrapper sends its next sound", async () => {
    const ui = await soundGame();
    ui.mounted().onSoundBlocked?.(true);
    openMenu(ui);
    soundSwitch(ui)?.click();
    expect(soundText(ui)).not.toContain(m["sound.blocked"]);
  });

  it("replaces a book game's switch with the unavailable line", async () => {
    const ui = await soundGame(bookRead());
    ui.mounted().onSoundBlocked?.(true);
    openMenu(ui);
    expect(soundSwitch(ui)).toBeNull();
    expect(soundText(ui)).toBe(m["sound.unavailable"]);
  });
});

describe("a document policy that refuses autoplay (RFC-012 Q1)", () => {
  it("makes a book game's sound unavailable", async () => {
    policy(false);
    const ui = await soundGame(bookRead());
    openMenu(ui);
    expect(soundSwitch(ui)).toBeNull();
    expect(soundText(ui)).toBe(m["sound.unavailable"]);
  });

  it("keeps a steps game's switch: a press in its frame unlocks it", async () => {
    policy(false);
    const ui = await soundGame();
    openMenu(ui);
    expect(soundSwitch(ui)).not.toBeNull();
  });

  it("keeps a book game's switch where the policy allows autoplay", async () => {
    policy(true);
    const ui = await soundGame(bookRead());
    openMenu(ui);
    expect(soundSwitch(ui)).not.toBeNull();
  });
});
