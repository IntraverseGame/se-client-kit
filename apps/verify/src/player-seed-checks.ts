// Checks 12 to 16 and 19 of a `player-seed` round (V-38): the commitment, the
// start, the seed parts, the receipt, the secret, and the player's evidence
// against the engine's data. Each recomputes with `signing` and the pinned
// configuration, never an input from the engine's conclusions; a value
// `signing` refuses is a mismatch that says so, never an exception. Pure: no
// clock, no fetch. Checks 17, 18 are `player-seed-result.ts`, check 20
// `contract-record.ts`.

import {
  playerSeedStartDigest,
  recoverAddress,
  roundCommitmentDigest,
  SigningError,
} from "@intraverse/se-client-signing";

import { asciiBytes32 } from "./ascii-bytes32.ts";
import {
  type CheckId,
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import { dateAndSeconds } from "./delegation-view.ts";
import type { Comparison } from "./fairness-checks.ts";
import {
  commitmentMessage,
  type SeedFacts,
  startMessage,
} from "./player-seed-facts.ts";
import { roundIdBytes32 } from "./round-id.ts";
import { firstFailing } from "./signed-grammar.ts";
import { byBytes } from "./signed-hash.ts";

const NO_COMMITMENT = "The verify data carries no commitment for this round.";
const NO_DOMAIN =
  "This page's configuration pins no registry domain that the commitment names, so no signature can be checked.";

/** A value `signing` refuses, as a note. */
export const refusal = (error: unknown): string => {
  if (!(error instanceof SigningError)) throw error;
  return `A value was refused (${error.code}).`;
};

/** `compute()`'s value, or the note of the refusal. */
export const attempt = <T>(
  compute: () => T,
): { value: T; note?: undefined } | { value?: undefined; note: string } => {
  try {
    return { value: compute() };
  } catch (error) {
    return { note: refusal(error) };
  }
};

export const RECOVERED = {
  recomputed: "the pinned engine signer",
  evidence: "recovered from the signature",
} as const;

/** The commitment as the body carries it, absent or unpinned: why it is not run. */
export const unusable = (
  id: CheckId,
  f: SeedFacts,
): CheckResult | undefined => {
  if (f.commitment === undefined) {
    return settled(id, [compare("commitment", "present")], {
      note: NO_COMMITMENT,
    });
  }
  return f.pair === undefined
    ? settled(id, [compare("registry domain", "a pinned domain")], {
        note: NO_DOMAIN,
      })
    : undefined;
};

/**
 * Check 12: the commitment's signature is the pinned engine signer's under the
 * domain it names, and its fields are the body's and the opening record's: the
 * round, the stake, the currency, the game and its version, the terms hash, the
 * player's key, `H(s)`, and the record's randomness target (the player's seed
 * hash).
 */
export const checkCommitment = (f: SeedFacts): CheckResult => {
  const early = unusable(12, f);
  if (early !== undefined) return early;
  const c = f.commitment as NonNullable<typeof f.commitment>;
  const { domain, signer } = f.pair as NonNullable<typeof f.pair>;
  const { evidence, record } = f;
  const digest = attempt(() =>
    roundCommitmentDigest(domain, commitmentMessage(c)),
  );
  const recovered =
    digest.value === undefined
      ? undefined
      : attempt(() => recoverAddress(digest.value, c.signature));
  const bet = evidence.bet;
  const comparisons: Comparison[] = [
    {
      ...byBytes("signature", signer, recovered?.value),
      labels: RECOVERED,
    },
    byBytes("digest", digest.value, c.digest),
    byBytes("round", roundIdBytes32(f.asked), c.round),
    compare("stake", bet?.value.toString(), c.stake),
    byBytes("currency", bet && asciiBytes32(bet.currency), c.currency),
    compare("gameId", evidence.gameId?.toString(), String(c.gameId)),
    compare(
      "gameVersion",
      evidence.gameVersion?.toString(),
      String(c.gameVersion),
    ),
    ...(evidence.book === undefined
      ? []
      : [
          byBytes(
            "termsHash (the game's package hash)",
            evidence.book.packageHash,
            c.termsHash,
          ),
          ...(evidence.book.actionKey === undefined
            ? []
            : [
                byBytes(
                  "actionKey (book.actionKey)",
                  evidence.book.actionKey,
                  c.actionKey,
                ),
              ]),
        ]),
    ...(evidence.keyDelegation === undefined
      ? []
      : [
          byBytes(
            "actionKey (the wallet link's)",
            evidence.keyDelegation.actionKey,
            c.actionKey,
          ),
        ]),
    ...(record === undefined
      ? []
      : [
          byBytes("record round", record.roundId, c.round),
          byBytes("record currency", record.currency, c.currency),
          compare("record stake", record.bet.toString(), c.stake),
          compare("record gameId", record.gameId.toString(), String(c.gameId)),
          compare(
            "record gameVersion",
            record.gameVersion.toString(),
            String(c.gameVersion),
          ),
          byBytes("record secretHash", record.secretHash, c.secretHash),
          byBytes("record termsHash", record.termsHash, c.termsHash),
          ...(record.actionKey === undefined
            ? []
            : [byBytes("record actionKey", record.actionKey, c.actionKey)]),
          ...(record.target === undefined
            ? []
            : [
                byBytes(
                  "record target source (player-seed)",
                  asciiBytes32("player-seed"),
                  record.target.source,
                ),
                compare(
                  "record target chainId",
                  "0",
                  record.target.chainId.toString(),
                ),
                compare(
                  "record target blockNumber",
                  "0",
                  record.target.blockNumber.toString(),
                ),
              ]),
          ...(record.package === undefined || evidence.book === undefined
            ? []
            : [
                byBytes(
                  "record merkleRoot",
                  evidence.book.merkleRoot,
                  record.package.merkleRoot,
                ),
                compare(
                  "record entryCount",
                  evidence.book.entryCount?.toString(),
                  record.package.entryCount.toString(),
                ),
                compare(
                  "record totalWeight",
                  evidence.book.totalWeight?.toString(),
                  record.package.totalWeight.toString(),
                ),
              ]),
          ...(record.randomnessTarget === undefined
            ? []
            : [
                byBytes(
                  "record randomnessTarget (playerSeedHash)",
                  record.randomnessTarget,
                  c.playerSeedHash,
                ),
              ]),
        ]),
  ];
  return settled(12, comparisons, {
    note:
      [
        digest.note ?? recovered?.note,
        record === undefined
          ? "The opening record was not served or is not well formed, so its fields were not compared with the commitment."
          : undefined,
      ]
        .filter(Boolean)
        .join(" ") || undefined,
    details: [
      { label: "startDeadline", value: dateAndSeconds(c.startDeadline) },
    ],
  });
};

/**
 * One comparison of a kind across the starts: the first that fails, else the
 * first.
 */
export const across = (list: readonly Comparison[]): readonly Comparison[] => {
  const one = firstFailing(list);
  return one === undefined ? [] : [one];
};

/**
 * Check 13: every start the engine received names the commitment's digest and
 * round, and is signed by the key the commitment names (V-24's open item).
 */
export const checkStart = (f: SeedFacts): CheckResult => {
  const early = unusable(13, f);
  if (early !== undefined) return early;
  if (f.starts.length === 0) {
    return notChecked(13, "The engine published no start for this round.");
  }
  const c = f.commitment as NonNullable<typeof f.commitment>;
  const { domain } = f.pair as NonNullable<typeof f.pair>;
  const commitment = attempt(() =>
    roundCommitmentDigest(domain, commitmentMessage(c)),
  );
  const signers: Comparison[] = [];
  const names: Comparison[] = [];
  const digests: Comparison[] = [];
  const rounds: Comparison[] = [];
  const notes: string[] = [];
  for (const [i, { start }] of f.starts.entries()) {
    const label = `start ${String(i + 1)}`;
    const digest = attempt(() =>
      playerSeedStartDigest(domain, startMessage(start)),
    );
    const signer =
      digest.value === undefined
        ? undefined
        : attempt(() => recoverAddress(digest.value, start.signature));
    if (digest.note ?? signer?.note)
      notes.push(`${label}: ${digest.note ?? signer?.note}`);
    signers.push({
      ...byBytes(`${label} signer`, c.actionKey, signer?.value),
      labels: {
        recomputed: "the commitment's action key",
        evidence: RECOVERED.evidence,
      },
    });
    names.push(
      byBytes(`${label} commitment`, commitment.value, start.commitment),
    );
    digests.push(byBytes(`${label} digest`, digest.value, start.digest));
    rounds.push(byBytes(`${label} round`, c.round, start.round));
  }
  return settled(
    13,
    [signers, names, digests, rounds].flatMap(list => across(list)),
    {
      note:
        [commitment.note, ...notes.slice(0, 1)].filter(Boolean).join(" ") ||
        undefined,
      details: [{ label: "starts received", value: String(f.starts.length) }],
    },
  );
};
