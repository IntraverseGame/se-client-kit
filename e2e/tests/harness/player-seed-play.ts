// T-67's and T-68's harness (RFC-009, W-82 to W-90): a Wrapper session that
// plays a vendored player-seed round (player-seed-round.ts) against the fake
// Play API's engine (player-seed-engine.ts), which says what that proves and
// what it cannot.
//
// - The session's action key is the vectors' (the secp256k1 scalar 1, public by
//   construction, which the commitment names by its address), the first draw of
//   the seeded random source; the draw after it is the round's `fresh`, a
//   public value (a scripted draw is no secret of the scan). One bet draws one
//   `fresh`: a test that bets more than once scripts more (`nextDraw`).
// - The configuration pins the vectors' runtime signer and registry domains:
//   `registryDomain` for a config game and `drawRegistryDomain` for a book game,
//   each the domain its commitment is signed under, the other the other
//   vendored domain.
// - The page's clock is installed 10 seconds before the commitment's start
//   deadline, and the fake's server time moved there, so the signed deadline is
//   in the future for the shell; a test moves the page's clock past it to end a
//   start that never gets a receipt.

import type { Clock } from "@playwright/test";

import {
  environmentConfig,
  serveEnvironmentConfig,
} from "./environment-config.ts";
import { expect, test as base } from "./fixtures.ts";
import { FAKE_NOW, WRAPPER_ORIGIN } from "./origins.ts";
import type { SeededEngine } from "./player-seed-engine-types.ts";
import { createSeededEngine } from "./player-seed-engine.ts";
import {
  type SeedCase,
  type SeedCaseName,
  freshBytes,
  seedCase,
} from "./player-seed-round.ts";
import { SESSION_ID } from "./player-seed-snapshot.ts";
import { keyDrawSecrets, stubRandomValues } from "./random-stub.ts";
import type { NextDraws } from "./round-play.ts";

/** Seconds before the start deadline the page's clock is set to. */
const LEAD_MS = 10_000;

/**
 * The vectors' action key: the secp256k1 scalar 1, as 32 big-endian bytes. It
 * is public by construction (`START_ACTION_KEY` of
 * packages/signing/src/fixtures/keys.ts, the one allowed home, which e2e cannot
 * import: it takes only `contracts`; and the vectors name it by its address
 * only, `0x7E5F...Bdf`), holds nothing, and is used by tests only. The scan
 * still looks for it (secret-needles.ts).
 */
const ACTION_KEY_BYTES: readonly number[] = Array.from(
  { length: 32 },
  (_, index) => (index === 31 ? 1 : 0),
);

type PlayerSeedOptions = {
  /** The vendored round the engine commits to. */
  readonly seedCaseName: SeedCaseName;
  /** The draws after the key's, in order; the round's `fresh` by default. */
  readonly freshDraws: NextDraws | undefined;
};

type PlayerSeedFixtures = {
  readonly round: SeedCase;
  /** The engine, already answering the session's calls. */
  readonly engine: SeededEngine;
  /** The page's time at the start, in milliseconds. */
  readonly seedNow: number;
  /** The page's clock, installed before it loads (the Wrapper's timers). */
  readonly pageClock: Clock;
};

/** The registry domains of the document: each kind's, the other the other's. */
export const registriesOf = (
  round: SeedCase,
): {
  readonly registryDomain: Readonly<Record<string, unknown>>;
  readonly drawRegistryDomain: Readonly<Record<string, unknown>>;
} => {
  const own = round.registry;
  const other =
    round.gameKind === "config"
      ? seedCase("book").registry
      : seedCase("config").registry;
  return round.gameKind === "config"
    ? { registryDomain: { ...own }, drawRegistryDomain: { ...other } }
    : { registryDomain: { ...other }, drawRegistryDomain: { ...own } };
};

/** The environment document of `round`'s session (W-84, W-85). */
export const seededConfig = (
  playApiBaseUrl: string,
  round: SeedCase,
): Readonly<Record<string, unknown>> =>
  // The vectors' signer is the demo signer; the real one is another address
  // and the registry domains are not the demo one (ADR-021).
  round.name === "demo"
    ? {
        ...environmentConfig(playApiBaseUrl),
        demoSigner: round.runtimeSigner,
      }
    : {
        ...environmentConfig(playApiBaseUrl),
        runtimeSigner: round.runtimeSigner,
        ...registriesOf(round),
      };

export const test = base.extend<PlayerSeedOptions & PlayerSeedFixtures>({
  seedCaseName: ["config", { option: true }],
  freshDraws: [undefined, { option: true }],

  round: async ({ seedCaseName }, use) => {
    await use(seedCase(seedCaseName));
  },

  seedNow: async ({ round }, use) => {
    await use(round.startDeadline * 1000 - LEAD_MS);
  },

  // The key is the vectors'; the draws after it are public. An override keeps
  // the shared fixture's registration (automatic).
  randomDraws: async (
    { context, hermetic, seed, round, freshDraws },
    use,
    testInfo,
  ) => {
    const trace = testInfo.project.use.trace;
    expect(
      trace === undefined || trace === "off" ? "off" : "on",
      "tracing must be off in the player-seed tests",
    ).toBe("off");
    const draws = await stubRandomValues(context, seed, {
      origin: WRAPPER_ORIGIN,
      bytes: ACTION_KEY_BYTES,
      next: freshDraws?.draws ?? [freshBytes(round)],
    });
    hermetic.addSecretSource(keyDrawSecrets(draws));
    await use(draws);
  },

  // Before the signed deadline, at the engine's time (see the header).
  pageClock: [
    async ({ page, seedNow }, use) => {
      await page.clock.install({ time: seedNow });
      await use(page.clock);
    },
    { auto: true },
  ],

  engine: [
    async (
      {
        context,
        hermetic: _guard,
        fakePlayApi,
        playApiBaseUrl,
        round,
        seedNow,
      },
      use,
    ) => {
      await serveEnvironmentConfig(
        context,
        seededConfig(playApiBaseUrl, round),
      );
      fakePlayApi.advanceServerTime(seedNow - FAKE_NOW.getTime());
      fakePlayApi.redeemAs({
        sessionId: SESSION_ID,
        sessionExpiresAt: new Date(seedNow + 2 * 60 * 60 * 1000).toISOString(),
        ...(round.name === "demo" ? { mode: "demo" as const } : {}),
      });
      const engine = createSeededEngine(round);
      // A demo session's Snapshots say so (ADR-076); a test may unsay it.
      if (round.name === "demo") {
        engine.shapeSnapshots(document => {
          (document["context"] as Record<string, unknown>)["mode"] = "demo";
        });
      }
      fakePlayApi.answerEvery("getSnapshot", engine.getSnapshot);
      fakePlayApi.answerEvery("startRound", engine.startRound);
      fakePlayApi.answerEvery("submitPlayerStart", engine.submitPlayerStart);
      fakePlayApi.answerEvery("continueRound", engine.continueRound);
      await use(engine);
    },
    { auto: true },
  ],
});

export { expect };
