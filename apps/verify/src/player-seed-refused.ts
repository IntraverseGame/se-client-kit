// Check 18 of a `player-seed` round (V-38): what a refused or cancelled book
// round would have paid, from the secret and the player's seed.

import { type Bytes32, roundSeed } from "@intraverse/se-client-signing";

import { baseBetOf } from "./book-fairness.ts";
import {
  type CheckResult,
  type Detail,
  notApplicable,
  notChecked,
  settled,
} from "./check-result.ts";
import { bytesFromHash } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import { kernelFor } from "./kernels.ts";
import { formatMultiplierMilli } from "./not-checked-view.ts";
import {
  hx,
  playerSeedOf,
  same,
  type SeedFacts,
  seedHashOfParts,
} from "./player-seed-facts.ts";
import { formatAmount } from "./verify-amount.ts";

/** A would-be payout of a book round that was refused or cancelled. */
const wouldHavePaid = (
  f: SeedFacts,
  seed: Bytes32,
): readonly Detail[] | string => {
  const { book, bet } = f.evidence;
  const kernel = kernelFor(f.evidence.kernelVersion);
  const bytes = bytesFromHash(seed);
  if (kernel === undefined || bytes === undefined || book === undefined) {
    return "It cannot be recomputed for this round.";
  }
  if (
    book.table === undefined ||
    book.cost === undefined ||
    bet === undefined
  ) {
    return "The body carries no table, cost, or bet to draw from.";
  }
  try {
    const row = kernel.bookDraw(
      bytes,
      book.table.map(r => ({
        id: BigInt(r.id),
        weight: BigInt(r.weight),
        multiplierMilli: BigInt(r.multiplierMilli),
      })),
    );
    const paid = kernel.bookPayout(
      baseBetOf(bet.value, book.cost),
      row.multiplierMilli,
    );
    return [
      { label: "drawn row", value: row.index.toString() },
      {
        label: "multiplier",
        value: formatMultiplierMilli(row.multiplierMilli.toString()),
      },
      {
        label: "would have paid",
        value: formatAmount(paid, bet.decimals, bet.currency),
      },
      {
        label: "stake",
        value: formatAmount(bet.value, bet.decimals, bet.currency),
      },
    ];
  } catch (error) {
    if (!(error instanceof KernelError)) throw error;
    return `The kernel refused a value (${error.code}).`;
  }
};

/**
 * Check 18: for a refused or cancelled book round, what the round would have
 * paid, computed from `s` and a seed the player's start fixed (the accepted
 * one, else a start whose parts rebuild the commitment's hash, else the
 * player's own parts), so that a refusal by outcome can be seen (V-6a). It
 * compares nothing: the engine never drew for such a round.
 */
export const checkRefused = (f: SeedFacts): CheckResult => {
  const { evidence } = f;
  const refusedOrCancelled =
    evidence.closure !== undefined || evidence.status === "canceled";
  if (evidence.book === undefined || !refusedOrCancelled) {
    return notApplicable(
      18,
      "Only a refused or cancelled drawn round has a would-be payout.",
    );
  }
  const c = f.commitment;
  const s = evidence.reveal?.roundSecret;
  if (c === undefined || s === undefined) {
    return notChecked(18, "It needs the commitment and the revealed secret.");
  }
  const rebuilds = f.starts.find(({ start }) =>
    same(seedHashOfParts(start.fresh, start.typed), c.playerSeedHash),
  )?.start;
  const parts = f.accepted?.start ?? rebuilds;
  const p =
    parts === undefined ? undefined : playerSeedOf(parts.fresh, parts.typed);
  if (p === undefined) {
    return notChecked(
      18,
      "No start of the round fixes a player seed to draw from.",
    );
  }
  const shown = wouldHavePaid(f, roundSeed(hx(c.round), hx(s), p));
  return typeof shown === "string"
    ? notChecked(18, shown)
    : settled(18, [], {
        note: "This is what the round would have paid. The engine drew no row for it, so there is nothing to compare it with.",
        details: shown,
      });
};
