// The vendored round's Snapshots (player-seed-round.ts): the
// `snapshot-v2/valid/` documents, laid over with the signed commitment.

import type { ReceiptWire, SeedCase } from "./player-seed-round.ts";
import { at, clone, type Json } from "./player-seed-source.ts";
import { snapshotV2Input } from "./vectors.ts";

// ---- The Snapshots: the vendored `snapshot-v2/valid/` documents, laid over.

export const DECIMALS = 6;
const MAX_UINT128 = (2n ** 128n - 1n).toString();

const grouped = (digits: string): string =>
  digits.replaceAll(/\B(?=(\d{3})+(?!\d))/gu, ",");

/** An `Amount` of `value` base units of the round's currency. */
export const amountOf = (value: string, currency: string): Json => {
  const units = BigInt(value);
  const scale = 10n ** BigInt(DECIMALS);
  const whole = (units / scale).toString();
  const cents = ((units % scale) / 10_000n).toString().padStart(2, "0");
  return {
    value,
    decimals: DECIMALS,
    unit: currency,
    normalized: Number(units) / Number(scale),
    formatted: `$${grouped(whole)}.${cents}`,
  };
};

/** The session the Snapshots name: the redeem answers it (redeemAs). */
export const SESSION_ID = "ses_01927c5e8b3a7f219c4d5e6f7a8b9c0d";

export type Stage =
  | "idle"
  | "waiting"
  | "accepted"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

/** What a Snapshot's reveal shows: the engine's honest one, or a wrong one. */
export type Reveal = "honest" | "wrong-secret" | "wrong-seed-hash";

export type SnapshotOptions = {
  /** The Snapshot's `version`: per session, never going back (W-29). */
  readonly version: number;
  readonly reveal?: Reveal;
  /** The receipts the `start` member lists (`accepted` and `refused` stages). */
  readonly receipts?: readonly ReceiptWire[];
  /** The commitment as the engine shows it; the case's own when omitted. */
  readonly commitment?: Json;
};

const BASES: Readonly<Record<Stage, readonly [string, string]>> = {
  idle: ["config-lifecycle-idle", "book-lifecycle-idle"],
  waiting: [
    "config-lifecycle-starting-waiting",
    "book-lifecycle-starting-waiting",
  ],
  accepted: [
    "config-lifecycle-starting-accepted",
    "book-lifecycle-starting-waiting",
  ],
  active: ["config-lifecycle-active", "book-lifecycle-starting-waiting"],
  resolving: ["config-lifecycle-active", "book-lifecycle-starting-waiting"],
  won: ["config-lifecycle-won", "book-lifecycle-won"],
  lost: ["config-lifecycle-won", "book-lifecycle-won"],
  canceled: ["config-lifecycle-won", "book-lifecycle-won"],
};

const iso = (seconds: number): string =>
  new Date(seconds * 1000).toISOString().replace(".000Z", "Z");

const WRONG_SECRET = `0x${"04".repeat(32)}`;
const WRONG_SEED_HASH = `0x${"11".repeat(32)}`;

/** The round's `Snapshot` at `stage`, a `se.snapshot/2` document. */
export const snapshotAt = (
  round: SeedCase,
  stage: Stage,
  options: SnapshotOptions,
): Json => {
  const book = round.gameKind === "book";
  const base = clone(snapshotV2Input(BASES[stage][book ? 1 : 0])) as Json;
  const doc: Json = { ...base, version: options.version };
  const context = clone(at(doc, "context", "snapshot"));
  context["sessionId"] = SESSION_ID;
  doc["context"] = context;
  doc["bet"] = {
    // Ten bets: a short figure, as a player's balance reads at 320 CSS pixels
    // in any system face (a wider one wraps the bar's balance field).
    balance: amountOf((BigInt(round.stake) * 10n).toString(), round.currency),
    minBet: amountOf("1", round.currency),
    maxBet: amountOf(MAX_UINT128, round.currency),
    // The second is the stepper's "Raise bet": the stake the engine answers is
    // the first (the default).
    suggestedBets: [
      amountOf(round.stake, round.currency),
      amountOf((BigInt(round.stake) * 2n).toString(), round.currency),
    ],
    defaultBet: amountOf(round.stake, round.currency),
  };
  if (book) {
    const config = clone(at(doc, "config", "snapshot"));
    // The book's terms hash is its package hash (W-84, check 2).
    config["packageHash"] = round.termsHash;
    doc["config"] = config;
  }
  if (stage === "idle") return doc;
  doc["roundId"] = round.roundId;
  const proofs = clone(at(doc, "proofs", "snapshot"));
  proofs["commitment"] = clone(options.commitment ?? round.commitment);
  proofs["openingRecord"] = clone(round.openingRecord);
  const randomness = clone(at(proofs, "randomnessProof", "snapshot"));
  randomness["roundSecretHash"] = round.secretHash;
  const over = stage === "won" || stage === "lost";
  const unrevealed = stage === "canceled" || !over;
  if (unrevealed) {
    delete randomness["roundSecret"];
  } else {
    randomness["roundSecret"] =
      options.reveal === "wrong-secret" ? WRONG_SECRET : round.secret;
  }
  proofs["randomnessProof"] = randomness;
  if (!book && stage !== "waiting" && stage !== "canceled") {
    const seedHash =
      options.reveal === "wrong-seed-hash" ? WRONG_SEED_HASH : round.seedHash;
    proofs["fairnessProof"] = unrevealed
      ? { seedHash }
      : { seedHash, seed: round.roundSeed };
  } else {
    delete proofs["fairnessProof"];
  }
  doc["proofs"] = proofs;
  doc["start"] = {
    state:
      stage === "waiting"
        ? "waiting"
        : stage === "canceled"
          ? "refused"
          : "accepted",
    deadline: iso(round.startDeadline),
    receipts: stage === "waiting" ? [] : [...(options.receipts ?? [])],
  };
  if (stage === "resolving") doc["status"] = "resolving";
  if (stage === "canceled") {
    doc["status"] = "canceled";
    delete doc["payout"];
    delete doc["step"];
  }
  if (stage === "won" || stage === "lost") {
    const payout = stage === "won" ? BigInt(round.stake) * 2n : 0n;
    doc["payout"] = amountOf(payout.toString(), round.currency);
    if (stage === "lost") doc["status"] = "lost";
  }
  return doc;
};
