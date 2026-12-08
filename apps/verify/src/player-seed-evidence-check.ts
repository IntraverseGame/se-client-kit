// Check 19 of a `player-seed` round (V-38): the player's evidence in the link
// against the engine's data. Pure.

import {
  playerSeedStartDigest,
  roundCommitmentDigest,
} from "@intraverse/se-client-signing";

import {
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { attempt, unusable } from "./player-seed-checks.ts";
import { linkedTypedHex, same, type SeedFacts } from "./player-seed-facts.ts";
import { byBytes } from "./signed-hash.ts";

/** Checks 14 and 19 name what a link without evidence leaves unrun. */
export const WITHOUT_EVIDENCE =
  "The link carries no evidence of yours, so this page could not run, from your side: the hash of your own seed parts against the commitment (check 14), and your evidence against the engine's data (this check).";
export const UNREADABLE_EVIDENCE =
  "The evidence in the link could not be read, so it was ignored. This page could not run, from your side: the hash of your own seed parts against the commitment (check 14), and your evidence against the engine's data (this check).";

/**
 * Check 19: every value the player's evidence and the engine's data both carry
 * is equal, and the engine's data carries what the evidence implies. Any
 * difference fails the round. Without evidence the check is not run, and says
 * which checks that leaves unrun.
 */
export const checkEvidence = (
  f: SeedFacts,
  state: "none" | "unreadable" | "evidence",
): CheckResult => {
  const linked = f.linked;
  if (linked === undefined) {
    return notChecked(
      19,
      state === "unreadable" ? UNREADABLE_EVIDENCE : WITHOUT_EVIDENCE,
    );
  }
  const early = unusable(19, f);
  if (early !== undefined) return early;
  const c = f.commitment as NonNullable<typeof f.commitment>;
  const { domain } = f.pair as NonNullable<typeof f.pair>;
  const comparisons: Comparison[] = [];
  const notes: string[] = [];
  if (linked.commitment !== undefined) {
    const mine = linked.commitment;
    const digest = attempt(() => roundCommitmentDigest(domain, mine.message));
    if (digest.note !== undefined) notes.push(digest.note);
    comparisons.push(
      byBytes("commitment digest", digest.value, c.digest),
      byBytes("commitment signature", mine.signature, c.signature),
    );
  }
  if (linked.start !== undefined) {
    const mine = linked.start;
    const digest = attempt(() => playerSeedStartDigest(domain, mine.message));
    if (digest.note !== undefined) notes.push(digest.note);
    const theirs = f.starts.find(s => same(digest.value, s.start.digest));
    comparisons.push(
      byBytes("start digest", digest.value, theirs?.start.digest),
      byBytes("start signature", mine.signature, theirs?.start.signature),
    );
    if (linked.receipt !== undefined) {
      const heldReceipt = linked.receipt;
      const answered = f.starts.find(s =>
        same(heldReceipt.message.start, s.receipt.start),
      );
      comparisons.push(
        byBytes(
          "receipt start",
          heldReceipt.message.start,
          answered?.receipt.start,
        ),
        byBytes(
          "receipt signature",
          heldReceipt.signature,
          answered?.receipt.signature,
        ),
        compare(
          "receipt result",
          String(heldReceipt.message.result),
          answered && String(answered.receipt.result),
        ),
        compare(
          "receipt receivedAt",
          String(heldReceipt.message.receivedAt),
          answered && String(answered.receipt.receivedAt),
        ),
      );
    }
  } else if (linked.receipt !== undefined) {
    const heldReceipt = linked.receipt;
    const answered = f.starts.find(s =>
      same(heldReceipt.message.start, s.receipt.start),
    );
    comparisons.push(
      byBytes(
        "receipt start",
        heldReceipt.message.start,
        answered?.receipt.start,
      ),
      byBytes(
        "receipt signature",
        heldReceipt.signature,
        answered?.receipt.signature,
      ),
    );
  }
  const accepted = f.accepted?.start;
  if (accepted !== undefined) {
    const typed = linkedTypedHex(linked);
    comparisons.push(
      byBytes("fresh (the accepted start's)", linked.fresh, accepted.fresh),
      // Empty typed bytes (`0x`) are a value: `sameHex` wants a byte.
      compare(
        "typed (the accepted start's)",
        typed?.toLowerCase(),
        accepted.typed.toLowerCase(),
      ),
    );
  }
  if (linked.secret !== undefined) {
    comparisons.push(
      byBytes("secret", linked.secret, f.evidence.reveal?.roundSecret),
    );
  }
  return settled(19, comparisons, {
    note: notes[0],
  });
};
