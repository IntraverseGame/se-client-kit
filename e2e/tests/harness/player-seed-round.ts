// The player-seed rounds of the e2e suite (RFC-009, W-82 to W-90, T-67, T-68):
// the rounds of the vendored `round-commitment/v1` and `player-start/v2`
// vectors and the kernel's `round-seed` file, laid over the vendored
// `snapshot-v2/valid/` documents, all read at run time through `contracts`'
// test-only entry (vectors.ts).
//
// Why those rounds: the suite may not import `signing`, and Node has no
// Keccak-256 or secp256k1 signer the harness could use without a new
// dependency, so the harness signs nothing. The engine's `RoundCommitment` and
// `StartReceipt` are the vendored vectors' (the runtime signer 0x2B5A..., the
// registry domains, the round, the seed hash, the start deadline, and each
// start's digest all theirs), and the start the Wrapper signs must be the
// vector's `PlayerSeedStart` for a receipt to be the vector's: the player seed
// is the vector's `fresh` (a scripted draw) and the typed text its `typed`.
// The `snapshot-v2/valid/` documents carry placeholder signatures, so only
// their shape is used: each is laid over with the signed commitment.
//
// What the vectors give, and what they do not:
// - `config` (the config commitment, domain 0x1111...): a signed commitment, a
//   start, and a receipt of each result the vectors hold (accepted, late, seed
//   mismatch); a config round plays to its end, with the round seed's hash the
//   kernel's `round-seed` file gives.
// - `config-typed` (`typed-1-byte`): the same round with the typed text "a": a
//   signed commitment and start, and no receipt.
// - `book` (the book commitment, domain 0x2222...): a signed commitment and no
//   receipt: no vector holds a receipt for a start under the draw registry's
//   domain (the only receipt for a book domain, `wrong-domain-theOtherKindOfRegistry`,
//   is the config start's digest signed there).
// - `book-typed` (`typed-64-bytes`): the draw registry's 64-byte typed seed,
//   with the same limit.
// - `book-on-config`: a book game's Snapshot (`playback`, a `NewDrawRound`
//   record) over the config round's commitment and receipts, with the
//   configuration pinning that domain as `drawRegistryDomain`, the only way a
//   book round reaches an accepted receipt from vendored values. Its record
//   hash is the config record's, not the book record's: the Wrapper keeps the
//   record hash and never recomputes it (V-38 does, on the verify page, whose
//   specs use the config round).
// What this cannot show: that a signature recovers to the session's key (the
// session's key is the vectors' action key, the secp256k1 scalar 1, which the
// vectors name by its address only; the signing package's own tests verify
// it), and that the engine refuses a start whose signature is wrong. Nothing
// here is secret: every value is public, and the action key is public by
// construction.

import { readFileSync } from "node:fs";

import {
  type Json,
  asciiOf,
  at,
  bookRecordOnConfig,
  lower,
  openingRecordOf,
  RECEIPTS,
  receiptWire,
  seedOf,
  sourceOf,
  text,
  uuidOf,
  named,
} from "./player-seed-source.ts";
import { playerStartV2File } from "./vectors.ts";

export type SeedCaseName =
  | "demo"
  | "config"
  | "config-typed"
  | "book"
  | "book-typed"
  | "book-on-config";

/** One receipt as the document spells it (the wire form). */
export type ReceiptWire = {
  readonly start: string;
  readonly standing: string;
  readonly result: number;
  readonly receivedAt: number;
  readonly signature: string;
};

/** One vendored round: what the engine commits to, and what the player sends. */
export type SeedCase = {
  readonly name: SeedCaseName;
  /** The game kind the Snapshots show. */
  readonly gameKind: "config" | "book";
  /** The round's id (`roundId`) and its bytes32 form. */
  readonly roundId: string;
  readonly round: string;
  /** The registry domain the commitment and receipts are signed under. */
  readonly registry: {
    readonly chainId: number;
    readonly verifyingContract: string;
  };
  /** The engine's key: the configuration's `runtimeSigner`. */
  readonly runtimeSigner: string;
  /** The session's action key, as the commitment names it (lowercase). */
  readonly actionKey: string;
  /** The commitment as the Snapshot shows it. */
  readonly commitment: Json;
  /** The opening record as the Snapshot shows it. */
  readonly openingRecord: Json;
  readonly commitmentDigest: string;
  readonly startDeadline: number;
  readonly stake: string;
  readonly currency: string;
  readonly termsHash: string;
  /** The player's seed parts: `fresh` (a scripted draw) and the typed text. */
  readonly fresh: string;
  readonly typed: string;
  readonly typedHex: string;
  readonly playerSeedHash: string;
  /**
   * The digest of the start the Wrapper signs, the receipts' `start`; none for
   * `book`, whose start under the draw registry's domain no vector holds.
   */
  readonly startDigest: string | undefined;
  /** The round's secret `s`, revealed at the end, and the hash it commits to. */
  readonly secret: string;
  readonly secretHash: string;
  /** The round seed and its hash (a config round's published `seedHash`). */
  readonly roundSeed: string | undefined;
  readonly seedHash: string | undefined;
  /** The receipts the vectors hold for this start, by name. */
  readonly receipts: {
    readonly accepted?: ReceiptWire;
    readonly late?: ReceiptWire;
    readonly seedMismatch?: ReceiptWire;
  };
};

/**
 * `demo`: the config round re-signed by the vectors' runtime key under the demo
 * domain (demo-round.json; packages/shell/src/demo-round-fixture.test.ts holds
 * the file to it). Its `runtimeSigner` is the demo signer.
 */
const demoCase = (): SeedCase => {
  const file = JSON.parse(
    readFileSync(`${import.meta.dirname}/demo-round.json`, "utf8"),
  ) as Pick<
    SeedCase,
    | "registry"
    | "runtimeSigner"
    | "commitment"
    | "commitmentDigest"
    | "startDigest"
  > & { readonly receipts: { readonly accepted: ReceiptWire } };
  return {
    ...seedCase("config"),
    name: "demo",
    registry: file.registry,
    runtimeSigner: file.runtimeSigner,
    commitment: file.commitment,
    commitmentDigest: file.commitmentDigest,
    startDigest: file.startDigest,
    receipts: { accepted: file.receipts.accepted },
  };
};

/** The vendored round `name`. */
export const seedCase = (name: SeedCaseName): SeedCase => {
  if (name === "demo") return demoCase();
  const source = sourceOf(name);
  const message = at(source.commitment, "message", name);
  const { domain } = source;
  const receiptsFile = playerStartV2File("start-receipts");
  const gameKind = name.startsWith("book") ? "book" : "config";
  const startMessage = at(source.start, "message", name);
  const typedHex = text(startMessage, "typed", name);
  const seed = seedOf(typedHex);
  const typed = Buffer.from(typedHex.slice(2), "hex").toString("utf8");
  const config = name === "config" || name === "book-on-config";
  const receipts = RECEIPTS();
  const record =
    name === "book-on-config"
      ? bookRecordOnConfig(openingRecordOf(source.record, false))
      : openingRecordOf(source.record, source.book);
  const commitmentMessage = {
    round: text(message, "round", name),
    recordHash: text(message, "recordHash", name),
    secretHash: text(message, "secretHash", name),
    playerSeedHash: text(message, "playerSeedHash", name),
    actionKey: lower(text(message, "actionKey", name)),
    currency: asciiOf(text(message, "currency", name)),
    stake: text(message, "stake", name),
    gameId: message["gameId"],
    gameVersion: message["gameVersion"],
    termsHash: text(message, "termsHash", name),
    startDeadline: Number(text(message, "startDeadline", name)),
  };
  return {
    name,
    gameKind: name === "book-on-config" ? "book" : gameKind,
    roundId: uuidOf(commitmentMessage.round),
    round: commitmentMessage.round,
    registry: {
      chainId: Number(domain["chainId"]),
      verifyingContract: lower(text(domain, "verifyingContract", name)),
    },
    runtimeSigner: lower(text(receiptsFile, "signer", "start-receipts")),
    actionKey: commitmentMessage.actionKey,
    commitment: {
      ...commitmentMessage,
      domain: {
        name: text(domain, "name", name),
        version: text(domain, "version", name),
        chainId: Number(domain["chainId"]),
        verifyingContract: lower(text(domain, "verifyingContract", name)),
      },
      signer: lower(text(receiptsFile, "signer", "start-receipts")),
      digest: text(source.commitment, "digest", name),
      signature: text(source.commitment, "signature", name),
    },
    openingRecord: record,
    commitmentDigest: text(source.commitment, "digest", name),
    startDeadline: commitmentMessage.startDeadline,
    stake: commitmentMessage.stake,
    currency: commitmentMessage.currency,
    termsHash: commitmentMessage.termsHash,
    fresh: text(startMessage, "fresh", name),
    typed,
    typedHex,
    playerSeedHash: commitmentMessage.playerSeedHash,
    startDigest:
      name === "book" ? undefined : text(source.start, "digest", name),
    secret: text(source.start, "secret", name),
    secretHash: commitmentMessage.secretHash,
    roundSeed: seed?.roundSeed,
    seedHash: seed?.seedHash,
    receipts: config
      ? {
          accepted: receiptWire(named(receipts, "accepted", "receipts")),
          late: receiptWire(named(receipts, "late", "receipts")),
          seedMismatch: receiptWire(
            named(receipts, "seed-mismatch", "receipts"),
          ),
        }
      : {},
  };
};

/** The seed part the Wrapper draws before each bet: the vector's `fresh`. */
export const freshBytes = (round: SeedCase): readonly number[] => [
  ...Buffer.from(round.fresh.slice(2), "hex"),
];
