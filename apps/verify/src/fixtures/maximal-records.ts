// Test-only. `playerSeed.records` with every field the document defines (V-46).

const HASH = `0x${"ab".repeat(32)}`;
const SIGNATURE = `0x${"ab".repeat(65)}`;

export const MAXIMAL_PROOF = {
  kind: "created",
  log: { chainId: 1, verifyingContract: `0x${"12".repeat(20)}` },
  seq: 1,
  root: HASH,
  leafIndex: 0,
  path: [HASH],
  head: {
    seq: 1,
    root: HASH,
    leafCount: 2,
    prevHead: HASH,
    closedAt: 1_800_000_000,
    signature: SIGNATURE,
  },
  rootTransaction: HASH,
};
export const MAXIMAL_RECORDS = {
  form: "batched",
  statements: [
    {
      kind: "created",
      evidence: HASH,
      signature: SIGNATURE,
    },
  ],
  proofs: [MAXIMAL_PROOF],
  close: {
    payout: { amount: "194", currency: "EUR", decimals: 2 },
    expired: false,
    resultHash: HASH,
    lastActionHash: HASH,
  },
  seedHash: HASH,
  endedAt: "2026-12-08T10:30:00Z",
};
