// Check 6 of V-12 for a round whose entropy came from a block (a round started
// before the player-seed rule): the page does not read the chain. It uses the
// block value stored with the round, says it did not check that value against
// the chain, and links the block in a public explorer. Check 7 uses the stored
// value, so a round with none cannot be recomputed.

import { type CheckResult, CHECK_TITLES } from "./check-result.ts";
import type { Hash32 } from "./hex.ts";
import { MESSAGES as M } from "./messages.ts";

/**
 * The public explorer of each Solana cluster's block, by the cluster number the
 * backend reserves for it (101 mainnet-beta, 102 testnet, 103 devnet). A fixed
 * table: a link needs no key and no configuration. Another chain has no link.
 */
const SOLANA_CLUSTER_QUERY: ReadonlyMap<number, string> = new Map([
  [101, ""],
  [102, "?cluster=testnet"],
  [103, "?cluster=devnet"],
]);

export const explorerUrlOf = (
  chainId: number | undefined,
  slot: bigint,
): string | undefined => {
  const query =
    chainId === undefined ? undefined : SOLANA_CLUSTER_QUERY.get(chainId);
  return query === undefined
    ? undefined
    : `https://explorer.solana.com/block/${slot.toString()}${query}`;
};

/** Check 6, and the stored value check 7 uses (`undefined` when none). */
export type BlockCheck = { result: CheckResult; agreed: Hash32 | undefined };

/**
 * Check 6 of `block` on `chainId`, from the round's stored block value: never
 * "matches", since nothing is compared with the chain. `undefined` or a block
 * without a value leaves check 7 nothing to use.
 */
export const checkStoredBlock = (
  chainId: number | undefined,
  block: { blockNumber: bigint; blockValue?: string | undefined } | undefined,
): BlockCheck => {
  const base = { id: 6, title: CHECK_TITLES[6], comparisons: [] } as const;
  if (block?.blockValue === undefined) {
    return {
      agreed: undefined,
      result: { ...base, status: "not-checked", note: M["block.none"] },
    };
  }
  const { blockNumber, blockValue } = block;
  const explorerUrl = explorerUrlOf(chainId, blockNumber);
  return {
    agreed: blockValue.toLowerCase() as Hash32,
    result: {
      ...base,
      status: "not-checked",
      note: M["block.stored"],
      details: [
        { label: "block number", value: blockNumber.toString() },
        { label: "block value (stored with the round)", value: blockValue },
      ],
      ...(explorerUrl === undefined ? {} : { explorerUrl }),
    },
  };
};
