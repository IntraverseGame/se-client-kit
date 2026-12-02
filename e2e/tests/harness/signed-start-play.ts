// T-61's harness (RFC-008, W-75 to W-81): a Wrapper session that plays the
// signed-start book round of signed-start-round.ts against the fake Play API's
// engine (fake-play-start.ts) and the fake Solana RPC.
//
// - The session is the round harness's (round-play.ts: the scripted key, the
//   page's clock), its clock installed at the fake's time, before the round's
//   signed deadline (which is already past in real time), and the redeem
//   answers the vector's session (`redeemAs`).
// - The configuration is the `solana`-only document (two endpoints, `s1` and
//   `s2`, a quorum of 2, mainnet-beta: the vector's cluster) with the vector's
//   runtime signer and `drawRegistryDomain`.
// - The fake Solana RPC answers the slot read from the `produced-slot` ledger,
//   its finalized head given the block `KIT_BLOCKHASH`; each endpoint behaves
//   as `slotRead` says. By default both answer -32000, so the kit has no
//   sample and the start signs the engine's fallback, the vector's slot: the
//   one start whose receipt is the vector's.
// - The client seed is the vector's when `nextDraw` scripts it (the draw after
//   the key's; the seed is public, so the scan does not count it a secret).

import {
  serveEnvironmentConfig,
  SOLANA_LAG_MARGIN,
  SOLANA_RPC_ENDPOINTS,
  solanaEnvironmentConfig,
} from "./environment-config.ts";
import { createStartEngine, type StartEngine } from "./fake-play-start.ts";
import {
  createFakeSolanaRpc,
  type FakeSolanaRpc,
  type SolanaBehavior,
} from "./fake-solana-rpc.ts";
import { FAKE_NOW, WRAPPER_ORIGIN } from "./origins.ts";
import { expect, roundSession } from "./round-play.ts";
import { START_ROUND, type Fallback } from "./signed-start-round.ts";
import { solanaLedger } from "./solana-ledger.ts";

/** The kit's sample of the head (W-78): a made-up hash of the right shape. */
export const KIT_BLOCKHASH = `0x${"c5".repeat(32)}`;

const LEDGER = solanaLedger("produced-slot");

/** The slot and blockhash a kit sample signs (`slotSource` 1). */
export const KIT_SLOT: Fallback = {
  slot: LEDGER.finalizedSlot.toString(),
  blockhash: KIT_BLOCKHASH,
};

/** The session's hard end: two hours after the fake's time. */
const SESSION_END = new Date(FAKE_NOW.getTime() + 2 * 60 * 60 * 1000);

/** The registry domain W-26 would pin: unused by a book round. */
const REGISTRY = {
  chainId: START_ROUND.drawRegistryDomain.chainId,
  verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
};

/** The configuration of a signed-start book game (W-75). */
export const signedStartConfig = (
  playApiBaseUrl: string,
  runtimeSigner: string = START_ROUND.runtimeSigner,
): Readonly<Record<string, unknown>> => ({
  ...solanaEnvironmentConfig(playApiBaseUrl, {
    signer: runtimeSigner,
    domain: REGISTRY,
  }),
  drawRegistryDomain: { ...START_ROUND.drawRegistryDomain },
});

type SignedStartOptions = {
  /** How `s1` and `s2` answer the slot read. */
  readonly slotRead: readonly [SolanaBehavior, SolanaBehavior];
  /** The `start.fallback` the round offers; the vector's by default. */
  readonly fallback: Fallback | undefined;
  /** The configuration's `runtimeSigner`; the receipts' signer by default. */
  readonly runtimeSigner: string | undefined;
};

type SignedStartFixtures = {
  readonly fakeSolanaRpc: FakeSolanaRpc;
  /** The engine, already answering the session's calls. */
  readonly startEngine: StartEngine;
};

export const test = roundSession.extend<
  SignedStartOptions & SignedStartFixtures
>({
  slotRead: [["error", "error"], { option: true }],
  fallback: [undefined, { option: true }],
  runtimeSigner: [undefined, { option: true }],

  // Before the signed deadline, at the fake's time (see the header).
  pageClock: async ({ page }, use) => {
    await page.clock.install({ time: FAKE_NOW });
    await use(page.clock);
  },

  fakeSolanaRpc: [
    async (
      { context, hermetic: _guard, playApiBaseUrl, slotRead, runtimeSigner },
      use,
    ) => {
      await serveEnvironmentConfig(
        context,
        signedStartConfig(playApiBaseUrl, runtimeSigner),
      );
      const rpc = createFakeSolanaRpc({
        endpoints: SOLANA_RPC_ENDPOINTS,
        ledger: LEDGER,
        lagMargin: BigInt(SOLANA_LAG_MARGIN),
        headBlock: KIT_BLOCKHASH,
        allowOrigin: WRAPPER_ORIGIN,
      });
      SOLANA_RPC_ENDPOINTS.forEach((endpoint, index) => {
        rpc.behave(endpoint.provider, slotRead[index] ?? "agree");
      });
      await rpc.install(context);
      await use(rpc);
      expect(
        rpc.unexpected(),
        "calls the fake Solana RPC did not know",
      ).toEqual([]);
    },
    { auto: true },
  ],

  startEngine: [
    async ({ fakePlayApi, fallback }, use) => {
      fakePlayApi.redeemAs({
        sessionId: START_ROUND.sessionId,
        sessionExpiresAt: SESSION_END.toISOString(),
      });
      const engine = createStartEngine({
        kitSlot: KIT_SLOT,
        ...(fallback === undefined ? {} : { fallback }),
      });
      fakePlayApi.answerEvery("getSnapshot", engine.getSnapshot);
      fakePlayApi.answerEvery("startRound", engine.startRound);
      fakePlayApi.answerEvery("submitStart", engine.submitStart);
      await use(engine);
    },
    { auto: true },
  ],
});

export { expect };
