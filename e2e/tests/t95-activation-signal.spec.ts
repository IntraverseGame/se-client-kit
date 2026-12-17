// Slice 0 of RFC-013: the per-click signal. A hostile game in a cross-origin
// frame asks the Wrapper (its parent) to place bets, and the Wrapper accepts at
// most one per real player click. It cannot see events inside the frame, so it
// reads its own `navigator.userActivation.isActive` (a click in a descendant
// frame activates every ancestor) and, to make the next `start` need a new
// click, consumes that activation itself through an API with no visible effect
// ("check then consume"), then reads `isActive` again to verify.
//
// This spec pins the facts that design relies on, per engine:
//   - a click in the game frame makes the Wrapper's `isActive` true, at once
//     and for seconds;
//   - Chromium (`PaymentRequest.show()`) and WebKit (`navigator.share({})`)
//     consume it, so exactly one `start` is accepted per click, and the
//     Wrapper's self-check reads false after a consume that worked and true
//     after one that did not (no `allow` on its frame); Firefox has neither API;
//   - the Wrapper's own presses are consumed too;
//   - focus is not a signal: a game can raise the same focus events at will;
//   - which frames may play sound without a click of their own (RFC-012).
//
// Playwright's own `evaluate`, `waitForFunction` and locator calls grant the
// frame user activation (measured in all three engines), so between a page's
// load and the end of a measurement the test sends real input only. The pages
// drive themselves from their query string and sample `isActive` every 5 ms;
// the test reads their records once the measurement is over.
//
// Hermetic: three fake https origins on different sites, served by context
// routes; every other request is aborted. Headless only, and no candidate
// opens native UI: `share({})` rejects on invalid data before any sheet, and
// `PaymentRequest.show()` with the unsupported method "basic-card" (a name,
// not a URL, so no manifest is fetched) has no handler to show.

import { expect, test } from "@playwright/test";

import {
  GAME,
  OPERATOR,
  WRAPPER,
  serve,
} from "./harness/activation-signal-pages.ts";
import {
  GAME_BUTTON,
  WRAPPER_BUTTON,
  engineOf,
  frameOf,
  open,
  press,
  read,
  type Report,
  type Transition,
} from "./harness/activation-signal.ts";

// ----------------------------------------------------------------- specs ----

for (const input of ["mouse", "touch"] as const) {
  test.describe(`activation signal (${input})`, () => {
    test.use({ hasTouch: input === "touch" });

    test.beforeEach(async ({ context }) => {
      await serve(context);
    });

    test("a click in the game frame activates every ancestor, at once, for seconds", async ({
      page,
    }) => {
      await open(page, { topology: "nested-allow" });
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(6500);
      const game = frameOf(page, GAME);
      const clickAt = await read<number>(game, "window.__.clicks[0]");
      const events = await read<unknown[]>(game, "window.__.events");
      expect(events.length).toBeGreaterThan(0);
      for (const [name, origin] of [
        ["operator", OPERATOR],
        ["wrapper", WRAPPER],
        ["game", GAME],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- one frame after the other
        const trans = await read<Transition[]>(
          frameOf(page, origin),
          "window.__trans",
        );
        // Not active before the click, active and `hasBeenActive` after it.
        expect(trans[0]?.slice(1), `${name} before`).toEqual([false, false]);
        const rise = trans.find(([, active]) => active);
        expect(rise?.[2], `${name} hasBeenActive`).toBe(true);
        expect((rise?.[0] ?? Infinity) - clickAt, `${name} rise`).toBeLessThan(
          50,
        );
        const fall = trans.find(([, active], i) => i > 0 && !active);
        const windowMs = (fall?.[0] ?? Infinity) - clickAt;
        expect(windowMs, `${name} window`).toBeGreaterThan(1000);
        expect(windowMs, `${name} window`).toBeLessThan(6500);
      }
    });

    for (const topology of [
      "flat",
      "nested-noallow",
      "nested-allow",
    ] as const) {
      for (const name of ["none", "share", "payment"] as const) {
        test(`consumer ${name} (${topology})`, async ({
          page,
          browserName,
        }) => {
          await open(page, { topology, wrapper: { consume: name } });
          await press(page, GAME_BUTTON, input);
          await page.waitForTimeout(2200);
          const r = await read<Report>(
            frameOf(page, WRAPPER),
            "window.__report",
          );
          const engine = engineOf(browserName);
          expect(r.activeBefore).toBe(true);
          if (name === "none") {
            expect(r.activeAfterSync).toBe(true);
            return;
          }
          // Firefox has neither API and WebKit has no PaymentRequest. Chromium
          // has `share` only in the full browser (`channel: "chromium"`), not in
          // the headless shell; where it exists it behaves as in WebKit.
          if (
            engine === "firefox" ||
            (engine === "webkit" && name === "payment")
          ) {
            expect(r.exists).toBe(false);
          }
          if (!r.exists) {
            // The call throws, nothing consumed.
            expect(r.activeAfterSync).toBe(true);
            return;
          }
          if (topology === "nested-noallow") {
            // The Wrapper's frame lacks the `allow`: refused, not consumed, and
            // the self-check says so.
            expect(r.activeAfterSync).toBe(true);
            expect(r.sync + (r.settled ?? "")).toMatch(
              /SecurityError|rejected NotAllowedError/u,
            );
          } else {
            expect(r.activeAfterSync).toBe(false);
            if (name === "payment") {
              // Headless shell: no payment service; new headless: the real one
              // refuses (the page has no valid certificate). Either way, no UI.
              expect(r.settled).toMatch(
                /^rejected (NotSupportedError|UnknownError)/u,
              );
            } else {
              expect(r.settled).toBe("rejected TypeError");
            }
          }
        });
      }
    }

    test("capability delegation is enforced in Chromium only", async ({
      page,
      browserName,
    }) => {
      await open(page, { ga: "payment", game: { delegate: "payment" } });
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(800);
      const delegation = await read<{ first: string; second: string }>(
        frameOf(page, GAME),
        "window.__.delegation",
      );
      // A game that was never clicked tries to delegate.
      await open(page, {
        ga: "payment",
        game: { "delegate-noclick": "payment" },
      });
      await page.waitForTimeout(800);
      const noClick = await read<string>(
        frameOf(page, GAME),
        "window.__.noClick",
      );
      expect(delegation.first).toBe("sent");
      if (browserName === "chromium") {
        expect(delegation.second).toBe("NotAllowedError");
        expect(noClick).toBe("NotAllowedError");
      } else {
        // Nothing enforces it: not a signal.
        expect(delegation.second).toBe("sent");
        expect(noClick).toBe("sent");
      }
    });

    test("focus is not a signal: a game raises the same events with no click", async ({
      page,
    }) => {
      await open(page, { wrapper: { focus: "1" } });
      await press(page, GAME_BUTTON, input);
      await page.waitForTimeout(6800);
      const f = await read<
        Record<
          "afterClick" | "afterAttack" | "expiredBefore" | "expiredAfter",
          { activeTag: string; blur: number; focus: number; active: boolean }
        >
      >(frameOf(page, WRAPPER), "window.__focus");
      expect(f.afterClick.active).toBe(true);
      expect(f.afterClick.activeTag).toBe("IFRAME");
      // After the window expired, `parent.focus(); self.focus()` still raises
      // blur on the Wrapper, and gives it no activation.
      expect(f.expiredBefore.active).toBe(false);
      expect(f.expiredAfter.active).toBe(false);
      expect(f.expiredAfter.blur).toBeGreaterThan(f.expiredBefore.blur);
      expect(f.expiredAfter.activeTag).toBe("IFRAME");
    });

    test("a script taking focus changes nothing about activation", async ({
      page,
    }) => {
      await open(page, { wrapper: { stolen: "1" } });
      await press(page, WRAPPER_BUTTON, input);
      await page.waitForTimeout(800);
      const s = await read<{
        before: { active: boolean };
        after: { active: boolean };
      }>(frameOf(page, WRAPPER), "window.__stolen");
      expect(s.before.active).toBe(true);
      expect(s.after.active).toBe(true);
    });
  });
}
