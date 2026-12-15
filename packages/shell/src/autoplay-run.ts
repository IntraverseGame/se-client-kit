// Autoplay (RFC-005 section 6, W-61): a run of book-round starts the player
// asked for once, with its stop rules, kept in the shell so no money logic sits
// outside it (RFC-005 Q10). Each start is W-22's start, unchanged (a fresh
// `idempotencyKey`, the signer lock, the single resend), through the session's
// own start use case; a book round takes no input after it (W-50) and has
// nothing signed (W-51). The bet is the player's, fixed for the run, and each
// start copies its `AmountRequest` from the latest Snapshot's own `Amount` of
// that option (W-22, W-31). The next start goes only after the previous
// round's result was seen at least `minIntervalMs` before, and a `reveal`
// game's reveal of it ended (autoplay-wait.ts), and only while no
// stop rule holds, the player's optional loss and win limits on the run's net
// included (autoplay-net.ts), and only while the latest Snapshot's autoplay
// policy allows the run (autoplay-policy.ts): a Snapshot that removes the
// policy, or changes it so it no longer allows the run, stops it at once, the
// round in flight finishing. Every comparison of amounts is a `bigint`
// comparison in base units (W-34). The run lives in memory: nothing is stored,
// logged, or sent but the starts, and a reload never resumes it.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { type Amount, covers, offeredAmount } from "./autoplay-bet.ts";
import { createRunNet, readRequest, roomFor } from "./autoplay-net.ts";
import { snapshotAllows } from "./autoplay-policy.ts";
import { stopOfRead } from "./autoplay-stops.ts";
import type {
  AutoplayBegin,
  AutoplayRefusal,
  AutoplayRequest,
  AutoplayState,
  AutoplayStop,
} from "./autoplay-types.ts";
import { type AutoplayWaitPorts, createAutoplayWait } from "./autoplay-wait.ts";
import type { Bet } from "./round-types.ts";
import type { SessionRead } from "./session-types.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/**
 * The parts of the session the run uses, and its wait: the interval, then a
 * `reveal` game's reveal (autoplay-wait.ts).
 */
export type AutoplayPorts = {
  /** The session's latest accepted Snapshot. */
  readonly latest: () => ValidSnapshotV2 | undefined;
  /** The payout a book start's answer gave the held round `roundId` (W-86). */
  readonly early: (roundId: string | undefined) => Amount | undefined;
  /** The session's start use case (W-22). */
  readonly start: (bet: Bet) => Promise<SessionRead>;
  readonly closed: () => boolean;
  /** Rounds in flight (RFC-011 I; a pre-`hello` bet too): a run needs none. */
  readonly inFlight?: () => number;
  /** Hands a start's answer to the UI. */
  readonly answer: (read: SessionRead) => void;
} & AutoplayWaitPorts;

export type AutoplayRun = {
  readonly begin: (request: AutoplayRequest) => AutoplayBegin;
  /** A stop only the page can see: the player's, or the page hidden. */
  readonly stop: (reason: AutoplayStop) => void;
  /** Every answer the session gives, so the run sees each read. */
  readonly see: (read: SessionRead) => void;
  readonly state: () => AutoplayState;
  readonly running: () => boolean;
  readonly onState: (listener: (state: AutoplayState) => void) => () => void;
};

const refuse = (refusal: AutoplayRefusal): AutoplayBegin =>
  Object.freeze({ ok: false, refusal });

const IDLE: AutoplayState = Object.freeze({ kind: "idle" });

/** The run of one session; at most one goes at a time. */
export const createAutoplayRun = (ports: AutoplayPorts): AutoplayRun => {
  const listeners = new Set<(state: AutoplayState) => void>();
  let state: AutoplayState = IDLE;
  let request: AutoplayRequest | undefined;
  let started = 0;
  // The round the run's last start opened, and whether its result came.
  let awaited: string | undefined;
  let inFlight = false;
  const wait = createAutoplayWait(ports);
  // The run's net and the player's limits on it. Memory only; never logged.
  const net = createRunNet();

  const publish = (next: AutoplayState): void => {
    state = Object.freeze(next);
    for (const listener of listeners) listener(state);
  };

  const running = (): boolean => state.kind === "running";

  const stop = (reason: AutoplayStop): void => {
    if (!running()) return;
    wait.cancel();
    awaited = undefined;
    publish({ kind: "stopped", reason, started });
  };

  const next = (): void => {
    if (!running() || request === undefined) return;
    if (ports.closed()) {
      stop("session-ended");
      return;
    }
    if (state.kind === "running" && state.left === 0) {
      stop("count");
      return;
    }
    const latest = ports.latest();
    const amount =
      latest === undefined ? undefined : offeredAmount(latest, request.bet);
    if (latest === undefined || amount === undefined) {
      stop("bet-not-offered");
      return;
    }
    // The latest Snapshot's policy still allows the run (W-61).
    if (!snapshotAllows(latest, request)) {
      stop("policy");
      return;
    }
    const limit = net.stopBefore(amount);
    if (limit !== undefined) {
      stop(limit);
      return;
    }
    if (!covers(latest, amount)) {
      stop("balance");
      return;
    }
    started += 1;
    net.staked(amount);
    inFlight = true;
    awaited = undefined;
    publish({
      kind: "running",
      count: request.count,
      left: request.count - started,
    });
    // Each start copies its bet from the latest Snapshot's own `Amount`.
    const bet: Bet = {
      value: amount.value,
      unit: amount.unit,
      decimals: amount.decimals,
    };
    void ports.start(bet).then(
      answer => {
        // Only the start's own answer names the round the run waits on: a
        // read that landed while it was in flight (the previous round's
        // result, say) never does (W-61).
        inFlight = false;
        const round =
          answer.kind === "snapshot" ? answer.snapshot.roundId : undefined;
        if (round !== undefined) awaited = round;
        see(answer);
        // A start answered with no round to wait on would leave the run
        // waiting for ever: a void back to `idle` ends it, anything else is
        // an error. A named round may already be over (a book round's result
        // comes with its start), and `see` has armed the next start then.
        if (running() && round === undefined && answer.kind === "snapshot") {
          stop(answer.snapshot.status === "idle" ? "round-ended" : "error");
        }
        ports.answer(answer);
        return null;
      },
      () => {
        inFlight = false;
        stop("error");
        // The generic error: the start failed with no answer to show.
        ports.answer(
          Object.freeze({ kind: "refused", reason: "use-case-failed" }),
        );
        return null;
      },
    );
  };

  /**
   * The run's round reached its result: a limit it reached stops the run at
   * once (W-61); otherwise the next start waits the interval.
   */
  const resulted = (result: ValidSnapshotV2): void => {
    // One timer at a time: a second read of the result arms nothing more.
    if (wait.armed()) return;
    if (request === undefined || state.kind !== "running") return;
    const round = awaited;
    awaited = undefined;
    if (state.left === 0) {
      stop("count");
      return;
    }
    // The win limit needs no bet; the loss limit, the bet still offered.
    const amount = offeredAmount(result, request.bet);
    const limit = net.winReached()
      ? "win-limit"
      : amount === undefined
        ? undefined
        : net.stopBefore(amount);
    if (limit !== undefined) {
      stop(limit);
      return;
    }
    wait.arm(next, request.minIntervalMs, round);
  };

  // A payout the run cannot read in its bet's currency fails closed.
  const creditOf = (result: { readonly payout?: Amount }): boolean => {
    const credited = net.credit(result);
    if (!credited) stop("error");
    return credited;
  };

  const seeSnapshot = (snapshot: ValidSnapshotV2): void => {
    // While a start is in flight, its own answer decides (above): a read that
    // lands meanwhile is of an earlier round, or of this one before the
    // answer, and arms nothing.
    if (inFlight || awaited === undefined) return;
    if (snapshot.roundId !== awaited) {
      // The round went back to `idle` with no result: a void (W-54).
      if (snapshot.status === "idle") stop("round-ended");
      return;
    }
    // A result from the start's answer (W-86) counts as the read's would.
    const early = ports.early(snapshot.roundId);
    if (snapshot.status === "won" || snapshot.status === "lost") {
      if (creditOf(snapshot)) resulted(snapshot);
    } else if (isRoundOver(snapshot)) {
      stop("round-ended");
    } else if (early !== undefined && creditOf({ payout: early })) {
      resulted(snapshot);
    }
  };

  const see = (read: SessionRead): void => {
    if (!running()) return;
    const reason = stopOfRead(read);
    if (reason !== undefined) {
      stop(reason);
      return;
    }
    if (read.kind !== "snapshot") return;
    // A policy that no longer allows the run stops it at once (W-61): the
    // latest accepted Snapshot's, never an older read's (an earlier round's
    // read that lands after the next round's newer Snapshot, W-86).
    const latest = ports.latest();
    const policyOf =
      latest !== undefined && latest.version > read.snapshot.version
        ? latest
        : read.snapshot;
    if (request !== undefined && !snapshotAllows(policyOf, request)) {
      stop("policy");
      return;
    }
    seeSnapshot(read.snapshot);
  };

  const begin = (wanted: AutoplayRequest): AutoplayBegin => {
    const limits = readRequest(wanted);
    if (limits === undefined) return refuse("invalid-request");
    if (ports.closed()) return refuse("closed");
    if (running()) return refuse("busy");
    // A stopped run's start, or a round of the page, in flight (RFC-011 I).
    if (inFlight || (ports.inFlight?.() ?? 0) > 0) return refuse("busy");
    const latest = ports.latest();
    if (latest === undefined || latest.presentation !== "playback") {
      return refuse("not-book");
    }
    // Only what the latest Snapshot's autoplay policy allows (W-61).
    if (!snapshotAllows(latest, wanted)) return refuse("policy");
    const over =
      isRoundOver(latest) || ports.early(latest.roundId) !== undefined;
    if (latest.status !== "idle" && !over) {
      return refuse("busy");
    }
    const amount = offeredAmount(latest, wanted.bet);
    if (amount === undefined) return refuse("bet-not-offered");
    // A loss limit below the bet: not even the first round could start.
    if (!roomFor(limits, amount)) return refuse("loss-limit");
    if (!covers(latest, amount)) return refuse("balance");
    request = Object.freeze({ ...wanted });
    started = 0;
    net.reset(limits);
    awaited = undefined;
    publish({ kind: "running", count: wanted.count, left: wanted.count });
    next();
    return Object.freeze({ ok: true });
  };

  return Object.freeze({
    begin,
    stop,
    see,
    state: (): AutoplayState => state,
    running,
    onState: (listener: (next: AutoplayState) => void): (() => void) => {
      listeners.add(listener);
      return (): void => {
        listeners.delete(listener);
      };
    },
  });
};
