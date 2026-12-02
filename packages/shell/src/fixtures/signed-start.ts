// Test-only: a signed-start book round (W-75 to W-81). The engine's runtime key
// is drawn at run time from a seeded source, never written down, and the
// configuration pins its address; `StartIssued` and `StartReceived` are signed
// with it here, by their EIP-712 encodings. The draw registry domain, the
// secret hash, the fallback block, and the session id are synthetic values; the
// blockhashes of the kit's reads are well-formed base58 constants (the public
// Solana genesis hashes, reused as any 32 bytes).

import {
  type Bytes32,
  createSigner,
  type Domain,
  domainSeparator,
  keccak256,
  type Signer,
  typedDataDigest,
} from "@intraverse/se-client-signing";
import type { ValidSnapshot } from "@intraverse/se-client-snapshot";

import { base58Bytes32 } from "../base58.ts";
import { roundIdBytes32 } from "../bytes32-text.ts";
import type { ChainConfig } from "../chain-config.ts";
import { BOOK_ROUND_ID, bookInput } from "./book.ts";
import { accepted, configDocument } from "./chain-config.ts";
import {
  MAINNET_GENESIS,
  type SolanaScript,
  solanaOnly,
  TESTNET_GENESIS,
} from "./fake-solana-rpc.ts";
import { recordingRandom } from "./seeded.ts";
import { validated } from "./vectors.ts";

/** The engine's runtime key: the configuration's `runtimeSigner`. */
export const runtime: Signer = createSigner({ random: recordingRandom(7) });

export const DRAW = {
  chainId: 84_532,
  verifyingContract: "0xc3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3",
} as const;

export const drawDomain: Domain = {
  name: "SuperEngine",
  version: "1",
  chainId: BigInt(DRAW.chainId),
  verifyingContract: DRAW.verifyingContract,
};

/** The play-session fixture's session id, in `KeyDelegation.sessionId` form. */
export const SESSION: string = `ses_${"ab".repeat(16)}`;
export const SESSION_BYTES32: Bytes32 = `0x${"ab".repeat(16)}${"00".repeat(16)}`;
export const SECRET_HASH: Bytes32 = `0x${"5a".repeat(32)}`;
/** The play-session fixture's clock plus 10 s. */
export const EXPIRES_AT = "2026-10-16T12:00:10Z";
export const DEADLINE_MS: number = Date.parse(EXPIRES_AT);
export const FALLBACK: { readonly slot: string; readonly blockhash: string } = {
  slot: "312345678",
  blockhash: `0x${"fb".repeat(32)}`,
};
export const ROUND = roundIdBytes32(BOOK_ROUND_ID) as Bytes32;
/** The kit's blockhash (base58) and its `bytes32`. */
export const KIT_BLOCK: string = TESTNET_GENESIS;
export const KIT_BLOCK_HEX = base58Bytes32(KIT_BLOCK) as Bytes32;
export const CLUSTER_HEX = base58Bytes32(MAINNET_GENESIS) as Bytes32;
/** The bet every test starts (`ROUND_REQUEST`'s). */
export const BET: { readonly value: string; readonly unit: string } = {
  value: "100",
  unit: "EUR",
};
export const EUR_BYTES32: Bytes32 = `0x455552${"00".repeat(29)}`;

/** A production configuration with a `solana` source and the draw domain. */
export const signedStartConfig = (
  overrides: Readonly<Record<string, unknown>> = {},
): ChainConfig =>
  accepted(
    // An override of `undefined` leaves the field out.
    Object.fromEntries(
      Object.entries(
        configDocument({
          ...solanaOnly(3),
          runtimeSigner: runtime.address,
          drawRegistryDomain: DRAW,
          ...overrides,
        }),
      ).filter(([, value]) => value !== undefined),
    ),
  );

const hexOf = (bytes: Uint8Array): Bytes32 =>
  `0x${[...bytes].map(b => b.toString(16).padStart(2, "0")).join("")}`;

const bytesOf = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../gu) ?? [], b => Number.parseInt(b, 16));

const structHash = (type: string, words: readonly string[]): Bytes32 => {
  const typeHash = hexOf(keccak256(new TextEncoder().encode(type))).slice(2);
  return hexOf(keccak256(bytesOf(typeHash + words.join(""))));
};

const word = (value: bigint): string => value.toString(16).padStart(64, "0");

/** The runtime key's `StartIssued` signature (W-76). */
export const issuedSignature = (
  round: Bytes32,
  secretHash: Bytes32,
  expiresAt: bigint,
  signer: Signer = runtime,
): string =>
  signer.sign(
    typedDataDigest(
      domainSeparator(drawDomain),
      structHash(
        "StartIssued(bytes32 round,bytes32 secretHash,uint64 expiresAt)",
        [round.slice(2), secretHash.slice(2), word(expiresAt)],
      ),
    ),
  );

/** The runtime key's `StartReceived` signature (W-80). */
export const receiptSignature = (
  round: Bytes32,
  startHash: Bytes32,
  signer: Signer = runtime,
): string =>
  signer.sign(
    typedDataDigest(
      domainSeparator(drawDomain),
      structHash("StartReceived(bytes32 round,bytes32 startHash)", [
        round.slice(2),
        startHash.slice(2),
      ]),
    ),
  );

export type StartEdit = {
  readonly stake?: string;
  readonly expiresAt?: string;
  readonly issued?: string;
  readonly sessionId?: string;
  readonly fallback?: { readonly slot: string; readonly blockhash: string };
  readonly version?: number;
};

/** A `starting` book Snapshot input of the round carrying `start`. */
export const startingInput = (
  edit: StartEdit = {},
): Record<string, unknown> => {
  const input = bookInput("starting", { proofs: false });
  (input["context"] as Record<string, unknown>)["sessionId"] =
    edit.sessionId ?? SESSION;
  const expiresAt = edit.expiresAt ?? EXPIRES_AT;
  const seconds = BigInt(
    Math.floor(Date.parse(expiresAt.replace(/\.[0-9]+Z$/u, "Z")) / 1000),
  );
  input["start"] = {
    secretHash: SECRET_HASH,
    stake: edit.stake ?? BET.value,
    fallback: edit.fallback ?? FALLBACK,
    expiresAt,
    issued: edit.issued ?? issuedSignature(ROUND, SECRET_HASH, seconds),
  };
  if (edit.version !== undefined) input["version"] = edit.version;
  return input;
};

export const startingSnapshot = (edit: StartEdit = {}): ValidSnapshot =>
  validated(startingInput(edit));

/** The round's `starting` after the start was taken: no `start`, a receipt. */
export const acknowledged = (
  receipt?: { readonly startHash: string; readonly signature: string },
  version = 3,
): ValidSnapshot => {
  const input = bookInput("starting", { proofs: false });
  (input["context"] as Record<string, unknown>)["sessionId"] = SESSION;
  input["version"] = version;
  if (receipt !== undefined) input["startReceipt"] = receipt;
  return validated(input);
};

/** Providers `s1` to `s3` at final slot `slot`, each with `KIT_BLOCK`. */
export const slotsAt = (
  slot: bigint | (() => bigint) = 1_000n,
): Record<string, SolanaScript> => ({
  s1: { slot, blockhash: KIT_BLOCK },
  s2: { slot, blockhash: KIT_BLOCK },
  s3: { slot, blockhash: KIT_BLOCK },
});
