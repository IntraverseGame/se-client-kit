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

  it("uses the neutral control colours, a lighter border and a filled track when on, never the start's paper fill", () => {
    expect(rule(".se-turbo")).toMatch(/background: var\(--se-control\);/u);
    expect(rule(".se-turbo")).toMatch(
      /border: var\(--ds-hairline\) solid var\(--se-line\);/u,
    );
    expect(rule(".se-turbo")).toMatch(/color: var\(--se-muted\);/u);
    expect(rule('.se-turbo[aria-checked="true"]')).toMatch(
      /border-color: var\(--se-muted\);/u,
    );
    // Off, a ring keeps the track 3:1 against the control (WCAG 1.4.11).
    expect(rule("\n.se-switch-track")).toMatch(
      /box-shadow: inset 0 0 0 var\(--ds-hairline\) var\(--se-muted\);/u,
    );
    // On, the thumb moves along a filled track: a position, not only a colour.
    expect(rule('[aria-checked="true"] > .se-switch-track')).toMatch(
      /background: var\(--se-muted\);/u,
    );
    expect(
      rule('[aria-checked="true"] > .se-switch-track .se-switch-thumb'),
    ).toMatch(/transform: translateX\(0\.75rem\);/u);
    expect(stylesheet).not.toMatch(
      /\.se-turbo[^{]*\{[^}]*background: var\(--se-accent/u,
    );
  });

  it("is a 2.75rem square where the row is tight, and shows its label from 50rem to 62rem and from 70rem", () => {
    expect(stylesheet).toMatch(/--se-turbo-w: 2\.75rem;/u);
    expect(rule(".se-turbo")).toMatch(/width: var\(--se-turbo-w\);/u);
    expect(rule(".se-turbo")).toMatch(/height: var\(--ds-control-h\);/u);
    expect(rule(".se-turbo__label")).toMatch(/clip-path: inset\(50%\);/u);
    const wide = stylesheet.indexOf(
      "@media (50rem <= width < 62rem), (width >= 70rem) {\n  .se-bar {\n    --se-turbo-w: 7.75rem;",
    );
    expect(wide).toBeGreaterThan(-1);
    expect(rule("  .se-turbo__label", wide)).toMatch(/clip-path: none;/u);
    // The bolt and the track are never hidden in the bar. The vertical
    // controller's Turbo is the switch alone, with no bolt (decided by the
    // human, 2026-12-18, W-104): there the track is never hidden.
    const column = stylesheet.indexOf("The vertical controller (W-104)");
    expect(column).toBeGreaterThan(-1);
    expect(stylesheet.slice(0, column)).not.toMatch(
      /\.se-turbo \.se-(glyph|switch-track) \{[^}]*display: none/u,
    );
    expect(stylesheet.slice(column)).not.toMatch(
      /\.se-turbo \.se-switch-track \{[^}]*display: none/u,
    );
  });

  it("widens the start slot for it only from 50rem: under it, the square comes out of the start control", () => {
    const widening = [
      ...stylesheet.matchAll(/\.se-start-slot:has\(\.se-turbo\) \{/gu),
    ].map(match => match.index);
    expect(widening.length).toBeGreaterThan(0);
    for (const at of widening) {
      const block = stylesheet.lastIndexOf("@media", at);
      expect(stylesheet.slice(block, at)).toMatch(
        /^@media \((?:width >= 62rem|50rem <= width < 62rem)\) \{/u,
      );
    }
  });

  it("narrows the start control's padding beside it under 50rem, and lets its label wrap", () => {
    const narrow = stylesheet.indexOf(
      "@media (width < 50rem) {\n  .se-start-slot:has(.se-turbo) .se-start {",
    );
    expect(narrow).toBeGreaterThan(-1);
    const beside = rule("  .se-start-slot:has(.se-turbo) .se-start", narrow);
    expect(beside).toMatch(/padding-inline: var\(--ds-space-3\);/u);
    expect(beside).toMatch(/flex-wrap: wrap;/u);
    expect(beside).toMatch(/align-content: center;/u);
    // From 40rem, where the control is narrowest, a smaller label.
    const from40 = stylesheet.indexOf(
      "@media (width >= 40rem) and (width < 50rem) {\n  .se-start-slot:has(.se-turbo) .se-start {",
    );
    expect(from40).toBeGreaterThan(narrow);
    const narrowest = rule("  .se-start-slot:has(.se-turbo) .se-start", from40);
    expect(narrowest).toMatch(/padding-inline: var\(--ds-space-2\);/u);
    expect(narrowest).toMatch(/font-size: var\(--ds-text-md\);/u);
  });
});
