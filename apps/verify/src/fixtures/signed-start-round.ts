// Test-only. PAGE-WRITTEN FIXTURE (glue only) of a signed-start book round
// (specs/verify-page.md, V-24): no vendored verify body is one. The vendored
// won book round (`bookBody`) with a one-row table at x2, its start signed by
// an ephemeral key (OQ-SA15) under the `player-start/v1` vector's domain, over
// the stored slot N (`SLOT`) and block value (`VALUE_A`) on mainnet-beta. Its seed is the page's
// own `bookSeedOf` and its result hash the page's `resultHashOf`, each pinned
// against the vendored sets by `signed-start-vectors.test.ts`. A start field
// may be signed otherwise than the round used (`signed`), to tamper with it.

import {
  createSigner,
  type PlayerStart,
  signPlayerStart,
} from "@intraverse/se-client-signing";

import { bytesFromHash, hashFromBytes } from "../hex.ts";
import { bookSeedOf } from "../kernel-v1.ts";
import { resultHashOf } from "../start-signature-check.ts";
import { tableCommitment } from "../table-commitment.ts";
import { BOOK_ROUND_ID, type Json } from "./book-run.ts";
import { bodyWith } from "./book-table-body.ts";
import { configFor, signatureVector } from "./rounds.ts";
import { asRecord } from "./verify-body.ts";

/** The `player-start/v1` vector's draw registry domain. */
/** A draw registry domain, as the configuration pins one. */
type Domain = { chainId: bigint; verifyingContract: `0x${string}` };

export const DRAW_DOMAIN: Domain = {
  chainId: 31_337n,
  verifyingContract: "0x1111111111111111111111111111111111111111",
};

export const startConfig = {
  ...configFor(signatureVector("create-round-auth-accept").pinned),
  drawRegistryDomain: DRAW_DOMAIN,
};

/** The round's slot N, and its block value as the start signs it. */
export const SLOT = 380_000_000n;
export const VALUE_A = {
  hex: "0xce59db5080fc2c6d3bcf7ca90712d3c2e5e6c28f27f0dfbb9953bdb0894c03ab",
} as const;

/** Mainnet-beta's genesis hash as `bytes32`. */
export const MAINNET_HEX =
  "0x45296998a6f8e2a784db5d9f95e18fc23f70441a1039446801089879b08c7ef0";

const ROW = { id: "1", weight: "1", multiplierMilli: "2000" };
/** The round's registry `bytes32`: its 16 bytes, left-aligned. */
const ROUND = `0x${BOOK_ROUND_ID.replaceAll("-", "")}${"00".repeat(16)}`;
/** `bookBody`'s bet currency, EUR, as `bytes32`. */
const EUR = `0x455552${"00".repeat(29)}`;

const bytes = (hex: string): Uint8Array => bytesFromHash(hex) as Uint8Array;

/**
 * The round as the engine played it, its start signed with `signed` applied and
 * under `domain`; `change` edits the body last.
 */
export const startBody = async (
  signed: Readonly<Record<string, string | number>> = {},
  change?: (body: Json) => void,
  domain = DRAW_DOMAIN,
): Promise<{ body: Json; signer: string }> => {
  const commitment = await tableCommitment([
    { id: 1n, weight: 1n, payoutMultiplier: 200n },
  ]);
  const clientSeed = `0x${"59".repeat(32)}`;
  const draft = await bodyWith({
    seed: "00".repeat(32),
    table: [ROW],
    drawn: { index: 0, multiplierMilli: ROW.multiplierMilli },
    merkleRoot: hashFromBytes(commitment.merkleRoot),
    entryCount: 1,
    totalWeight: "1",
  });
  const reveal = asRecord(draft["reveal"]);
  const secret = String(reveal["roundSecret"]);
  reveal["seed"] = hashFromBytes(
    await bookSeedOf(
      bytes(ROUND),
      bytes(VALUE_A.hex),
      bytes(secret),
      bytes(clientSeed),
    ),
  );
  const playerStart = {
    round: ROUND,
    session: `0x${"0a".repeat(16)}${"00".repeat(16)}`,
    currency: EUR,
    stake: String(asRecord(draft["bet"])["amount"]),
    secretHash: String(asRecord(draft["commitment"])["roundSecretHash"]),
    clientSeed,
    cluster: MAINNET_HEX,
    slot: SLOT.toString(),
    blockhash: VALUE_A.hex,
    slotSource: 1,
    ...signed,
  };
  const key = createSigner();
  const typed = { name: "SuperEngine", version: "1", ...domain };
  const { startHash, signature } = signPlayerStart(
    typed,
    playerStart as unknown as PlayerStart,
    key.sign,
  );
  draft["entropy"] = {
    source: "solana",
    chainId: 101,
    block: Number(SLOT),
    value: VALUE_A.hex,
  };
  draft["signedStart"] = { playerStart, signature };
  Object.assign(asRecord(draft["book"]), {
    actionKey: key.address.toLowerCase(),
    resultHash: resultHashOf(
      ROUND,
      String(asRecord(draft["game"])["packageHash"]),
      0n,
      BigInt(String(asRecord(draft["payout"])["amount"])),
      startHash,
    ),
  });
  change?.(draft);
  key.destroy();
  return { body: draft, signer: key.address.toLowerCase() };
};
