// The stand-in session's run of autoplay (W-61), simulated for the playground
// as the shell's run behaves (autoplay-run.ts): the requested count, one start
// at a time; after each result the win limit, then "stop on any win", then the
// loss limit (no start that could take the net loss past it), then the
// balance; the next start after `minIntervalMs` and then the game's reveal of
// the result. The net is in `bigint` base units (W-34). Local only.

import type {
  AutoplayBegin,
  AutoplayRequest,
  AutoplayState,
  AutoplayStop,
  SessionRead,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";

export type StandInRunPorts = {
  /** The session's latest Snapshot. */
  readonly latest: () => ValidSnapshotV2;
  /**
   * Plays one round at `bet`: every read reaches the UI and the game as the
   * run's own; resolves with the round's last read.
   */
  readonly play: (bet: AutoplayRequest["bet"]) => Promise<SessionRead>;
  /** Runs `go` once the game's reveal of `roundId` ended; returns the cancel. */
  readonly afterReveal: (go: () => void, roundId: string) => () => void;
  readonly setTimeout: (callback: () => void, delayMs: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
};

export type StandInRun = {
  readonly begin: (request: AutoplayRequest) => AutoplayBegin;
  readonly stop: (reason: AutoplayStop) => void;
  readonly state: () => AutoplayState;
  readonly running: () => boolean;
  readonly onState: (listener: (state: AutoplayState) => void) => () => void;
};

const UNITS = /^(?:0|[1-9]\d*)$/u;

const NOTHING = (): void => {};

/** Base units above 0, `undefined` when absent, `null` when not base units. */
const limitOf = (value: string | undefined): bigint | undefined | null => {
  if (value === undefined) return undefined;
  return UNITS.test(value) && BigInt(value) > 0n ? BigInt(value) : null;
};

export const createStandInRun = (ports: StandInRunPorts): StandInRun => {
  const listeners = new Set<(state: AutoplayState) => void>();
  let state: AutoplayState = { kind: "idle" };
  let request: AutoplayRequest | undefined;
  let bet = 0n;
  let loss: bigint | undefined;
  let win: bigint | undefined;
  let net = 0n;
  let started = 0;
  let cancel = NOTHING;

  const publish = (next: AutoplayState): void => {
    state = next;
    for (const listener of listeners) listener(state);
  };
  const running = (): boolean => state.kind === "running";
  const stop = (reason: AutoplayStop): void => {
    if (!running()) return;
    cancel();
    publish({ kind: "stopped", reason, started });
  };
  // No start that could take the net loss past the loss limit.
  const lossStop = (): boolean => loss !== undefined && -net + bet > loss;

  const next = (): void => {
    if (!running() || request === undefined) return;
    if (lossStop()) {
      stop("loss-limit");
      return;
    }
    if (BigInt(ports.latest().bet.balance.value) < bet) {
      stop("balance");
      return;
    }
    started += 1;
    net -= bet;
    const { count } = request;
    publish({ kind: "running", count, left: count - started });
    void ports.play(request.bet).then(read => {
      resulted(read);
      return null;
    });
  };

  const resulted = (read: SessionRead): void => {
    if (!running() || request === undefined) return;
    if (read.kind !== "snapshot") {
      stop("error");
      return;
    }
    const { snapshot } = read;
    if (snapshot.status !== "won" && snapshot.status !== "lost") {
      stop("round-ended");
      return;
    }
    const payout = BigInt(snapshot.payout?.value ?? "0");
    net += payout;
    const rule: AutoplayStop | undefined =
      started === request.count
        ? "count"
        : win !== undefined && net >= win
          ? "win-limit"
          : request.stopOnWin === true && payout > bet
            ? "win"
            : lossStop()
              ? "loss-limit"
              : undefined;
    if (rule !== undefined) {
      stop(rule);
      return;
    }
    // The interval first, then the game's reveal of the result.
    const roundId = snapshot.roundId ?? "";
    let stopReveal = NOTHING;
    const timer = ports.setTimeout(() => {
      stopReveal = ports.afterReveal(next, roundId);
    }, request.minIntervalMs);
    cancel = () => {
      ports.clearTimeout(timer);
      stopReveal();
    };
  };

  return {
    begin: wanted => {
      const lossLimit = limitOf(wanted.lossLimit);
      const winLimit = limitOf(wanted.winLimit);
      if (
        !Number.isSafeInteger(wanted.count) ||
        wanted.count < 1 ||
        !UNITS.test(wanted.bet.value) ||
        lossLimit === null ||
        winLimit === null
      ) {
        return { ok: false, refusal: "invalid-request" };
      }
      if (running()) return { ok: false, refusal: "busy" };
      bet = BigInt(wanted.bet.value);
      if (lossLimit !== undefined && bet > lossLimit) {
        return { ok: false, refusal: "loss-limit" };
      }
      request = wanted;
      loss = lossLimit;
      win = winLimit;
      net = 0n;
      started = 0;
      cancel = NOTHING;
      publish({ kind: "running", count: wanted.count, left: wanted.count });
      next();
      return { ok: true };
    },
    stop,
    state: () => state,
    running,
    onState: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
