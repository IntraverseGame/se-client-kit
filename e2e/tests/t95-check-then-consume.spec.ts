// Slice 0 of RFC-013, check then consume: the Wrapper accepts a game `start`
// only while its own `navigator.userActivation.isActive` is true, consumes it
// at once through an API with no visible effect (`PaymentRequest.show()` with
// the unsupported method "basic-card", else `navigator.share({})`), and reads
// `isActive` again to verify. Which consumer a build has is detected in a page
// (consumer-probe.ts), not assumed from the engine: Chromium has the payment,
// WebKit on macOS the share, Firefox and Playwright's Linux WebKit neither. A
// build with neither asserts the fallback instead (every self-check reads
// true: nothing consumed, so a Wrapper accepts no start and withdraws the
// grant). With a consumer, pinned: exactly one accepted start per click and
// five for five clicks, under 50 ms; the self-check reads false after a consume that worked and true after
// one that did not (no `allow` on the Wrapper's frame); the Wrapper's own
// presses are consumed too; a key press in the game frame is one start, and
// so is every auto-repeat of a held Enter (each re-activates, so a game cannot
// be told from a player holding the key); presses closer than the Wrapper's
// reaction merge into one start, and a consume issued while the one before is
// still pending works (no throw, `isActive` false). Headless only; no
// candidate opens native UI.
// Playwright's `evaluate` and locator calls grant activation, so the pages
// drive themselves (see t95-activation-signal.spec.ts).

import { expect, test, type Page } from "@playwright/test";

import { GAME, WRAPPER, serve } from "./harness/activation-signal-pages.ts";
import {
  GAME_BUTTON,
  SPACE,
  WRAPPER_BUTTON,
  focusGame,
  frameOf,
  hold,
  keyboardSetup,
  open,
  press,
  read,
  simSetup,
  sum,
  type Consume,
  type Input,
  type Sim,
} from "./harness/activation-signal.ts";
import { noConsumer, silentConsumer } from "./harness/consumer-probe.ts";

const same = <T>(n: number, v: T): T[] => Array.from({ length: n }, () => v);

/**
 * A build with no silent consumer (detected, consumer-probe.ts): the Wrapper's
 * own way, each candidate where it exists, consumes nothing, and every
 * self-check says so, so a Wrapper accepts none of these starts and withdraws
 * the grant (W-106). Asserted in place of the case that needs a consumer.
 */
const expectNothingConsumed = async (
  page: Page,
  input: Input,
  browserName: string,
): Promise<void> => {
  test.info().annotations.push({
    type: "fallback",
    description: noConsumer(browserName),
  });
  await open(page, simSetup("product"));
  await press(page, GAME_BUTTON, input);
  await page.waitForTimeout(700);
  const sim = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
  expect(sim.selfCheck.length).toBeGreaterThan(1);
  expect(sim.selfCheck.every(Boolean)).toBe(true);
};

for (const input of ["mouse", "touch"] as const) {
  test.describe(`check then consume (${input})`, () => {
    test.use({ hasTouch: input === "touch" });

    test.beforeEach(async ({ context }) => {
      await serve(context);
    });

    test("without a consumer every start in the window is accepted", async ({
      page,
    }) => {
      await open(page, simSetup("none"));
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(700);
      const sim = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
      expect(sim.accepted["1"]).toBeGreaterThan(1);
      expect(sim.selfCheck.every(Boolean)).toBe(true);
    });

    test("one start per click, five for five clicks", async ({
      page,
      browser,
      browserName,
    }) => {
      const consumer = await silentConsumer(browser);
      if (consumer === null) {
        await expectNothingConsumed(page, input, browserName);
        return;
      }
      await open(page, simSetup(consumer));
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(700);
      const one = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
      expect(one.accepted["1"]).toBe(1);
      expect(one.rejected["1"]).toBeGreaterThanOrEqual(1);
      expect(one.latency["1"]).toBeLessThan(50);
      expect(one.selfCheck).toEqual([false]);

      await open(page, simSetup(consumer));
      for (let i = 0; i < 5; i += 1) {
        // oxlint-disable-next-line no-await-in-loop -- real clicks, 300 ms apart
        await press(page, GAME_BUTTON, input);
        // oxlint-disable-next-line no-await-in-loop -- real clicks, 300 ms apart
        await page.waitForTimeout(300);
      }
      await page.waitForTimeout(400);
      const five = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
      expect(Object.keys(five.accepted)).toEqual(["1", "2", "3", "4", "5"]);
      expect(sum(five.accepted)).toBe(5);
      expect(Math.max(...Object.values(five.latency))).toBeLessThan(50);
      expect(five.selfCheck).toEqual([false, false, false, false, false]);
    });

    test("two frames deep, the self-check tells a missing allow", async ({
      page,
      browser,
      browserName,
    }) => {
      const consumer = await silentConsumer(browser);
      if (consumer === null) {
        await expectNothingConsumed(page, input, browserName);
        return;
      }
      await open(page, simSetup(consumer, "nested-allow"));
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(700);
      const allowed = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
      expect(allowed.accepted["1"]).toBe(1);
      expect(allowed.selfCheck).toEqual([false]);

      await open(page, simSetup(consumer, "nested-noallow"));
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(700);
      const refused = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
      // Nothing was consumed, and every self-check says so: a Wrapper that
      // accepts only on a verified consume accepts none of these.
      expect(refused.selfCheck.length).toBeGreaterThan(1);
      expect(refused.selfCheck.every(Boolean)).toBe(true);
    });

    for (const on of ["click", "pointerup"] as const) {
      test(`the Wrapper's own press, consumed in its ${on} handler, opens no start`, async ({
        page,
        browser,
        browserName,
      }) => {
        const consumer = await silentConsumer(browser);
        if (consumer === null) {
          await expectNothingConsumed(page, input, browserName);
          return;
        }
        // Control: left alone, the Wrapper's own press lets a game start in.
        await open(page, {
          ...simSetup(consumer),
          wrapper: { sim: consumer, ownControl: "1" },
        });
        await press(page, WRAPPER_BUTTON, input);
        await page.waitForTimeout(500);
        const control = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
        expect(control.accepted["0"]).toBe(1);

        // The Wrapper consumes in its own handler; a start 100 ms later fails.
        await open(page, {
          ...simSetup(consumer),
          wrapper: { sim: consumer, own: "1", on },
        });
        await press(page, WRAPPER_BUTTON, input);
        await page.waitForTimeout(500);
        const own = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
        if (on === "pointerup" && input === "touch") {
          // A touch activates at `touchend`, after `pointerup`: consuming in
          // `pointerup` comes too early and the press still opens a start. The
          // Wrapper consumes in `click`, which runs after the activation.
          expect(own.accepted["0"]).toBe(1);
        } else {
          expect(own.accepted["0"]).toBeUndefined();
          expect(own.rejected["0"]).toBe(1);
        }
      });
    }
  });
}

// What the consumer's promise settles with, per engine: no service (headless
// shell) or refused (full Chromium) for a payment, invalid data for a share.
const SETTLED = {
  payment: /^rejected (NotSupportedError|UnknownError)$/u,
  share: /^rejected TypeError$/u,
} as const;

test.describe("check then consume (keyboard)", () => {
  test.beforeEach(async ({ context }) => {
    await serve(context);
  });

  test("one start per keydown: Enter and Space, then each auto-repeat of a held key", async ({
    page,
    browser,
    browserName,
  }) => {
    const consumer = await silentConsumer(browser);
    if (consumer === null) {
      await expectNothingConsumed(page, "mouse", browserName);
      return;
    }
    await open(page, keyboardSetup(browserName, simSetup(consumer)));
    await focusGame(page, browserName);
    // Enter clicks the focused button on `keydown`, Space on `keyup`.
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    await page.keyboard.press(SPACE);
    await page.waitForTimeout(400);
    // Held: Enter clicks on every auto-repeat, Space once, on release.
    await hold(page, "Enter", 5, 60);
    await page.waitForTimeout(400);
    await hold(page, SPACE, 5, 60);
    await page.waitForTimeout(400);
    const sim = await read<Sim>(frameOf(page, WRAPPER), "window.__sim");
    const clicks = await read<number[]>(
      frameOf(page, GAME),
      "window.__.clicks",
    );
    // 1 (Enter) + 1 (Space) + 6 (held Enter: keydown and 5 repeats) + 1 (held
    // Space: its click on release): every click is one start, none is two.
    expect(clicks.length).toBe(9);
    expect(Object.keys(sim.accepted)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
    ]);
    expect(sum(sim.accepted)).toBe(9);
    expect(Math.max(...Object.values(sim.latency))).toBeLessThan(50);
    expect(sim.selfCheck).toEqual(same(9, false));
  });

  test("a burst of presses: every consume works, pending or not, and the next press still starts", async ({
    page,
    browser,
    browserName,
  }) => {
    const consumer = await silentConsumer(browser);
    if (consumer === null) {
      await expectNothingConsumed(page, "mouse", browserName);
      return;
    }
    await open(page, simSetup(consumer));
    await page.mouse.move(GAME_BUTTON.x, GAME_BUTTON.y);
    // Eight presses with nothing between: about a millisecond apart, so a
    // consume can start while the one before is still pending.
    for (let i = 0; i < 8; i += 1) {
      // oxlint-disable-next-line no-await-in-loop -- real presses, in order
      await page.mouse.down();
      // oxlint-disable-next-line no-await-in-loop -- real presses, in order
      await page.mouse.up();
    }
    await page.waitForTimeout(600);
    await press(page, GAME_BUTTON, "mouse");
    await page.waitForTimeout(600);
    const wrapper = frameOf(page, WRAPPER);
    const sim = await read<Sim>(wrapper, "window.__sim");
    const consumes = await read<Consume[]>(wrapper, "window.__consumes");
    // Presses that land before the Wrapper has handled the one before merge:
    // an activation is a flag, not a count. Whatever starts were accepted,
    // each was consumed once, none threw and the self-check read false: the
    // grant is never withdrawn by mistake.
    expect(sum(sim.accepted)).toBeGreaterThanOrEqual(2);
    expect(consumes.length).toBe(sum(sim.accepted));
    expect(consumes.map(c => c.sync)).toEqual(same(consumes.length, "ok"));
    for (const c of consumes) expect(c.settled).toMatch(SETTLED[consumer]);
    expect(sim.selfCheck).toEqual(same(consumes.length, false));
    // The press after the burst is a start of its own.
    expect(Object.keys(sim.accepted).at(-1)).toBe(
      String(
        await read<number>(frameOf(page, GAME), "window.__.clicks.length"),
      ),
    );
  });
});
