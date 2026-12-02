// A signed-start book round (specs/verify-page.md, V-24): what checks 5 and 6
// compare for it (items 2 and 3), and its "no start" result. Check 7 takes its
// book seed (item 4, `book-fairness.ts`); check 11 is its signed start (items 1
// and 5, `start-signature-check.ts`).

import { decodeBase58Bytes32 } from "./base58.ts";
import { type BlockCheck, checkBlockAt } from "./block-check.ts";
import type { ChainReadDeps } from "./chain-read.ts";
import {
  adding,
  type CheckId,
  type CheckResult,
  compare,
  notChecked,
} from "./check-result.ts";
import type { VerifyConfig } from "./environment-config.ts";
import type { Comparison } from "./fairness-checks.ts";
import { hashFromBytes } from "./hex.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { SOLANA_SOURCE } from "./source-config.ts";

type StartFields = NonNullable<RoundEvidence["signedStart"]>["playerStart"];

/** The document gives these fields to a signed-start book round only. */
export const isSignedStartRound = (evidence: RoundEvidence): boolean =>
  evidence.signedStart !== undefined ||
  evidence.receivedStarts !== undefined ||
  evidence.startRefusal !== undefined;

/** Check `id` of a signed-start round that publishes no start. */
export const noStart = (id: CheckId): CheckResult =>
  notChecked(id, M["start.none"]);

/** Item 2, in check 5: the signed `secretHash` is the round's commitment. */
export const secretHashItem = (
  evidence: RoundEvidence,
  start: StartFields,
): Comparison => ({
  ...compare(
    "secretHash",
    evidence.randomnessProof?.roundSecretHash,
    start.secretHash,
  ),
  labels: {
    recomputed: "commitment.roundSecretHash",
    evidence: "signedStart.secretHash",
  },
});

/**
 * Item 3, check 6: the signed slot read on the `solana` source by V-12's quorum
 * read, its value compared with the signed `blockhash`, and the signed
 * `cluster` with the genesis hash the page pins for that source's cluster.
 */
export const checkStartBlock = async (
  deps: ChainReadDeps,
  config: VerifyConfig,
  start: StartFields,
  signal?: AbortSignal,
): Promise<BlockCheck> => {
  const block = await checkBlockAt(
    deps,
    config,
    SOLANA_SOURCE,
    BigInt(start.slot),
    ["signedStart.blockhash", start.blockhash],
    signal,
  );
  const pinned = config.sources[SOLANA_SOURCE];
  const genesis =
    pinned?.kind === "solana" && decodeBase58Bytes32(pinned.genesisHash);
  // No pinned cluster: the read already failed (`config`), not verified.
  if (!genesis) return block;
  // V-12 reads a skipped slot as the next block's; a signed slot needs a block.
  const skipped = block.result.details?.some(d =>
    d.label.endsWith(": skipped slot"),
  );
  const more: Comparison[] = [
    {
      ...compare("cluster", hashFromBytes(genesis), start.cluster),
      labels: {
        recomputed: M["start.pinned"],
        evidence: "signedStart.cluster",
      },
    },
    ...(skipped ? [compare("slot", undefined, start.slot)] : []),
  ];
  const result = adding(block.result, more);
  return {
    ...block,
    result: skipped ? { ...result, note: M["start.skipped"] } : result,
  };
};
