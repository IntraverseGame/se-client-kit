// What the Wrapper keeps of the player's free bets (W-74), in memory only: the
// usable grants the shell last read, the one chosen, and whether the free-bet
// switch is on; and when they are read: when the session opens, once after each
// round ends (never polled), and after a free-bet start was refused. A read
// that lists the chosen grant keeps it; otherwise the first listed is chosen and
// the switch goes off, so a grant that is gone never stays on. A read that fails
// is no grants. The bar reads `view()`: absent while there is no grant.

import { roundEnded } from "./round-input.ts";
import type { FreeBetView, ShownGrant } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

// The typed errors that answered a free-bet start, by identity: the same object
// the shell gave, so every other rule that matches a problem by identity (the
// delegation's "continue without", W-71) still does.
const freeBetStarts = new WeakSet<object>();

/** Marks `problem` as the answer of a free-bet start (W-74). */
export const markFreeBetStart = (problem: object): void => {
  freeBetStarts.add(problem);
};

/** Whether `problem` answered a free-bet start. */
export const isFreeBetStart = (problem: object): boolean =>
  freeBetStarts.has(problem);

/**
 * The shell's grants read: it rejects only for a non-Play-API failure, and a
 * port that rejects is none.
 */
export type GrantsPort = () => Promise<readonly ShownGrant[]>;

export type FreeBets = {
  /** The session opened: its grants are read now. */
  readonly open: (port: GrantsPort | undefined) => void;
  /**
   * The state changed: reads once after a round ended or a free start was
   * refused.
   */
  readonly follow: (state: WrapperState) => void;
  /** The switch as the bar shows it, while the player has a grant. */
  readonly view: () => FreeBetView | undefined;
};

/** `changed` runs after every change, so the bar shows it. */
export const createFreeBets = (changed: () => void): FreeBets => {
  let port: GrantsPort | undefined;
  let grants: readonly ShownGrant[] = [];
  let chosenId: string | undefined;
  let on = false;
  // The newest read wins: an older one that lands later is dropped.
  let reads = 0;
  // The round the page found already over (`null`: no Snapshot seen yet), the
  // last round whose end read the grants, and the last refused start seen.
  let foundOver: string | undefined | null = null;
  let readFor: string | undefined;
  let refused: object | undefined;

  const set = (next: readonly ShownGrant[]): void => {
    grants = next;
    if (!next.some(grant => grant.grantId === chosenId)) {
      chosenId = next[0]?.grantId;
      on = false;
    }
    changed();
  };
  const read = async (): Promise<void> => {
    if (port === undefined) return;
    reads += 1;
    const mine = reads;
    let next: readonly ShownGrant[] = [];
    try {
      next = await port();
    } catch {
      // A failed read shows nothing: balance-paid play goes on.
    }
    if (mine === reads) set(next);
  };
  const toggle = (next: boolean): void => {
    on = next;
    changed();
  };
  const choose = (grantId: string): void => {
    if (grants.some(grant => grant.grantId === grantId)) {
      chosenId = grantId;
      changed();
    }
  };

  return Object.freeze({
    open: (next: GrantsPort | undefined): void => {
      port = next;
      void read();
    },
    follow: ({ snapshot, check, problem }: WrapperState): void => {
      if (
        problem !== undefined &&
        isFreeBetStart(problem) &&
        problem !== refused
      ) {
        refused = problem;
        void read();
      }
      if (snapshot === undefined) return;
      const over = roundEnded(snapshot, check?.cancel);
      if (foundOver === null) foundOver = over ? snapshot.roundId : undefined;
      const { roundId } = snapshot;
      if (
        over &&
        roundId !== undefined &&
        roundId !== foundOver &&
        roundId !== readFor
      ) {
        readFor = roundId;
        void read();
      }
    },
    view: (): FreeBetView | undefined => {
      const chosen = grants.find(grant => grant.grantId === chosenId);
      return chosen === undefined
        ? undefined
        : { grants, chosen, on, toggle, choose };
    },
  });
};
