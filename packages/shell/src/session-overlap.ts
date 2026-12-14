// The rounds the session holds, by round id and in bet order (W-22, W-100;
// RFC-011, ADR-018). Without overlap the session holds one round, the latest
// start's, as it always has. With overlap (a game that declared it, in a
// session of book rounds) each bet has its place in bet order from the moment
// it is sent; a round is in flight until it ends for the page; and the rounds
// are released in bet order, one after another: a round is released once it
// and every round before it ended for the page. The game is given the copies
// of the first round not released (its `starting` copy, then its result, built
// from its start's answer), and the UI is told each released round's result.
// Holds no key, no token, and no signing capability; logs nothing.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { GameCapability } from "./controller-protocol.ts";
import { givenToGame } from "./game-hold.ts";
import type { BetTicket, Overlap, OverlapHost } from "./overlap-types.ts";
import {
  type RoundResult,
  type RoundState,
  roundStateOf,
  type SessionRound,
} from "./session-round.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/** The most rounds a page keeps in flight with overlap: the kit's own bound. */
export const OVERLAP_MAX_DEPTH = 8;

type Entry = {
  readonly seq: number;
  flow?: SessionRound;
  settled: boolean;
};

/**
 * The copy a round is given to the game from (RFC-011 section G): its latest
 * Snapshot, or, while no Snapshot shows the result its start's answer gave,
 * that Snapshot with the result's status and the answer's validated `draw`.
 * Both parts were validated (W-28, `validateStartResult`); the game's copy is
 * built from it by the `playback` copy's rules, which fail closed.
 */
export const resultCopyOf = (flow: SessionRound): ValidSnapshotV2 => {
  const latest = flow.latest();
  const result = flow.result();
  if (
    result === undefined ||
    isRoundOver(latest) ||
    latest.config.kind !== "book"
  ) {
    return latest;
  }
  return Object.freeze({
    ...latest,
    status: result.status,
    config: Object.freeze({ ...latest.config, draw: result.draw }),
  }) as ValidSnapshotV2;
};

/**
 * A round ended for the page: its call settled with no round, or it is out of
 * flight.
 */
const ended = (entry: Entry): boolean =>
  entry.flow === undefined ? entry.settled : !entry.flow.inFlight();

/**
 * Calls a UI listener on the protocol path (the bridge's `rounds`, a round's
 * release): a listener that throws is the UI's fault, and never stops the
 * `rounds` message, a release, or the other listeners. Nothing is logged.
 */
const safely = (call: () => void): void => {
  try {
    call();
  } catch {
    // The UI's own fault: the protocol path goes on.
  }
};

/** How many released round ids `routed` remembers: two depths' worth. */
const RELEASED_KEPT = 2 * OVERLAP_MAX_DEPTH;

export const createOverlap = (host: OverlapHost): Overlap => {
  let declared = false;
  let fixed: number | undefined;
  let seq = 0;
  let latest: Entry | undefined;
  // The rounds not yet released, in bet order: every bet from the first, also
  // one sent before the game's `hello` fixed the depth (adopted then), and none
  // once the depth is fixed at 1.
  let entries: Entry[] = [];
  const released = new WeakSet<SessionRound>();
  // The queued rounds, by round id; a round leaves it when released.
  const held = new Map<string, SessionRound>();
  // The ids of the latest released rounds (a later read of one is not given
  // as its state), at most `RELEASED_KEPT`.
  let releasedIds: readonly string[] = [];
  // Released to a listener and not yet shown, oldest first. Each holds a place
  // of the depth until it shows (RFC-011 section H), so they are never more
  // than the depth.
  let unshown: readonly string[] = [];
  // The last copy given of each round, so one is never given twice.
  const given = new WeakMap<SessionRound, string>();
  const listeners = new Set<(result: RoundResult) => void>();
  const depthListeners = new Set<(depth: number) => void>();

  const on = (): boolean => (fixed ?? 1) > 1;
  // Bets are queued until the depth is fixed, and kept queued above 1.
  const queued = (): boolean => fixed !== 1;

  const give = (flow: SessionRound): void => {
    const bridge = host.bridge();
    if (bridge === undefined || host.closed()) return;
    const copy = resultCopyOf(flow);
    // W-38's hold: an `active` copy only of a round that is ready.
    if (!givenToGame(copy, flow)) return;
    const key = `${copy.version}:${copy.status}`;
    if (given.get(flow) === key) return;
    given.set(flow, key);
    bridge.sendSnapshot(copy);
  };

  const release = (flow: SessionRound): void => {
    released.add(flow);
    held.delete(flow.roundId);
    releasedIds = [...releasedIds, flow.roundId].slice(-RELEASED_KEPT);
    if (host.closed()) return;
    if (listeners.size > 0) {
      unshown = [...unshown, flow.roundId];
    }
    const result: RoundResult = Object.freeze({
      round: roundStateOf(flow),
      snapshot: flow.latest(),
    });
    for (const listener of listeners) safely(() => listener(result));
  };

  // The UI's Bet control follows the depth once it is known (W-100).
  const told = (depth: number): number => {
    for (const listener of depthListeners) safely(() => listener(depth));
    return depth;
  };

  const inFlightCount = (): number =>
    entries.filter(entry => !ended(entry)).length;
  // The places of the depth taken: queued rounds and results not yet shown.
  const taken = (): number =>
    entries.filter(entry => entry.flow !== undefined || !ended(entry)).length +
    unshown.length;
  const ids = (): readonly string[] =>
    entries.flatMap(entry =>
      entry.flow !== undefined && !ended(entry) ? [entry.flow.roundId] : [],
    );

  const fixOne = (): void => {
    fixed = 1;
    // One round at a time, as before: nothing waits to be released.
    entries = [];
    held.clear();
  };

  const pump = (): void => {
    // Before the depth is fixed, a round that ended leaves at once: its result
    // was shown as today's, so there is nothing left to release.
    if (fixed === undefined) entries = entries.filter(entry => !ended(entry));
    if (!on()) return;
    for (let head = entries[0]; head !== undefined && ended(head);) {
      entries = entries.slice(1);
      if (head.flow !== undefined) {
        give(head.flow);
        release(head.flow);
      }
      head = entries[0];
    }
    const head = entries[0]?.flow;
    if (head !== undefined) give(head);
  };

  const bet = (): BetTicket => {
    seq += 1;
    const entry: Entry = { seq, settled: false };
    // Overlapping rounds wait in bet order to be released; a bet sent before
    // the depth is fixed waits too, and is adopted or dropped by `fix`.
    if (queued()) entries = [...entries, entry];
    return Object.freeze({
      hold: (flow: SessionRound): void => {
        entry.flow = flow;
        if (queued()) held.set(flow.roundId, flow);
        // A newer round is held: an earlier one past its wait may be given up.
        for (const other of entries) {
          if (other.seq < entry.seq) other.flow?.reconsider?.();
        }
        if (latest === undefined || entry.seq >= latest.seq) latest = entry;
        pump();
      },
      done: (): void => {
        entry.settled = true;
        pump();
      },
      newest: (): boolean =>
        !entries.some(other => other.seq > entry.seq && !ended(other)),
    });
  };

  const of = (roundId: string | undefined): SessionRound | undefined => {
    if (roundId === undefined) return undefined;
    const last = latest?.flow;
    if (last?.roundId === roundId) return last;
    return entries.find(entry => entry.flow?.roundId === roundId)?.flow;
  };

  return Object.freeze({
    capable: (capabilities: readonly GameCapability[]): void => {
      declared = capabilities.includes("overlap");
      // A game without `overlap` plays one round at a time from its `hello`.
      if (!declared && fixed === undefined) fixOne();
    },
    fix: (): number => {
      if (fixed !== undefined) return fixed;
      // No `setOpenRounds`: the store could not keep every round's record, so
      // overlap stays off (fail safe).
      if (declared && host.playback() && host.keepsMany()) {
        fixed = OVERLAP_MAX_DEPTH;
        // A round of a bet sent before the `hello` is adopted into the queue.
        pump();
      } else {
        fixOne();
      }
      return told(fixed ?? 1);
    },
    depth: (): number => fixed ?? 1,
    on,
    bet,
    last: () => latest?.flow,
    of,
    inFlight: inFlightCount,
    taken,
    full: (free: boolean): boolean =>
      taken() >= (fixed ?? 1) || (free && inFlightCount() > 0),
    ids,
    pump,
    round: (flow: SessionRound): RoundState => {
      const state = roundStateOf(flow);
      if (!on() || released.has(flow) || state.result === undefined) {
        return state;
      }
      // Not yet released: its result shows in bet order (RFC-011 section F).
      const { result: _result, ...rest } = state;
      return Object.freeze(rest);
    },
    routed: (snapshot: ValidSnapshotV2): boolean => {
      if (!on()) return false;
      const id = snapshot.roundId;
      // A released round's earlier state never follows its result; a read that
      // shows it over is given as today (W-86).
      if (id !== undefined && releasedIds.includes(id)) {
        return !isRoundOver(snapshot);
      }
      if (entries.length === 0) return false;
      const flow = id === undefined ? undefined : held.get(id);
      // A Snapshot of a held round was read in: release and give what is due.
      if (flow !== undefined) pump();
      // Once every round is released, the hand-off is the session's again.
      return entries.length > 0 || flow !== undefined;
    },
    flight: () => Object.freeze({ count: inFlightCount(), roundIds: ids() }),
    waiting: (roundId: string): boolean =>
      unshown.includes(roundId) ||
      entries.some(entry => entry.flow?.roundId === roundId),
    shown: (roundId: string): void => {
      unshown = unshown.filter(id => id !== roundId);
    },
    onDepth: (listener: (depth: number) => void): (() => void) => {
      depthListeners.add(listener);
      return (): void => {
        depthListeners.delete(listener);
      };
    },
    onResult: (listener: (result: RoundResult) => void): (() => void) => {
      listeners.add(listener);
      return (): void => {
        listeners.delete(listener);
      };
    },
  });
};
