// T-96's harness (W-104 to W-112, RFC-013): a session whose redeem answer
// holds the HUD grant (`redeemGranting`), the messages both ways between the
// real Wrapper and its game recorded where each lands, and the suite's test
// game (pages/hud-game.html) served at D in place of the reference game when
// a test needs a game the SDK would not be: one that holds its
// `controlsAck`, says `hello` late, sends a second `start` from one press, or
// starts on the test's cue with no press at all.
//
// W-106 reads `navigator.userActivation`, and Playwright's own `evaluate`,
// `waitForFunction`, and locator calls grant the frame they run in user
// activation (t95-activation-signal.spec.ts, all three engines). So the
// records are read only once a measurement is over, and between a press and
// what it is measured against a test sends real input only (the mouse, the
// keyboard, the touchscreen, the cue) and waits with `waitForTimeout`.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  expect,
  type BrowserContext,
  type Frame,
  type Page,
} from "@playwright/test";

import { GAME_ORIGIN, TEST_PAGES, WRAPPER_ORIGIN } from "./origins.ts";

export type Message = Readonly<Record<string, unknown>> & {
  readonly type: string;
};

/** The global each side keeps its records in. */
const KEPT = "__seT96";

// Runs in every document; records only in the Wrapper's page (what the game
// sent) and in the game's frame (what the Wrapper sent), before their code.
const record = ({
  gameOrigin,
  wrapperOrigin,
  kept,
}: {
  readonly gameOrigin: string;
  readonly wrapperOrigin: string;
  readonly kept: string;
}): void => {
  const top = window.parent === window;
  const from =
    location.origin === wrapperOrigin && top
      ? gameOrigin
      : location.origin === gameOrigin && !top
        ? wrapperOrigin
        : undefined;
  if (from === undefined) return;
  const messages: unknown[] = [];
  Object.defineProperty(window, kept, { value: messages });
  window.addEventListener(
    "message",
    event => {
      if (event.origin === from) messages.push(event.data);
    },
    true,
  );
};

/** Records the messages both ways in every page of `context`. */
export const recordMessages = async (
  context: BrowserContext,
): Promise<void> => {
  await context.addInitScript(record, {
    gameOrigin: GAME_ORIGIN,
    wrapperOrigin: WRAPPER_ORIGIN,
    kept: KEPT,
  });
};

/** The game's frame, once mounted. */
export const gameFrameOf = async (page: Page): Promise<Frame> => {
  const find = (): Frame | undefined =>
    page
      .frames()
      .find(candidate => candidate.url().startsWith(`${GAME_ORIGIN}/`));
  await expect.poll(() => find() !== undefined).toBe(true);
  const frame = find();
  if (frame === undefined) throw new Error("the game frame is gone");
  return frame;
};

const kept = (where: Page | Frame): Promise<readonly Message[]> =>
  where.evaluate(
    name =>
      (globalThis as unknown as Record<string, readonly Message[]>)[name] ?? [],
    KEPT,
  );

/** Every message the game sent the Wrapper, in order. Grants activation. */
export const fromGame = (page: Page): Promise<readonly Message[]> => kept(page);

/** Every message the Wrapper sent the game, in order. Grants activation. */
export const toGame = async (page: Page): Promise<readonly Message[]> =>
  kept(await gameFrameOf(page));

/** The messages of `type`. */
export const ofType = (
  messages: readonly Message[],
  type: string,
): readonly Message[] => messages.filter(message => message.type === type);

/** The answer (`ok`, or `reject` with its reason) to each command, by id. */
export const answers = (
  messages: readonly Message[],
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    messages
      .filter(message => message.type === "ok" || message.type === "reject")
      .map(message => [
        String(message["id"]),
        message.type === "ok" ? "ok" : String(message["reason"]),
      ]),
  );

/** Every key, at any depth, of `value`. */
export const keysOf = (value: unknown): readonly string[] => {
  if (typeof value !== "object" || value === null) return [];
  const keys: string[] = [];
  for (const [key, inner] of Object.entries(value)) {
    if (!Array.isArray(value)) keys.push(key);
    keys.push(...keysOf(inner));
  }
  return keys;
};

/** What the test game says and does (pages/hud-game.html). */
export type HudGame = {
  readonly capabilities: readonly string[];
  /** The `hello`'s `controls`, or `null` for none. */
  readonly controls: {
    readonly toasts: "game" | "wrapper";
    readonly sdk?: { readonly name: string; readonly version: string };
  } | null;
  /** `auto`: at once; `cue`: each time the cue says `ack`. */
  readonly ack: "auto" | "cue";
  /**
   * Whether a press of its Bet sends a second `start` 600 ms after the first's
   * answer.
   */
  readonly again: boolean;
  /**
   * Whether it polls the cue: a `start` on `start`, its `hello` on `hello`, a
   * `controlsAck` on `ack`.
   */
  readonly cue: boolean;
  /** Whether it says `hello` only once the cue says so. */
  readonly helloOnCue: boolean;
};

export const GRANTED_GAME: HudGame = {
  capabilities: ["reveal", "controls"],
  controls: { toasts: "wrapper" },
  ack: "auto",
  again: false,
  cue: false,
  helloOnCue: false,
};

/** The cue the test game polls every 50 ms (pages/hud-game.html). */
export type Cue = { value: "idle" | "start" | "hello" | "ack" };

/**
 * Serves the test game at D's root in place of the reference game (a later
 * route wins), configured by `game`, and its cue.
 */
export const serveHudGame = async (
  context: BrowserContext,
  game: HudGame,
): Promise<Cue> => {
  const cue: Cue = { value: "idle" };
  const page = await readFile(join(TEST_PAGES, "hud-game.html"));
  await context.addInitScript(
    ({ origin, config }) => {
      if (location.origin === origin) {
        Object.defineProperty(window, "hudGame", { value: config });
      }
    },
    { origin: GAME_ORIGIN, config: { ...game, parent: WRAPPER_ORIGIN } },
  );
  await context.route(
    url => url.origin === GAME_ORIGIN && url.pathname === "/",
    route =>
      route.fulfill({ status: 200, contentType: "text/html", body: page }),
  );
  await context.route(`${GAME_ORIGIN}/cue`, route =>
    route.fulfill({
      status: 200,
      contentType: "text/plain",
      headers: { "cache-control": "no-store" },
      body: cue.value,
    }),
  );
  return cue;
};

/** The game SDK's build, `packages/game-sdk-ts/dist` (the reference game's). */
const SDK_DIST = fileURLToPath(
  new URL("../../../packages/game-sdk-ts/dist/", import.meta.url),
);

/**
 * Serves the sound test game (pages/sound-game.html) at D's root in place of
 * the reference game, and the SDK's build at `/sdk/`.
 */
export const serveSoundGame = async (
  context: BrowserContext,
): Promise<void> => {
  const page = await readFile(join(TEST_PAGES, "sound-game.html"));
  await context.route(`${GAME_ORIGIN}/sdk/*`, async route => {
    const name = new URL(route.request().url()).pathname.slice("/sdk/".length);
    const body = await readFile(join(SDK_DIST, name)).catch(() => null);
    await (body === null
      ? route.fulfill({ status: 404, contentType: "text/plain", body: "" })
      : route.fulfill({
          status: 200,
          contentType: "text/javascript; charset=utf-8",
          body,
        }));
  });
  await context.route(
    url => url.origin === GAME_ORIGIN && url.pathname === "/",
    route =>
      route.fulfill({ status: 200, contentType: "text/html", body: page }),
  );
};

/** The centre of `selector`'s box in `frame`, for raw input. */
export const centreOf = async (
  where: Page | Frame,
  selector: string,
): Promise<{ readonly x: number; readonly y: number }> => {
  const box = await where.locator(selector).boundingBox();
  if (box === null) throw new Error(`${selector} has no box`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
