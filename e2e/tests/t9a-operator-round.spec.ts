// T-9a, a listed operator that sends `hello` (W-49c, W-49d), in every project:
// `welcome` arrives, the player-seed round plays to a win inside the
// operator's iframe, and `resize` arrives with exactly its fields, one value
// in every state of the round at one width (`H_min`, W-49d), which the
// operator page uses as a `min-height` and which then sends nothing more; T-13's
// secret scan runs over the run and over every message the operator page
// received. The player-seed harness scripts the session's key (player-seed-play.ts).

import type { Frame } from "@playwright/test";

import {
  embedWrapper,
  operatorReceived,
  secretsIn,
  serveListing,
} from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { checkMove } from "./harness/player-seed-ui.ts";
import { keyDrawSecrets } from "./harness/random-stub.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { servedFor, TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

/** The values equal to the one just before them. */
const repeats = (values: readonly number[]): readonly number[] =>
  values.filter((value, index) => value === values[index - 1]);

const heading = (frame: Frame): ReturnType<Frame["locator"]> =>
  frame.locator(".se-status h1");

test.describe("T-9a: a listed operator's round", () => {
  test("welcome, a round played to a win, and resize with exactly its fields", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
    engine,
    round,
    randomDraws,
    secretScan,
  }) => {
    await serveListing(context, seededConfig(playApiBaseUrl, round));
    const launchUrl = fakePlayApi.launchUrl(WRAPPER_PAGE);
    secretScan.allowLaunchNavigation(launchUrl);
    // A box wide enough for the bar to float: only then does the game's frame
    // (apron or inset) change `H_min`; a docked bar's `H_min` is its own height
    // plus S, the same before and after the `hello` (W-49d, W-57).
    const frame = await embedWrapper(page, launchUrl, {
      box: { width: 1280, height: 720 },
    });
    // The game declares `inset`; its `hello` changes `H_min` once (W-49d).
    await expect(frame.locator('.se-stage[data-frame="inset"]')).toHaveCount(1);
    await expect(heading(frame)).toHaveText(TEXT.idle);
    await frame.getByRole("button", { name: TEXT.placeBet }).click();
    // The `starting` poll (W-35) runs on the page's clock; the frame shows
    // from its mount, so the round is ready once it takes input (W-58).
    const game = frame.locator("iframe:not([inert])");
    await advanceUntil(page, () => game.isVisible());
    await expect(heading(frame)).toHaveText(TEXT.active);
    checkMove(fakePlayApi, engine, round);
    await frame
      .frameLocator("iframe")
      .getByRole("button", { name: "Tails" })
      .click();
    await expect(heading(frame)).toHaveText(TEXT.won);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);

    const received = await operatorReceived(page);
    expect(received[0]).toEqual({ schema: "se.operator/1", type: "welcome" });
    const resizes = received.filter(
      message => (message as { type?: unknown }).type === "resize",
    );
    expect(resizes.length).toBeGreaterThan(0);
    for (const message of resizes) {
      const record = message as Readonly<Record<string, unknown>>;
      expect(Object.keys(record).toSorted()).toEqual([
        "height",
        "schema",
        "type",
      ]);
      expect(record["schema"]).toBe("se.operator/1");
      expect(Number.isInteger(record["height"])).toBe(true);
      expect(record["height"]).toBeGreaterThanOrEqual(1);
      expect(record["height"]).toBeLessThanOrEqual(16_384);
    }
    // Never the same value twice in a row.
    const heights = resizes.map(
      message => (message as { height: number }).height,
    );
    expect(repeats(heights)).toEqual([]);
    // `H_min`: the same in every state at one width, except that it changes
    // exactly once after the game's `hello`, which declares `inset` (W-49d,
    // RFC-005): the apron's value, then the inset's, and nothing more.
    expect(heights).toHaveLength(2);
    expect(
      secretsIn(
        received.map(message => JSON.stringify(message)),
        [fakePlayApi.secrets, keyDrawSecrets(randomDraws)],
      ),
    ).toEqual([]);
    await secretScan.expectClean();
  });
});
