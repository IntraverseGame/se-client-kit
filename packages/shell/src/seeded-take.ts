// Reading a Snapshot of a player-seed round in (W-84, W-86, W-87): the
// commitment is checked once, a receipt the Snapshot carries is taken as the
// answer would be, the config round's transcript opens on `T_0`, and the
// revealed `s` is checked once.

import type { Bytes32 } from "@intraverse/se-client-signing";
import {
  seedHashOf,
  type ValidSnapshotV2,
} from "@intraverse/se-client-snapshot";

import { roundIdBytes32 } from "./bytes32-text.ts";
import { ShellError } from "./errors.ts";
import { checkCommitment } from "./seeded-checks.ts";
import {
  checkAgreement,
  fail,
  failed,
  type SeededCore,
  stored,
} from "./seeded-core.ts";
import { openTranscript } from "./seeded-open.ts";
import {
  type CheckedReceipt,
  checkReceipt,
  checkReveal,
  receiptOutcome,
} from "./seeded-receipt.ts";
import { isRoundOver, isStale } from "./snapshot-reading.ts";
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

// W-87: a Snapshot that names another `seedHash` than the one `T_0` was made
// from is wrong, whatever its status.
const checkSeedHash = (c: SeededCore, snapshot: ValidSnapshotV2): void => {
  const seedHash = seedHashOf(snapshot);
  if (
    c.seedHash !== undefined &&
    seedHash !== undefined &&
    seedHash !== c.seedHash
  ) {
    fail(c, { check: "reveal", reason: "seed-hash" });
  }
};

// Whether `snapshot` is older than the round held. A lower `version` is (W-29).
// So is, whatever its `version`, one that goes back in the round: not over
// after it is over, `starting` after play, or a lower `step`; and, while a move
// is being sent, the board it was signed on (an older state can carry a higher `version`).
const behind = (
  c: SeededCore,
  snapshot: ValidSnapshotV2,
  sending: boolean,
): boolean => {
  const { latest } = c;
  if (isStale(snapshot, latest)) return true;
  if (isRoundOver(snapshot)) return false;
  if (isRoundOver(latest)) return true;
  if (snapshot.status === "starting") return latest.status !== "starting";
  const step = snapshot.step ?? 0;
  const held = latest.step ?? 0;
  return (
    step < held ||
    (step === held &&
      sending &&
      snapshot.status === "active" &&
      // A refused move (`stale`, W-19) is settled by this very read.
      c.signer?.phase() !== "stale")
  );
};

/**
 * Takes a Snapshot of the round in: every check it can decide. `false` for one
 * older than the round held (`behind`), which is kept apart and decides
 * nothing. `sending`: a move or cash-out is on its way.
 */
export const readIn = (
  c: SeededCore,
  snapshot: ValidSnapshotV2,
  sending = false,
): boolean => {
  if (behind(c, snapshot, sending)) {
    checkSeedHash(c, snapshot);
    return false;
  }
  if (c.board !== undefined) c.board = "read";
  c.latest = snapshot;
  takeCommitment(c, snapshot);
  checkTerms(c, snapshot);
  adoptReceipt(c, snapshot);
  openTranscript(c);
  c.signer?.observe(snapshot);
  checkRevealed(c, snapshot);
  // After the reveal check, which keeps `s` for the verify link first.
  checkSeedHash(c, snapshot);
  checkAgreement(c, snapshot);
  return true;
};
