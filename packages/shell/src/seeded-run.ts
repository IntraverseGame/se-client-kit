// W-86: sign the start once, store it, and send it until a verified receipt or
// the commitment's start deadline.

import type { Clock } from "@intraverse/se-client-play-client";
import type { Hex, PlayerSeedStart } from "@intraverse/se-client-signing";

import { ShellError } from "./errors.ts";
import { beforeDeadline } from "./seeded-checks.ts";
import {
  type SeededCore,
  failed,
  snapshotOver,
  stored,
} from "./seeded-core.ts";
import { deliverStart } from "./seeded-delivery.ts";
import { openFromAnswer } from "./seeded-open.ts";
import { answerResultOf } from "./seeded-result.ts";
import { expectedReceipt, takeReceipt } from "./seeded-take.ts";

// Read through a call: `takeReceipt` moves the stage, which the narrowing above
// does not see.
const started = (c: SeededCore): boolean => c.stage === "started";

export type RunDeps = {
  /** Reads the round (a failed read leaves the round as it is). */
  readonly refresh: () => Promise<void>;
  /** A start that could not be signed: nothing goes, the round stays unsigned. */
  readonly stopped: (error: Error) => void;
  /**
   * The start's answer gave the result, or a config round's open board (W-86):
   * the Snapshot is read in the background.
   */
  readonly resulted: () => void;
  /** A round of the page failed a check: this round is given up, unsigned. */
  readonly gaveUp: () => void;
  /**
   * Book: the receipt was accepted, the answer gave no result, and the read
   * after it did not show the round over (RFC-011 section D).
   */
  readonly noResult: () => void;
  /**
   * The start deadline passed with no receipt: the round is refused as late;
   * the newest is read before it shows (W-86), one that is not ends for the
   * page at once, unread (RFC-011 section F).
   */
  readonly expired: () => Promise<void>;
};

export const runStart = async (c: SeededCore, deps: RunDeps): Promise<void> => {
  const { options } = c;
  const checked = c.commitment;
  if (checked === undefined || failed(c) || c.stage !== "starting") return;
  if (!beforeDeadline(checked.deadline, options.clock.now())) {
    c.stage = "refused";
    c.refusal = "late";
    return;
  }
  const start: PlayerSeedStart = {
    round: checked.message.round,
    commitment: checked.digest,
    fresh: options.seed.fresh,
    typed: options.seed.typedHex,
  };
  // Belt and braces (W-88): after a failed check of the page, nothing signs,
  // and the round is given up so it never stays in flight.
  if (options.halted?.() === true) {
    deps.gaveUp();
    return;
  }
  let signed;
  try {
    signed = options.session.signSeedStart(checked.domain, start);
  } catch (error) {
    // The signer lock lost, the session ended, or a second start for the
    // round: nothing is signed, and the round fails closed.
    if (error instanceof ShellError) {
      deps.stopped(error);
      return;
    }
    throw error;
  }
  c.startHash = signed.startHash;
  // Stored before it is first sent (W-85).
  const kept = stored(c, {
    start: { message: start, signature: signed.signature as Hex },
  });
  const expected = expectedReceipt(c);
  if (!kept || expected === undefined) return;
  const delivered = await deliverStart({
    transport: options.transport,
    clock: options.clock,
    roundId: c.roundId,
    body: {
      commitment: start.commitment,
      fresh: start.fresh,
      typed: start.typed,
      signature: signed.signature,
    },
    deadline: checked.deadline,
    expected,
    stop: () => options.ended() || failed(c) || c.receipt !== undefined,
    onProblem: found => {
      c.problem = found;
    },
  });
  if (delivered.kind === "receipt") {
    takeReceipt(c, delivered.receipt);
    // Book, the receipt accepted (1), and a valid `draw` and `payout`: the
    // result is the answer's, and the round is over for the Wrapper now; the
    // session reads the Snapshot in the background for W-87 (W-86).
    const result =
      c.kind === "book" &&
      started(c) &&
      c.receipt?.message.result === 1 &&
      !failed(c) &&
      !snapshotOver(c)
        ? answerResultOf(delivered.answer)
        : undefined;
    if (result !== undefined) {
      c.result = result;
      deps.resulted();
      return;
    }
    if (options.ended()) return;
    // Config: the answer's `seedHash` opens the board at once (W-86).
    if (openFromAnswer(c, delivered.answer)) {
      deps.resulted();
      return;
    }
    // Book: the Snapshot shows the result; config: it gives `seedHash`, and
    // `T_0` follows (W-86).
    await deps.refresh();
    // Book, the receipt accepted, and still no result: only a read can show
    // it, and a read shows only the newest round (RFC-011 section D).
    if (
      c.kind === "book" &&
      started(c) &&
      c.receipt?.message.result === 1 &&
      c.result === undefined &&
      !failed(c) &&
      !snapshotOver(c)
    ) {
      deps.noResult();
    }
  } else if (delivered.kind === "deadline" && c.receipt === undefined) {
    // No receipt by the deadline: stop resending (W-86); the round decides
    // whether it is read (RFC-011 section F).
    c.stage = "refused";
    c.refusal = "late";
    await deps.expired();
  }
};

/** The first wait for a commitment that is not in the bet's answer (W-84). */
export const COMMITMENT_POLL_FIRST_MS = 500;
export const COMMITMENT_POLL_MAX_MS = 2_000;
/**
 * How long `begin` waits for a commitment (W-84): 30 s. The newest round still
 * takes up a later one (W-86); a round that is not the newest is given up
 * (RFC-011 section B).
 */
export const COMMITMENT_WAIT_MS = 30_000;

const sleep = (clock: Clock, ms: number): Promise<void> =>
  new Promise(resolve => {
    clock.setTimeout(resolve, ms);
  });

/** Polls the round until it shows its commitment, fails, or the wait is over. */
export const waitForCommitment = async (
  c: SeededCore,
  refresh: () => Promise<void>,
): Promise<void> => {
  let wait = COMMITMENT_POLL_FIRST_MS;
  let waited = 0;
  while (
    c.commitment === undefined &&
    !failed(c) &&
    !c.options.ended() &&
    c.options.halted?.() !== true &&
    waited < COMMITMENT_WAIT_MS
  ) {
    // oxlint-disable-next-line no-await-in-loop -- the polls are in turn
    await sleep(c.options.clock, wait);
    waited += wait;
    // oxlint-disable-next-line no-await-in-loop -- the polls are in turn
    await refresh();
    wait = Math.min(wait * 2, COMMITMENT_POLL_MAX_MS);
  }
};
