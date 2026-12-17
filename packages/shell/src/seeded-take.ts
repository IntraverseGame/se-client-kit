// Reading a Snapshot of a player-seed round in (W-84, W-86, W-87): the
// commitment is checked once, a receipt the Snapshot carries is taken as the
// answer would be, the config round's transcript opens on `T_0`, and the
// revealed `s` is checked once.

import {
  type Bytes32,
  configTranscriptRoot,
} from "@intraverse/se-client-signing";
import {
  seedHashOf,
  type ValidSnapshotV2,
} from "@intraverse/se-client-snapshot";

import { roundIdBytes32 } from "./bytes32-text.ts";
import { ShellError } from "./errors.ts";
import type { SettledInitial } from "./round-types.ts";
import { checkCommitment } from "./seeded-checks.ts";
import {
  checkAgreement,
  fail,
  failed,
  type SeededCore,
  stored,
} from "./seeded-core.ts";
import {
  type CheckedReceipt,
  checkReceipt,
  checkReveal,
  receiptOutcome,
} from "./seeded-receipt.ts";
import { isStale } from "./snapshot-reading.ts";
import { expectedStake } from "./start-inputs.ts";

export const createCore = (
  options: SeededCore["options"],
  first: ValidSnapshotV2,
): SeededCore => {
  const round = roundIdBytes32(first.roundId ?? "");
  if (round === undefined) throw new ShellError("invalid-input");
  return {
    options,
    roundId: first.roundId ?? "",
    round: round as Bytes32,
    kind: first.config.kind === "book" ? "book" : "config",
    latest: first,
    stage: "awaiting-commitment",
    revealChecked: false,
    newest: -1,
    agreementChecked: false,
  };
};

const askOf = (
  c: SeededCore,
  snapshot: ValidSnapshotV2,
): Parameters<typeof checkCommitment>[1] | undefined => {
  const { config } = snapshot;
  const { request, seed } = c.options;
  const cost =
    config.kind === "book"
      ? c.options.modeCost({
          packageHash: config.packageHash,
          mode: config.model,
        })
      : "1";
  const stake =
    cost === undefined ? undefined : expectedStake(request.bet.value, cost);
  if (stake === undefined) return undefined;
  return {
    kind: c.kind,
    roundId: c.roundId,
    stake,
    currency: request.bet.unit,
    actionKey: request.actionKey.toLowerCase() as Bytes32,
    playerSeedHash: seed.playerSeedHash,
    game: c.options.game(),
    ...(config.kind === "book"
      ? { termsHash: config.packageHash as Bytes32 }
      : {}),
  };
};

/**
 * The expectation a receipt is checked against; none before the start is
 * signed.
 */
export const expectedReceipt = (
  c: SeededCore,
): Parameters<typeof checkReceipt>[1] | undefined =>
  c.commitment === undefined || c.startHash === undefined
    ? undefined
    : {
        domain: c.commitment.domain,
        signer: c.commitment.signer,
        round: c.round,
        startHash: c.startHash,
      };

// A config game: once the start is accepted and the Snapshot shows `seedHash`,
// `T_0` comes from the commitment's record hash, and the signed-action chain
// of W-20 to W-24 goes on (W-86).
export const openTranscript = (c: SeededCore): void => {
  if (
    c.kind !== "config" ||
    c.signer !== undefined ||
    c.commitment === undefined ||
    c.receipt?.message.result !== 1 ||
    failed(c) ||
    c.options.session.state() !== "signing"
  ) {
    return;
  }
  const seedHash = seedHashOf(c.latest);
  if (seedHash === undefined) return;
  // The one place a player-seed round's `T_0` is made: the commitment passed
  // and the engine's receipt accepted this start.
  const initial = configTranscriptRoot(
    c.commitment.message.recordHash,
    seedHash as Bytes32,
  ) as SettledInitial;
  try {
    c.signer = c.options.session.openRound({
      roundId: c.roundId,
      round: c.round,
      initial,
      domain: c.commitment.domain,
    });
    c.transcriptRoot = initial;
  } catch (error) {
    if (!(error instanceof ShellError)) throw error;
    return;
  }
  c.signer.observe(c.latest);
};

/** A verified receipt: stored, and decided by its result (W-86). */
export const takeReceipt = (c: SeededCore, checked: CheckedReceipt): void => {
  if (c.receipt !== undefined || c.commitment === undefined || failed(c))
    return;
  c.receipt = checked;
  // An answer that was no receipt is no longer the start's state.
  delete c.problem;
  // Kept as evidence; a store that refuses it loses nothing the round runs on.
  c.options.store.update(c.options.evidenceId, {
    receipt: { message: checked.message, signature: checked.signature },
  });
  const outcome = receiptOutcome(checked.message, c.commitment.deadline);
  if (outcome === "accepted") {
    // A receipt after a late refusal (its answer was lost): the start was taken.
    delete c.refusal;
    c.stage = "started";
    openTranscript(c);
  } else if (outcome === "refused") {
    c.stage = "refused";
    c.refusal = "late";
  } else {
    fail(c, { check: "receipt", result: checked.message.result });
  }
};

// A receipt the Snapshot carries for the start the shell signed counts as one
// the answer would have (W-86): the answer may have been lost.
const adoptReceipt = (c: SeededCore, snapshot: ValidSnapshotV2): void => {
  const expected = expectedReceipt(c);
  if (c.receipt !== undefined || expected === undefined) return;
  for (const candidate of snapshot.start?.receipts ?? []) {
    const checked = checkReceipt(candidate, expected);
    if (checked !== undefined) {
      takeReceipt(c, checked);
      return;
    }
  }
};

// W-84: the first Snapshot that carries the commitment is checked, once.
const takeCommitment = (c: SeededCore, snapshot: ValidSnapshotV2): void => {
  if (
    c.commitment !== undefined ||
    failed(c) ||
    snapshot.proofs === undefined
  ) {
    return;
  }
  const ask = askOf(c, snapshot);
  const checked =
    ask === undefined
      ? "stake"
      : checkCommitment(snapshot, ask, c.options.config, c.options.clock.now());
  if (typeof checked === "string") {
    fail(c, { check: "commitment", reason: checked });
    return;
  }
  // Stored before the start is signed (W-85).
  const kept = stored(c, {
    commitment: { message: checked.message, signature: checked.signature },
    kind: c.kind,
  });
  if (!kept) return;
  c.options.pinGame({
    gameId: checked.message.gameId,
    gameVersion: checked.message.gameVersion,
  });
  c.commitment = checked;
  c.stage = "starting";
};

// W-52: a book round's package hash is the commitment's terms hash in every
// Snapshot, not only in the one that carried the commitment.
const checkTerms = (c: SeededCore, snapshot: ValidSnapshotV2): void => {
  if (
    c.commitment === undefined ||
    failed(c) ||
    snapshot.config.kind !== "book" ||
    snapshot.config.packageHash.toLowerCase() ===
      c.commitment.message.termsHash.toLowerCase()
  ) {
    return;
  }
  fail(c, { check: "commitment", reason: "terms" });
};

// W-87: the revealed `s` is checked once, against the commitment.
const checkRevealed = (c: SeededCore, snapshot: ValidSnapshotV2): void => {
  const secret = snapshot.proofs?.randomnessProof.roundSecret;
  if (
    c.revealChecked ||
    failed(c) ||
    secret === undefined ||
    c.commitment === undefined
  ) {
    return;
  }
  // `s` is public once revealed; kept for the verify link (W-98) even when the
  // check fails, so the link shows what the player saw.
  c.options.store.update(c.options.evidenceId, { secret: secret as Bytes32 });
  const reason = checkReveal({
    kind: c.kind,
    round: c.round,
    secret: secret as Bytes32,
    secretHash: c.commitment.message.secretHash,
    playerSeed: c.options.seed.playerSeed,
    seedHash: seedHashOf(snapshot) as Bytes32 | undefined,
  });
  if (reason !== undefined) {
    fail(c, { check: "reveal", reason });
    return;
  }
  c.revealChecked = true;
};

/**
 * Takes a Snapshot of the round in: every check it can decide. `false` for a
 * read older than the one held, which is kept apart and decides nothing.
 */
export const readIn = (c: SeededCore, snapshot: ValidSnapshotV2): boolean => {
  if (isStale(snapshot, c.latest)) return false;
  c.latest = snapshot;
  takeCommitment(c, snapshot);
  checkTerms(c, snapshot);
  adoptReceipt(c, snapshot);
  openTranscript(c);
  c.signer?.observe(snapshot);
  checkRevealed(c, snapshot);
  checkAgreement(c, snapshot);
  return true;
};
