// Checks 14 to 16 of a `player-seed` round (V-38): the seed parts, the receipt,
// and the secret. Same rules as `player-seed-checks.ts`: recomputed with
// `signing` and the pinned configuration, a refused value is a mismatch that
// says so, pure.

import {
  domainSeparator,
  hashRoundSecret,
  hashStartReceipt,
  recoverAddress,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import { type CheckResult, notChecked, settled } from "./check-result.ts";
import { dateAndSeconds } from "./delegation-view.ts";
import type { Comparison } from "./fairness-checks.ts";
import { attempt, RECOVERED, across, unusable } from "./player-seed-checks.ts";
import {
  hx,
  linkedTypedHex,
  receiptMessage,
  same,
  type SeedFacts,
  seedHashOfParts,
} from "./player-seed-facts.ts";
import { byBytes } from "./signed-hash.ts";

/**
 * Check 14: the accepted start's parts (`fresh` and the typed bytes, mixed as
 * the published formula says) hash to the commitment's `playerSeedHash`; the
 * same for the parts the player's own evidence holds, when the link carries
 * it.
 */
export const checkSeedParts = (f: SeedFacts): CheckResult => {
  const early = unusable(14, f);
  if (early !== undefined) return early;
  const c = f.commitment as NonNullable<typeof f.commitment>;
  const comparisons: Comparison[] = [];
  const parts = f.accepted?.start;
  if (parts !== undefined) {
    comparisons.push(
      byBytes(
        "playerSeedHash (the engine's accepted start)",
        seedHashOfParts(parts.fresh, parts.typed),
        c.playerSeedHash,
      ),
    );
  }
  const typed = f.linked === undefined ? undefined : linkedTypedHex(f.linked);
  if (f.linked !== undefined) {
    comparisons.push(
      byBytes(
        "playerSeedHash (your own seed parts)",
        typed === undefined
          ? undefined
          : seedHashOfParts(f.linked.fresh, typed),
        c.playerSeedHash,
      ),
    );
  }
  return comparisons.length === 0
    ? notChecked(
        14,
        "The engine accepted no start, and the link holds no seed parts.",
      )
    : settled(14, comparisons);
};

const RESULT_TEXT: Readonly<Record<number, string>> = {
  1: "accepted",
  2: "late",
  3: "seed mismatch",
  4: "second start",
  5: "not open",
};

/**
 * Check 15: every receipt's signature is the engine's, it names its start and
 * the round, and its result agrees with what it answers: an accepted one in
 * time, a late one after the commitment's start deadline, a seed mismatch for
 * parts that do not rebuild the commitment's hash, a second start naming the
 * start that stands. At most one start is accepted.
 */
export const checkReceipt = (f: SeedFacts): CheckResult => {
  const early = unusable(15, f);
  if (early !== undefined) return early;
  if (f.starts.length === 0) {
    return notChecked(15, "The engine published no receipt for this round.");
  }
  const c = f.commitment as NonNullable<typeof f.commitment>;
  const { domain, signer } = f.pair as NonNullable<typeof f.pair>;
  const standing = f.accepted?.start.digest;
  const kinds = {
    signature: [] as Comparison[],
    start: [] as Comparison[],
    round: [] as Comparison[],
    result: [] as Comparison[],
  };
  const details: { label: string; value: string }[] = [];
  const notes: string[] = [];
  for (const [i, { start, receipt }] of f.starts.entries()) {
    const label = `receipt ${String(i + 1)}`;
    const digest = attempt(() =>
      typedDataDigest(
        domainSeparator(domain),
        hashStartReceipt(receiptMessage(receipt)),
      ),
    );
    const recovered =
      digest.value === undefined
        ? undefined
        : attempt(() => recoverAddress(digest.value, receipt.signature));
    if (digest.note ?? recovered?.note)
      notes.push(`${label}: ${digest.note ?? recovered?.note}`);
    kinds.signature.push({
      ...byBytes(`${label} signature`, signer, recovered?.value),
      labels: RECOVERED,
    });
    kinds.start.push(byBytes(`${label} start`, start.digest, receipt.start));
    kinds.round.push(byBytes(`${label} round`, c.round, receipt.round));
    const deadline = c.startDeadline;
    const at = receipt.receivedAt;
    const rebuilt = seedHashOfParts(start.fresh, start.typed);
    switch (receipt.result) {
      case 1:
        kinds.result.push(
          {
            name: `${label} accepted in time`,
            recomputed: `at or before ${String(deadline)}`,
            evidence: String(at),
            matches: at <= deadline,
          },
          byBytes(`${label} standing`, start.digest, receipt.standing),
        );
        break;
      case 2:
        kinds.result.push({
          name: `${label} late`,
          recomputed: `after ${String(deadline)}`,
          evidence: String(at),
          matches: at > deadline,
        });
        break;
      case 3:
        kinds.result.push({
          name: `${label} seed mismatch`,
          recomputed: "a seed that does not rebuild playerSeedHash",
          evidence: rebuilt === undefined ? "refused" : rebuilt,
          matches: rebuilt === undefined || !same(rebuilt, c.playerSeedHash),
        });
        break;
      case 4:
        kinds.result.push(
          byBytes(
            `${label} second start's standing`,
            standing,
            receipt.standing,
          ),
        );
        break;
      default:
        break;
    }
    details.push({
      label,
      value: `${RESULT_TEXT[receipt.result] ?? String(receipt.result)}, received ${dateAndSeconds(at)}`,
    });
  }
  const accepted = f.starts.filter(s => s.receipt.result === 1).length;
  kinds.result.push({
    name: "accepted receipts",
    recomputed: "at most 1",
    evidence: String(accepted),
    matches: accepted <= 1,
  });
  return settled(
    15,
    [kinds.signature, kinds.start, kinds.round, kinds.result].flatMap(list =>
      across(list),
    ),
    {
      note: notes[0],
      details,
    },
  );
};

/**
 * Check 16: `H(s)` is the commitment's `secretHash`, and differs from the
 * commitment's `playerSeedHash`. `s` is the one the engine revealed at the
 * close; before it, or for a round with no reveal, the check is not run.
 */
export const checkSecret = (f: SeedFacts, ended: boolean): CheckResult => {
  const early = unusable(16, f);
  if (early !== undefined) return early;
  const c = f.commitment as NonNullable<typeof f.commitment>;
  const s = f.evidence.reveal?.roundSecret;
  if (s === undefined) {
    return notChecked(
      16,
      ended
        ? "The engine published no secret for this round."
        : "The secret is revealed at the round's end.",
    );
  }
  const hashed = attempt(() => hashRoundSecret(hx(s)));
  return settled(
    16,
    [
      byBytes("secretHash", hashed.value, c.secretHash),
      {
        name: "H(s) differs from playerSeedHash",
        recomputed: hashed.value,
        evidence: c.playerSeedHash,
        matches:
          hashed.value !== undefined && !same(hashed.value, c.playerSeedHash),
        labels: { recomputed: "H(s)", evidence: "playerSeedHash" },
      },
    ],
    { note: hashed.note },
  );
};
