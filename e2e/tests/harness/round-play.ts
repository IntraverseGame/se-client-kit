// The round tests' harness: a session whose random source scripts the Wrapper's
// key draw (the public test key of the `signed-action/coinflip-cancel` vector,
// read at run time from `contracts`' test-only entry (vectors.ts) and never
// copied into a file, AGENTS.md) and the seeds made before each bet (W-83), and
// whose page clock is installed.
//
// The key never reaches a bundle: only tests import the test-only entry
// (`check:contracts`), and the suite builds nothing. It never reaches a file
// either: its bytes are an `addInitScript` argument, which a Playwright trace
// would record, so the fixture refuses to run with tracing on.
//
// Every round test installs `page.clock` before the page loads. It is not
// paused: the Wrapper's timers also run in real time, and a test moves them
// forward with `advanceUntil` or `page.clock.runFor`, so a poll or a retry comes
// at once instead of after its real delay. No round assertion depends on a
// timer not firing in real time.

import type {
  Clock,
  FrameLocator,
  Locator,
  Page,
  TestInfo,
} from "@playwright/test";

import { expect, test as base } from "./fixtures.ts";
import { WRAPPER_ORIGIN } from "./origins.ts";
import { keyDrawSecrets, stubRandomValues } from "./random-stub.ts";
import { keyDrawBytes } from "./round-vector.ts";

/** The trace mode of the project a test runs in: `off` unless set. */
const traceMode = (testInfo: TestInfo): string => {
  const { trace } = testInfo.project.use;
  if (trace === undefined) return "off";
  return typeof trace === "string" ? trace : trace.mode;
};

type RoundFixtures = {
  /** The page's clock, installed before it loads (the Wrapper's timers). */
  readonly pageClock: Clock;
};

/** The scripted draws after the key's (`RoundOptions.nextDraw`). */
export type NextDraws = {
  readonly draws: readonly (readonly number[])[];
};

type RoundOptions = {
  /**
   * The 32-byte draws after the key's, scripted too, in order: the seed made
   * before each bet (W-83). An object, not the list itself: Playwright reads a
   * two-element array option as its own `[value, options]` tuple.
   */
  readonly nextDraw: NextDraws | undefined;
};

/**
 * The suite's `test` with the round's session: the random source scripts the
 * Wrapper's key draw and the page's clock is installed. Overrides `randomDraws`
 * here, so the shared fixtures stay as they are.
 */
export const roundSession = base.extend<RoundOptions & RoundFixtures>({
  nextDraw: [undefined, { option: true }],

  // An override keeps the shared fixture's registration (automatic).
  randomDraws: async ({ context, hermetic, seed, nextDraw }, use, testInfo) => {
    // The key's bytes are the init script's argument: a trace would write them
    // to a file (playwright.config.ts keeps tracing off).
    expect(traceMode(testInfo), "tracing must be off in the round tests").toBe(
      "off",
    );
    const draws = await stubRandomValues(context, seed, {
      origin: WRAPPER_ORIGIN,
      bytes: keyDrawBytes(),
      ...(nextDraw === undefined ? {} : { next: nextDraw.draws }),
    });
    // The scripted draw is the session's key: the secret scan and the
    // hermetic guard treat it as one, as every 32-byte draw.
    hermetic.addSecretSource(keyDrawSecrets(draws));
    await use(draws);
  },

  // Installed, not paused (see the header): real time still moves the timers.
  pageClock: [
    async ({ page }, use) => {
      await page.clock.install();
      await use(page.clock);
    },
    { auto: true },
  ],
});

export { expect };

/** Whether `locator`'s text holds `text` now (for `advanceUntil`). */
export const shows =
  (locator: Locator, text: string) => async (): Promise<boolean> =>
    ((await locator.textContent()) ?? "").includes(text);

/** The Wrapper's timers move 500 ms at a time until `done` holds. */
export const advanceUntil = async (
  page: Page,
  done: () => Promise<boolean>,
): Promise<void> => {
  await expect
    .poll(
      async () => {
        if (await done()) return true;
        await page.clock.runFor(500);
        return done();
      },
      { timeout: 15_000 },
    )
    .toBe(true);
};

/** The game frame. */
export const gameFrame = (page: Page): FrameLocator =>
  page.frameLocator("iframe");

/** The player calls tails in the game: option 1, the vector's move. */
export const callTails = async (page: Page): Promise<void> => {
  await gameFrame(page).getByRole("button", { name: "Tails" }).click();
};
