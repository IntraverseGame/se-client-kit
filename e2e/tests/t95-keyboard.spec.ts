// Slice 0 of RFC-013: the keyboard. A key pressed on a button inside the
// cross-origin game frame activates the Wrapper (its parent) like a click, by
// the HTML spec's rule for activation-triggering input events:
//   - Enter, Space, a letter and Tab activate; Escape does not; a modifier key
//     alone activates in WebKit only (Chromium and Firefox leave it out,
//     against the spec);
//   - a held key re-activates on every auto-repeat `keydown` (Playwright's
//     repeated `keyboard.down` without a `keyup` gives the page `repeat: true`,
//     as a held OS key does), so no activation expires while it is held, in
//     all three engines; one `keydown` expires like a click.
// Consequently a game cannot be told from a player by these signals: see
// t95-check-then-consume.spec.ts for what the Wrapper counts. Hermetic, headless
// (see t95-activation-signal.spec.ts).

import { expect, test, type Page } from "@playwright/test";

import { GAME, WRAPPER, serve } from "./harness/activation-signal-pages.ts";
import {
  SPACE,
  engineOf,
  focusGame,
  frameOf,
  hold,
  keyboardSetup,
  open,
  read,
  simSetup,
  type GameKey,
  type Sim,
  type Transition,
} from "./harness/activation-signal.ts";
import { silentConsumer } from "./harness/consumer-probe.ts";

/** Keys that do not activate come first: Firefox has no consumer to clear it. */
const KEYS = [
  "Escape",
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "Enter",
  SPACE,
  "a",
  "Tab",
] as const;
/** Only Escape stays inert in WebKit, which follows the HTML spec to the letter. */
const INERT = {
  chromium: ["Escape", "Shift", "Control", "Alt", "Meta"],
  firefox: ["Escape", "Shift", "Control", "Alt", "Meta"],
  webkit: ["Escape"],
} as const;

/** One press of each key with the game's button focused: which ones start. */
const activated = async (
  page: Page,
  browserName: string,
  consumer: string,
  keys: readonly string[],
): Promise<boolean[]> => {
  const s = simSetup(consumer);
  await open(
    page,
    keyboardSetup(browserName, { ...s, game: { ...s.game, keystart: "1" } }),
  );
  await focusGame(page, browserName);
  for (const key of keys) {
    // oxlint-disable-next-line no-await-in-loop -- real presses, in order
    await page.keyboard.press(key);
    // oxlint-disable-next-line no-await-in-loop -- the game's 250 ms of starts
    await page.waitForTimeout(400);
  }
  const sim = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
  const seen = await read<GameKey[]>(frameOf(page, GAME), "window.__.keys");
  // Real, trusted key events reached the focused button, one per press.
  expect(seen.map(k => k[0])).toEqual(keys);
  expect(seen.every(k => k[3])).toBe(true);
  expect(seen[0]?.[4]).toBe("b");
  return keys.map((_, i) => (sim.accepted[`k${i + 1}`] ?? 0) > 0);
};

test.describe("keyboard", () => {
  test.beforeEach(async ({ context }) => {
    await serve(context);
  });

  test("Enter, Space, a letter and Tab activate every ancestor; Escape never, modifiers alone only in WebKit", async ({
    page,
    browser,
    browserName,
  }) => {
    // Without a consumer (detected: Firefox, Linux WebKit) an activation
    // outlives the next press: a page per key.
    const consumer = await silentConsumer(browser);
    const got: boolean[] = [];
    if (consumer === null) {
      // Nine pages; in WebKit each waits its Tab's activation out (6 s).
      test.slow();
      for (const key of KEYS) {
        // oxlint-disable-next-line no-await-in-loop -- one page after the other
        got.push(...(await activated(page, browserName, "none", [key])));
      }
    } else {
      got.push(...(await activated(page, browserName, consumer, KEYS)));
    }
    const inert: readonly string[] = INERT[engineOf(browserName)];
    expect(got).toEqual(KEYS.map(k => !inert.includes(k)));
  });

  for (const [name, key] of [
    ["Enter", "Enter"],
    ["Space", SPACE],
  ] as const) {
    test(`a held ${name} re-activates on every auto-repeat, a single keydown expires`, async ({
      page,
      browserName,
    }) => {
      const setup = keyboardSetup(browserName, { game: {} });
      await open(page, setup);
      await focusGame(page, browserName);
      await hold(page, key, 65, 100);
      const game = frameOf(page, GAME);
      const keys = await read<GameKey[]>(game, "window.__.keys");
      const trans = await read<Transition[]>(
        frameOf(page, WRAPPER),
        "window.__trans",
      );
      // 66 trusted `keydown`s, 65 of them auto-repeats (Playwright's repeated
      // `keyboard.down`: the page sees `repeat` true, as for a held OS key).
      expect(keys.length).toBe(66);
      expect(keys.filter(k => k[1]).length).toBe(65);
      expect(keys.every(k => k[3])).toBe(true);
      const first = keys[0]?.[2] ?? 0;
      const last = keys.at(-1)?.[2] ?? 0;
      expect(last - first).toBeGreaterThan(6000);
      // Active from the first `keydown` to the last repeat, over a window of
      // about 5 s: each repeat re-activated.
      expect(trans.find(([, active]) => active)?.[0]).toBeLessThan(first + 50);
      expect(
        trans.filter(([at, active]) => !active && at > first && at < last),
      ).toEqual([]);

      // Control: one `keydown` and nothing after it expires like a click.
      await open(page, setup);
      await focusGame(page, browserName);
      await page.keyboard.down(key);
      await page.waitForTimeout(6500);
      await page.keyboard.up(key);
      const alone = await read<Transition[]>(
        frameOf(page, WRAPPER),
        "window.__trans",
      );
      expect(alone.some(([, active], i) => i > 0 && !active)).toBe(true);
    });
  }
});
