// Opening a config round's transcript on `T_0` (W-86): from a Snapshot that
// shows `seedHash`, or, before any read, from the accepted start's answer.

import {
  type Bytes32,
  configTranscriptRoot,
} from "@intraverse/se-client-signing";
import {
  seedHashOf,
  type ValidSnapshotV2,
} from "@intraverse/se-client-snapshot";

import { ShellError } from "./errors.ts";
import type { SettledInitial } from "./round-types.ts";
import { failed, type SeededCore } from "./seeded-core.ts";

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
  const seedHash = seedHashOf(c.latest) as Bytes32 | undefined;
  if (seedHash === undefined) return;
  // The one place a player-seed round's `T_0` is made: the commitment passed
  // and the engine's receipt accepted this start.
  const initial = configTranscriptRoot(
    c.commitment.message.recordHash,
    seedHash,
  ) as SettledInitial;
  try {
    c.signer = c.options.session.openRound({
      roundId: c.roundId,
      round: c.round,
      initial,
      domain: c.commitment.domain,
    });
    c.transcriptRoot = initial;
    // Every later Snapshot must name the `seedHash` `T_0` was made from.
    c.seedHash = seedHash;
  } catch (error) {
    if (!(error instanceof ShellError)) throw error;
    return;
  }
  c.signer.observe(c.latest);
};

const HASH32 = /^0x[0-9a-f]{64}$/u;

/**
 * A config round whose start the answer accepted: the board opens on the
 * answer's `seedHash`, before any read (W-86). The state shown is the
 * `starting` Snapshot's, `active` at step 0 with its `version`. `false` when
 * the answer has no usable `seedHash` or the round cannot open: it waits for
 * the read.
 */
export const openFromAnswer = (c: SeededCore, answer: unknown): boolean => {
  const { latest } = c;
  const seedHash =
    typeof answer === "object" && answer !== null && "seedHash" in answer
      ? answer.seedHash
      : undefined;
  if (
    c.kind !== "config" ||
    c.stage !== "started" ||
    latest.status !== "starting" ||
    typeof seedHash !== "string" ||
    !HASH32.test(seedHash)
  ) {
    return false;
  }
  c.latest = Object.freeze({
    ...latest,
    status: "active",
    step: 0,
    currentMultiplier: 1,
    proofs: { ...latest.proofs, fairnessProof: { seedHash } },
    // The `starting` Snapshot moved to the open board: the schema's `active`.
  }) as unknown as ValidSnapshotV2;
  openTranscript(c);
  if (c.signer === undefined) {
    c.latest = latest;
    return false;
  }
  c.board = "unread";
  return true;
};
