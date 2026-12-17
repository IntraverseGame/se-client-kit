// What the slice 0 specs (t95-*.spec.ts) drive the pages with: where the
// buttons are, which consumer each engine has, and the page-opening and
// reading helpers.

import { expect, type Frame, type Page } from "@playwright/test";

import { ALL_ALLOW, OPERATOR, WRAPPER } from "./activation-signal-pages.ts";

/** Fixed layout (page coordinates), so no locator is needed to aim input. */
export const GAME_BUTTON = { x: 120, y: 120 } as const;
export const WRAPPER_BUTTON = { x: 60, y: 30 } as const;

/** The consumer each engine has; Firefox has none. */
export const CONSUMER = {
  chromium: "payment",
  firefox: null,
  webkit: "share",
} as const;

export type Input = "mouse" | "touch";
export type Engine = keyof typeof CONSUMER;
export type Consumer = "payment" | "share";
export type Topology = "flat" | "nested-noallow" | "nested-allow";
export type Transition = [at: number, active: boolean, been: boolean];

export type Setup = {
  readonly topology?: Topology;
  /** The game frame's `allow`. */
  readonly ga?: string;
  /** The Wrapper's page parameters. */
  readonly wrapper?: Record<string, string>;
  /** The game page's parameters. */
  readonly game?: Record<string, string>;
};

/**
 * Loads the pages and returns when all are loaded. Sends no script to any
 * frame.
 */
export const open = async (page: Page, s: Setup = {}): Promise<void> => {
  const wrapperSearch = `?${new URLSearchParams({
    ga: s.ga ?? "",
    gq: new URLSearchParams(s.game).toString(),
    ...s.wrapper,
  }).toString()}`;
  const topology = s.topology ?? "flat";
  if (topology === "flat") {
    await page.goto(`${WRAPPER}/${wrapperSearch}`);
  } else {
    const wa = topology === "nested-allow" ? ALL_ALLOW : "";
    await page.goto(
      `${OPERATOR}/?${new URLSearchParams({ wa, ws: wrapperSearch }).toString()}`,
    );
  }
  await expect
    .poll(() => page.frames().filter(f => f.url() !== "about:blank").length)
    .toBe(topology === "flat" ? 2 : 3);
  await page.waitForLoadState("load");
  await page.waitForTimeout(300);
};

export const frameOf = (page: Page, origin: string): Frame => {
  const f = page.frames().find(x => x.url().startsWith(origin));
  if (f === undefined) throw new Error(`no frame at ${origin}`);
  return f;
};

/** A real, trusted press, mouse or touch, at fixed page coordinates. */
export const press = async (
  page: Page,
  at: { x: number; y: number },
  input: Input,
): Promise<void> => {
  if (input === "touch") await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
};

/** Reads one page value (the one read after a measurement). */
export const read = async <T>(frame: Frame, expression: string): Promise<T> =>
  (await frame.evaluate(expression)) as T;

/** The keys of the keyboard specs, by what Playwright calls them. */
export const SPACE = " ";

/**
 * A setup whose game frame holds the keyboard focus on its button once
 * `focusGame` has run. Chromium and Firefox take it from a message of the
 * Wrapper; WebKit refuses a script that moves focus into the frame, so it takes
 * a real Tab (see `focusGame`).
 */
export const keyboardSetup = (browserName: string, s: Setup = {}): Setup => ({
  ...s,
  wrapper: {
    ...s.wrapper,
    ...(browserName === "webkit" ? {} : { focusgame: "1" }),
  },
});

/**
 * Puts the keyboard focus on the game's button without leaving an activation
 * behind. WebKit: a Tab activates, so wait the window (about 5 s) out.
 */
export const focusGame = async (
  page: Page,
  browserName: string,
): Promise<void> => {
  if (browserName === "webkit") {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(6000);
  } else {
    await page.waitForTimeout(400);
  }
};

/**
 * A key held down: the first `keydown`, then `repeats` more with no `keyup`
 * between, `every` ms apart (Playwright sets `repeat` on a `keydown` of a key
 * that is already down), then the `keyup`.
 */
export const hold = async (
  page: Page,
  key: string,
  repeats: number,
  every: number,
): Promise<void> => {
  await page.keyboard.down(key);
  for (let i = 0; i < repeats; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- real key repeats, in order
    await page.waitForTimeout(every);
    // oxlint-disable-next-line no-await-in-loop -- real key repeats, in order
    await page.keyboard.down(key);
  }
  await page.keyboard.up(key);
};

/** What the game saw of its keys: [key, repeat, at, isTrusted, focused id]. */
export type GameKey = [string, boolean, number, boolean, string];

export type Consume = {
  at: number;
  sync: string;
  settled?: string;
  settledAt?: number;
};

export type Sim = {
  accepted: Record<string, number>;
  rejected: Record<string, number>;
  latency: Record<string, number>;
  selfCheck: boolean[];
};

export type Report = {
  exists: boolean;
  sync: string;
  activeBefore: boolean;
  activeAfterSync: boolean;
  settled?: string;
};

export const sum = (o: Record<string, number>): number =>
  Object.values(o).reduce((a, b) => a + b, 0);

export const engineOf = (name: string): Engine => name as Engine;

/** The engine's consumer, or null where it has none (Firefox). */
export const consumerOf = (browserName: string): Consumer | null =>
  CONSUMER[engineOf(browserName)];

/** A Wrapper that checks then consumes with `sim`, and a game that loops starts. */
export const simSetup = (sim: string, topology: Topology = "flat"): Setup => ({
  topology,
  ga: "payment; web-share",
  wrapper: { sim },
  game: { loop: "250" },
});
