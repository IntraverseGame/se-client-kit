// Test-only. A `playerSeed` object with every field the document defines.

import { asRecord, delegatedBody } from "./verify-body.ts";

type Json = Record<string, unknown>;

const HASH = `0x${"ab".repeat(32)}`;
const SIG = `0x${"ab".repeat(65)}`;

/** A `player-seed` round's evidence with every optional field (V-38). */
export const playerSeedOf = (): Json => ({
  commitment: {
    round: HASH,
    recordHash: HASH,
    secretHash: HASH,
    playerSeedHash: HASH,
    actionKey: `0x${"56".repeat(20)}`,
    currency: HASH,
    stake: "100",
    gameId: 1,
    gameVersion: 1,
    termsHash: HASH,
    startDeadline: 1_800_000_000,
    digest: HASH,
    signature: SIG,
    registryChainId: 1,
    registryAddress: `0x${"12".repeat(20)}`,
    signer: `0x${"34".repeat(20)}`,
  },
  openingRecord: "0x0102",
  starts: [
    {
      start: {
        round: HASH,
        commitment: HASH,
        fresh: HASH,
        typed: "0x74797065",
        digest: HASH,
        signature: SIG,
      },
      receipt: {
        round: HASH,
        start: HASH,
        standing: HASH,
        result: 1,
        receivedAt: 1_800_000_000,
        signature: SIG,
      },
    },
  ],
  openingLandedAt: "2026-12-08T10:00:00Z",
  openingMessages: {
    createRoundAuth: asRecord(
      asRecord(delegatedBody()["commitment"])["createRoundAuth"],
    ),
    markReadyAuth: {
      seedHash: HASH,
      expiryUnix: 1_800_000_000,
      signature: SIG,
    },
  },
});
