// T-70's Wrapper half, the bar's Turbo switch (RFC-010, W-38, W-57): offered
// only for a game whose accepted `hello` declared `turbo`, beside the start
// control; a native button with `role="switch"` named "Turbo" with
// `aria-checked`, off at first; each press goes to the mounted game's
// `settings` at once and keeps the focus; the first settings are turbo off; it
// hides when the game turns incompatible; nothing is stored; and turbo never
// shortens autoplay's policy interval.

import { readFileSync } from "node:fs";

import type {
  GameMountOptions,
  PlaySettings,
  SessionRead,
} from "@intraverse/se-client-shell";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTOPLAY_POLICY, bookRead } from "./fixtures/autoplay-reads.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

/** A wired UI whose game mounted, recording each `settings` sent to it. */
const mountedGame = async (
  read: SessionRead = snapshotRead("coinflip-idle"),
): Promise<
  Wired & {
    readonly sent: PlaySettings[];
    readonly mounted: () => GameMountOptions;
  }
> => {
  const sent: PlaySettings[] = [];
  let options: GameMountOptions | undefined;
  const ui = await wired(fake => {
    fake.reads.push(read);
    fake.setMount(given => {
      options = given;
      return {
        ok: true,
        gameOrigin: "https://game.example.net",
        gamePath: "/",
        layout: () => {},
        settings: value => sent.push(value),
        sound: () => {},
        answerSound: () => {},
      };
    });
  });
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
    expect(turbo.getAttribute("role")).toBe("switch");
    expect(turbo.querySelector(".se-turbo__label")?.textContent).toBe(
      m["turbo.label"],
    );
    expect(turbo.getAttribute("aria-checked")).toBe("false");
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
    expect(turbo.getAttribute("aria-checked")).toBe("true");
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
    const ui = await mountedGame(snapshotRead("coinflip-active"));
    ui.mounted().onCapabilities?.(["turbo"]);
    turboButton(ui).click();
    expect(ui.sent).toEqual([{ turbo: true }]);
    ui.app.block("out-of-sync");
    expect(offered(ui)).toBe(false);
    // The round ends: the round's blocking state lifts (W-19).
    ui.app.accept(snapshotRead("coinflip-won"), "poll");
    expect(ui.app.state().blocking).toBeUndefined();
    expect(offered(ui)).toBe(true);
    expect(turboButton(ui).getAttribute("aria-checked")).toBe("true");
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
    const ui = await mountedGame(bookRead());
    ui.mounted().onCapabilities?.(["turbo"]);
    turboButton(ui).click();
    ui.host.querySelector<HTMLButtonElement>(".se-autoplay")?.click();
    ui.host.querySelector<HTMLButtonElement>(".se-count")?.click();
    expect(ui.fake.autoplays.map(request => request.minIntervalMs)).toEqual([
      AUTOPLAY_POLICY.minIntervalMs,
    ]);
  });
});

describe("the Turbo switch's look (T-70, RFC-010)", () => {
  const stylesheet = readFileSync(`${import.meta.dirname}/styles.css`, "utf8");
  const rule = (selector: string, from = 0): string => {
    const start = stylesheet.indexOf(`${selector} {`, from);
    return stylesheet.slice(start, stylesheet.indexOf("}", start));
  };

  it("is a bolt, the label Turbo, and a switch's track, its name the label alone", async () => {
    const ui = await mountedGame();
    ui.mounted().onCapabilities?.(["turbo"]);
    const turbo = turboButton(ui);
    const bolt = turbo.querySelector("svg");
    expect(bolt?.getAttribute("aria-hidden")).toBe("true");
    expect(bolt?.getAttribute("focusable")).toBe("false");
    expect(turbo.querySelector(".se-turbo__label")?.textContent).toBe(
      m["turbo.label"],
    );
    const track = turbo.querySelector(".se-switch-track");
    expect(track?.getAttribute("aria-hidden")).toBe("true");
    expect(track?.querySelector(".se-switch-thumb")).not.toBeNull();
    expect(turbo.hasAttribute("aria-label")).toBe(false);
    // The text a name is computed from: the button without its hidden parts.
    const nameText = (): string | null => {
      const named = turbo.cloneNode(true) as HTMLElement;
      for (const hidden of named.querySelectorAll('[aria-hidden="true"]')) {
        hidden.remove();
      }
      return named.textContent;
    };
    expect(nameText()).toBe("Turbo");
    turbo.click();
    expect(turbo.getAttribute("aria-checked")).toBe("true");
    expect(nameText()).toBe("Turbo");
  });

  // The default bar's pills and the vertical controller share one Turbo look
  // (W-57 and W-104): the two-speed switch,
  // no bolt, no word, no box of its own; the track's thumb is the chosen
  // half. The rules read here are that shared block and the pills' size.
  const flat = stylesheet.replaceAll("\r\n", "\n");
  // The stylesheet on one line, so a selector reads the same however wrapped.
  const oneLine = flat.replaceAll(/\s+/gu, " ");
  const shared = (part: string): string => {
    const scope =
      ':is(.se-main[data-controller="vertical"], .se-main > .se-bar[data-pills])';
    const start = oneLine.indexOf(`${scope} ${part} {`);
    return start === -1
      ? ""
      : oneLine.slice(start, oneLine.indexOf("}", start));
  };

  it("in the pills, is the vertical controller's two-speed switch: no bolt, no word, no box of its own", () => {
    expect(shared(".se-turbo")).toMatch(/border: 0;/u);
    expect(shared(".se-turbo")).toMatch(/background: transparent;/u);
    expect(shared(".se-turbo .se-glyph")).toMatch(/display: none;/u);
    // Its word is for assistive technology only: the name stays "Turbo".
    expect(shared(".se-turbo__label")).toMatch(/clip-path: inset\(50%\);/u);
    // The two speeds' marks, one chevron and two, side by side on the track.
    expect(shared(".se-turbo .se-switch-track")).toMatch(
      /grid-template-columns: 1fr 1fr;/u,
    );
    expect(shared(".se-turbo .se-switch-track::before")).toMatch(
      /clip-path: var\(--se-mark-normal\);/u,
    );
    expect(shared(".se-turbo .se-switch-track::after")).toMatch(
      /clip-path: var\(--se-mark-fast\);/u,
    );
  });

  it("in the pills, moves the thumb to the fast half when on, and says the chosen speed in words for a moment", () => {
    expect(flat).toMatch(
      /\.se-turbo\[aria-checked="true"\]\s+\.se-switch-thumb \{\s+inset-inline-start: 50%;/u,
    );
    expect(flat).toMatch(
      /\.se-turbo\[data-toggled\]\s+\.se-switch-thumb::after \{[^}]*content: attr\(data-word\);[^}]*animation: se-speed-normal 1\.4s;/u,
    );
    // Never the start control's paper fill.
    expect(flat).not.toMatch(
      /\.se-turbo[^{]*\{[^}]*background: var\(--se-accent/u,
    );
  });

  it("in the pills, is a control's height and 5.5rem wide, the marks in a row", () => {
    const pills = rule(".se-main > .se-bar[data-pills] .se-turbo");
    expect(pills).toMatch(/flex-direction: row;/u);
    expect(pills).toMatch(/width: 5\.5rem;/u);
    expect(pills).toMatch(/height: var\(--ds-control-h\);/u);
  });

  it("keeps a switch's track ringed off and filled on, for the free-bet switch", () => {
    // Off, a ring keeps the track 3:1 against the control (WCAG 1.4.11).
    expect(flat.slice(flat.indexOf("\n.se-switch-track {"))).toMatch(
      /^[^}]*box-shadow: inset 0 0 0 var\(--ds-hairline\) var\(--se-muted\);/u,
    );
    expect(
      flat.slice(flat.indexOf('\n[aria-checked="true"] > .se-switch-track {')),
    ).toMatch(/^[^}]*background: var\(--se-muted\);/u);
  });

  it("keeps the start control one width beside it in the pills, from 40rem", () => {
    expect(flat).toMatch(/--se-pill-start-w: 9\.5rem;/u);
    expect(flat).toMatch(
      /@media \(width >= 40rem\) \{[\s\S]*?\.se-main > \.se-bar\[data-pills\] \.se-controls \{\s+flex: none;\s+width: var\(--se-pill-start-w\);/u,
    );
  });
});
