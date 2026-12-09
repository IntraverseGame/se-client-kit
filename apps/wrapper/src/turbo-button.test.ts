// T-70's Wrapper half, the bar's Turbo button (RFC-010, W-38, W-57): offered
// only for a game whose accepted `hello` declared `turbo`, beside the start
// control; a native toggle button named "Turbo" with `aria-pressed`, off at
// first; each press goes to the mounted game's `settings` at once and keeps
// the focus; the first settings are turbo off; it hides when the game turns
// incompatible; nothing is stored; and turbo never shortens autoplay's
// configured interval.

import { readFileSync } from "node:fs";

import type {
  GameMountOptions,
  PlaySettings,
} from "@intraverse/se-client-shell";
import { afterEach, describe, expect, it, vi } from "vitest";

import { environmentDocument } from "./fixtures/environment.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;
const AUTOPLAY = { counts: [10, 25], minIntervalMs: 2500 };

/** A wired UI whose game mounted, recording each `settings` sent to it. */
const mountedGame = async (
  name = "coinflip-idle",
  document?: Readonly<Record<string, unknown>>,
): Promise<
  Wired & {
    readonly sent: PlaySettings[];
    readonly mounted: () => GameMountOptions;
  }
> => {
  const sent: PlaySettings[] = [];
  let options: GameMountOptions | undefined;
  const ui = await wired(
    fake => {
      fake.reads.push(snapshotRead(name));
      fake.setMount(given => {
        options = given;
        return {
          ok: true,
          gameOrigin: "https://game.example.net",
          gamePath: "/",
          layout: () => {},
          settings: value => sent.push(value),
        };
      });
    },
    document === undefined ? {} : { document },
  );
  return {
    ...ui,
    sent,
    mounted: () => {
      if (options === undefined) throw new Error("not mounted");
      return options;
    },
  };
};

/** Whether the bar shows the Turbo button. */
const offered = (ui: Wired): boolean =>
  ui.host.querySelector(".se-bar .se-turbo") !== null;

/** The bar's Turbo button. */
const turboButton = (ui: Wired): HTMLButtonElement => {
  const found = ui.host.querySelector<HTMLButtonElement>(".se-bar .se-turbo");
  if (found === null) throw new Error("no turbo button");
  return found;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the bar's Turbo button (T-70, RFC-010)", () => {
  it("is not offered before the hello, or for a game without turbo", async () => {
    const ui = await mountedGame();
    expect(offered(ui)).toBe(false);
    ui.mounted().onCapabilities?.(["inset"]);
    expect(offered(ui)).toBe(false);
    ui.mounted().onCapabilities?.([]);
    expect(offered(ui)).toBe(false);
  });

  it("is a native toggle named Turbo beside the start control, off at first", async () => {
    const ui = await mountedGame();
    ui.mounted().onCapabilities?.(["turbo"]);
    const turbo = turboButton(ui);
    expect(turbo.type).toBe("button");
    expect(turbo.textContent).toBe(m["turbo.label"]);
    expect(turbo.getAttribute("aria-pressed")).toBe("false");
    expect(turbo.title).toBe(m["turbo.hint"]);
    expect(turbo.tabIndex).toBe(0);
    // In the start slot, before the start control: the next tab stop is it.
    const slot = turbo.closest(".se-start-slot");
    expect(slot).not.toBeNull();
    const start = ui.host.querySelector(".se-start-slot .se-start");
    expect(start).not.toBeNull();
    expect(
      turbo.compareDocumentPosition(start as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("starts the game with turbo off", async () => {
    const ui = await mountedGame();
    expect(ui.mounted().playSettings?.()).toEqual({ turbo: false });
  });

  it("sends every press to the game at once, and keeps the focus", async () => {
    const ui = await mountedGame();
    ui.mounted().onCapabilities?.(["inset", "turbo"]);
    const turbo = turboButton(ui);
    turbo.focus();
    turbo.click();
    expect(turbo.getAttribute("aria-pressed")).toBe("true");
    expect(document.activeElement).toBe(turbo);
    turbo.click();
    turbo.click();
    expect(ui.sent).toEqual([
      { turbo: true },
      { turbo: false },
      { turbo: true },
    ]);
    expect(turboButton(ui)).toBe(turbo);
    expect(document.activeElement).toBe(turbo);
    expect(ui.mounted().playSettings?.()).toEqual({ turbo: true });
  });

  it("hides once the game is incompatible, and sends nothing", async () => {
    const ui = await mountedGame();
    ui.mounted().onCapabilities?.(["turbo"]);
    expect(offered(ui)).toBe(true);
    ui.mounted().onIncompatible();
    expect(offered(ui)).toBe(false);
    expect(ui.sent).toEqual([]);
  });

  it("leaves while a blocking state shows, sends nothing, and comes back as it was", async () => {
    const ui = await mountedGame("coinflip-active");
    ui.mounted().onCapabilities?.(["turbo"]);
    turboButton(ui).click();
    expect(ui.sent).toEqual([{ turbo: true }]);
    ui.app.block("out-of-sync");
    expect(offered(ui)).toBe(false);
    // The round ends: the round's blocking state lifts (W-19).
    ui.app.accept(snapshotRead("coinflip-won"), "poll");
    expect(ui.app.state().blocking).toBeUndefined();
    expect(offered(ui)).toBe(true);
    expect(turboButton(ui).getAttribute("aria-pressed")).toBe("true");
    // A final state: it leaves for good.
    ui.app.block("other-tab");
    expect(offered(ui)).toBe(false);
    expect(ui.sent).toEqual([{ turbo: true }]);
  });

  it("stores nothing", async () => {
    const write = vi.spyOn(Storage.prototype, "setItem");
    const ui = await mountedGame();
    ui.mounted().onCapabilities?.(["turbo"]);
    turboButton(ui).click();
    expect(ui.sent).toEqual([{ turbo: true }]);
    expect(write).not.toHaveBeenCalled();
    expect(document.cookie).toBe("");
  });

  it("never shortens autoplay's configured interval", async () => {
    const ui = await mountedGame(
      "book-lifecycle-idle",
      environmentDocument({ autoplay: AUTOPLAY }),
    );
    ui.mounted().onCapabilities?.(["turbo"]);
    turboButton(ui).click();
    ui.host.querySelector<HTMLButtonElement>(".se-autoplay")?.click();
    ui.host.querySelector<HTMLButtonElement>(".se-count")?.click();
    expect(ui.fake.autoplays.map(request => request.minIntervalMs)).toEqual([
      AUTOPLAY.minIntervalMs,
    ]);
  });
});

describe("the Turbo button under 40rem (T-70, RFC-010)", () => {
  const stylesheet = readFileSync(`${import.meta.dirname}/styles.css`, "utf8");

  it("is a bolt hidden from assistive technology, its name the label Turbo", async () => {
    const ui = await mountedGame();
    ui.mounted().onCapabilities?.(["turbo"]);
    const turbo = turboButton(ui);
    const bolt = turbo.querySelector("svg");
    expect(bolt?.getAttribute("aria-hidden")).toBe("true");
    expect(bolt?.getAttribute("focusable")).toBe("false");
    expect(turbo.querySelector(".se-turbo__label")?.textContent).toBe(
      m["turbo.label"],
    );
    // Named by its text alone: no `aria-label`, and the bolt adds no text.
    expect(turbo.hasAttribute("aria-label")).toBe(false);
    expect(turbo.textContent).toBe("Turbo");
  });

  it("is a 2.75rem square with its label clipped, and the label returns from 40rem", () => {
    const rule = (selector: string, from = 0): string => {
      const start = stylesheet.indexOf(`${selector} {`, from);
      return stylesheet.slice(start, stylesheet.indexOf("}", start));
    };
    expect(rule(".se-turbo")).toMatch(/width: var\(--se-row\);/u);
    expect(rule(".se-turbo")).toMatch(/height: var\(--se-row\);/u);
    expect(rule(".se-turbo__label")).toMatch(/clip-path: inset\(50%\);/u);
    const wide = stylesheet.indexOf("@media (width >= 40rem) {\n  .se-turbo {");
    expect(wide).toBeGreaterThan(-1);
    expect(rule("  .se-turbo", wide)).toMatch(/width: var\(--se-turbo-w\);/u);
    expect(rule("  .se-turbo__label", wide)).toMatch(/clip-path: none;/u);
    expect(rule("  .se-turbo .se-glyph", wide)).toMatch(/display: none;/u);
  });
});
