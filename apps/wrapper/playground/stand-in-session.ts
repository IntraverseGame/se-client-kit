// The playground's scripted stand-in for the shell's `PlaySession` (RFC-013
// decision 46, as amended): only the Play API and signing are faked. Its rounds
// are `contracts`' `se.snapshot/2` vectors, given a rising `version` and a
// round id of their own per round; its game mount is the shell's real
// controller bridge, mounted as the session's own mount does it, with every
// message both ways shown on the page. A run of autoplay (stand-in-autoplay.ts)
// and the reveal hold with its 10 s cap (stand-in-reveal.ts, W-101) are
// simulated as the shell's session behaves. Each round ends as the page's
// outcome says, its payout following the stake (stand-in-rounds.ts), from a
// balance the page may cap: a start above it is answered
// `INSUFFICIENT_FUNDS`. Offline, every call fails as a network failure;
// "verification failed" puts the round in the shell's failed-round state
// (W-88). Local only (playground/vite.config.ts).

import type {
  PlaySession,
  SessionRead,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";

import { v2Read } from "../src/fixtures/autoplay-reads.ts";
import {
  createFakeSession,
  problemRead,
} from "../src/fixtures/fake-session.ts";
import { createStandInRun } from "./stand-in-autoplay.ts";
import {
  clock,
  createStandInMount,
  type Direction,
  type GrantChoice,
} from "./stand-in-mount.ts";
import { createStandInReveal } from "./stand-in-reveal.ts";
import {
  FAILURE,
  type Outcome,
  roundOf,
  settle,
  withBalance,
} from "./stand-in-rounds.ts";

export type { Direction, GrantChoice };

export type RoundsChoice = "book" | "steps";

export type StandInOptions = {
  /** The studio's game: its origin is D, its path and query the game path. */
  readonly game: URL;
  readonly grant: GrantChoice;
  readonly rounds: RoundsChoice;
  readonly demo: boolean;
  /** How each round ends. */
  readonly outcome: Outcome;
  /** The balance at the open, base units; the idle vector's without it. */
  readonly balance?: bigint;
  /** Whether the page is online: offline, every call is a network failure. */
  readonly online: () => boolean;
  /** Every message the bridge sends to the game or hears from it. */
  readonly log: (direction: Direction, message: unknown) => void;
};

export type StandIn = {
  readonly session: PlaySession;
  /** Withdraws a grant in effect, as a failed W-106 self-check does. */
  readonly withdraw: () => void;
  /**
   * The round shown fails the shell's check (W-87's reveal check), or, with
   * none shown yet, the next round does.
   */
  readonly failVerification: () => void;
};

const NETWORK: SessionRead = { kind: "network" };

/** The vectors a round plays: idle, after the start, after a pick. */
const SCRIPTS: Readonly<
  Record<RoundsChoice, { idle: string; started: string; picked?: string }>
> = {
  book: { idle: "context-autoplay-book", started: "book-lifecycle-won" },
  steps: {
    idle: "context-autoplay-on",
    started: "config-lifecycle-active",
    picked: "config-lifecycle-won",
  },
};

export const createStandIn = (options: StandInOptions): StandIn => {
  const { game, log } = options;
  const script = SCRIPTS[options.rounds];
  const kind = options.rounds === "book" ? "book" : "config";
  let version = 0;
  let round = 0;
  // The round's stake, base units (W-34).
  let stake = 0n;
  let failNext = false;
  // A vector as the shell would hand it over, a later `version` each time.
  const vector = (name: string): ValidSnapshotV2 => {
    const read = v2Read(name);
    if (read.kind !== "snapshot") throw new TypeError(`${name}: no Snapshot`);
    const { snapshot } = read;
    version += 1;
    const context = options.demo
      ? { ...snapshot.context, mode: "demo" }
      : snapshot.context;
    const roundId =
      snapshot.roundId === undefined
        ? {}
        : {
            roundId: `${snapshot.roundId.slice(0, -12)}${round.toString(16).padStart(12, "0")}`,
          };
    return { ...snapshot, version, context, ...roundId } as ValidSnapshotV2;
  };
  const idle = vector(script.idle);
  let balance = options.balance ?? BigInt(idle.bet.balance.value);
  let current = withBalance(idle, balance);
  const fake = createFakeSession();
  const reveal = createStandInReveal(clock);
  // The shell's state of the round shown: held, over, or failed.
  const holdRound = (over: boolean, failed: boolean): void => {
    const { roundId } = current;
    if (roundId === undefined) return;
    const unit = current.bet.balance.unit;
    fake.setRound(roundOf({ roundId, stake, unit, kind, over, failed }));
    if (failed) fake.roundFailed({ roundId, failure: FAILURE });
  };
  // The latest Snapshot, with the balance, given to the game as the session
  // gives it (W-38).
  const shown = (next: ValidSnapshotV2): SessionRead => {
    current = withBalance(next, balance);
    mounting.bridge()?.sendSnapshot(current);
    return { kind: "snapshot", snapshot: current };
  };
  const read = (): Promise<SessionRead> =>
    Promise.resolve(
      options.online() ? { kind: "snapshot", snapshot: current } : NETWORK,
    );
  // The round's result, as the page's outcome says; a cash-out wins its own
  // payout (and may still fail its check).
  const settled = (name: string, cashOut?: bigint): SessionRead => {
    const outcome =
      cashOut === undefined || options.outcome === "expired"
        ? options.outcome
        : "won";
    const result = settle(vector(name), outcome, stake, cashOut);
    balance += result.credit;
    const answer = shown(result.snapshot);
    holdRound(true, options.outcome === "failed" || failNext);
    failNext = false;
    return answer;
  };
  const active = (): boolean =>
    script.picked !== undefined && current.status === "active";

  // A start at `bet`: refused offline or above the balance; a book round's
  // result comes with its start (W-86), a steps round is `active`.
  const startRound = (bet: { readonly value: string }): SessionRead => {
    if (!options.online()) return NETWORK;
    const wanted = BigInt(bet.value);
    if (wanted > balance) return problemRead("problem-insufficient-funds");
    round += 1;
    stake = wanted;
    balance -= stake;
    if (script.picked === undefined) return settled(script.started);
    const answer = shown(vector(script.started));
    holdRound(false, false);
    return answer;
  };
  const run = createStandInRun({
    latest: () => current,
    // A steps round of the run makes the stand-in's one move, as a strategy
    // would; every read reaches the UI as the run's own (W-61).
    play: async bet => {
      const started = startRound(bet);
      fake.change(started, "autoplay");
      if (script.picked === undefined || started.kind !== "snapshot") {
        return started;
      }
      const { picked } = script;
      // A task later, as a strategy's move answers after the start's read.
      await new Promise<void>(resolve => {
        globalThis.setTimeout(resolve, 0);
      });
      const moved = settled(picked);
      fake.change(moved, "autoplay");
      return moved;
    },
    afterReveal: reveal.afterReveal,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  });

  const mounting = createStandInMount({
    game,
    grant: options.grant,
    log,
    reveal,
    pick: () => {
      if (!active() || script.picked === undefined) {
        return Promise.resolve({ accepted: false, reason: "not_active" });
      }
      const picked = script.picked;
      // The move's Snapshot arrives after the pick settles, as a read's does.
      globalThis.setTimeout(() => {
        fake.change(settled(picked), "pick");
      }, 0);
      return Promise.resolve({ accepted: true });
    },
    current: () => current,
    incompatible: () => {
      run.stop("incompatible");
    },
  });

  const cashOut = (): SessionRead => {
    if (!options.online()) return NETWORK;
    // A cash-out at step 0 pays the stake back (its multiplier is 1).
    return active() && script.picked !== undefined
      ? settled(script.picked, stake)
      : { kind: "refused", reason: "not_active" };
  };
  const session: PlaySession = {
    ...fake.session,
    controls: options.grant === "granted",
    read,
    checkAgain: read,
    // The player's own start is refused while a run goes.
    start: bet =>
      Promise.resolve(
        run.running() ? { kind: "refused", reason: "busy" } : startRound(bet),
      ),
    autoplay: run.begin,
    stopAutoplay: run.stop,
    autoplayState: run.state,
    onAutoplay: run.onState,
    cashOut: () => Promise.resolve(cashOut()),
    gameOrigin: () => game.origin,
    mountGame: mounting.mountGame,
  };
  return {
    session,
    withdraw: () => {
      mounting.bridge()?.withdrawGrant();
    },
    failVerification: () => {
      if (current.roundId === undefined) {
        failNext = true;
        return;
      }
      holdRound(true, true);
      fake.change({ kind: "snapshot", snapshot: current }, "read");
    },
  };
};
