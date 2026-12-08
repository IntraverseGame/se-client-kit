// The rows of a config round's board after its played path (V-38, check 17).

import type { Bytes32 } from "@intraverse/se-client-signing";

import type { Detail } from "./check-result.ts";
import { bytesFromHash } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import { kernelFor } from "./kernels.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import { playedPathOf } from "./signed-path.ts";

/** The most rows of the board the page derives (the played path's limit too). */
const MAX_BOARD_ROWS = 1000;

/**
 * The rows of the board after the played path: from the last played node (the
 * first when none was played), while the terms give one next node. The rows the
 * round did not play are what its seed held (V-38, check 17).
 */
const boardOf = (f: SeedFacts): readonly number[] => {
  const { terms } = f.evidence;
  const played =
    playedPathOf(f.evidence)?.map(m => m.node) ??
    f.evidence.steps.map(s => s.node);
  const nodes = played.length === 0 ? [0] : [...played];
  for (;;) {
    const last = terms[nodes.at(-1) as number];
    const [next, ...more] = last?.next ?? [];
    if (
      nodes.length >= MAX_BOARD_ROWS ||
      next === undefined ||
      more.length > 0 ||
      terms[next] === undefined ||
      (played.length === 0 && nodes.length === 1 && last === undefined)
    ) {
      return terms[nodes[0] as number] === undefined ? [] : nodes;
    }
    nodes.push(next);
  }
};

/** The board's rows as details: each row's losers, played or not. */
export const boardDetails = (
  f: SeedFacts,
  seed: Bytes32,
  playedRows: number,
): readonly Detail[] => {
  const kernel = kernelFor(f.evidence.kernelVersion);
  const bytes = bytesFromHash(seed);
  const { terms } = f.evidence;
  const nodes = boardOf(f);
  if (
    kernel === undefined ||
    bytes === undefined ||
    nodes.length <= playedRows
  ) {
    return [];
  }
  try {
    const derived = kernel.stepsDerive(
      bytes,
      nodes.map(n => ({
        n: terms[n]?.options ?? -1,
        k: terms[n]?.losers ?? -1,
      })),
    );
    return derived.slice(playedRows).map((row, i) => ({
      label: `board row ${String(playedRows + i + 1)} (not played), losers`,
      value: row.losers.length === 0 ? "none" : row.losers.join(", "),
    }));
  } catch (error) {
    if (!(error instanceof KernelError)) throw error;
    return [];
  }
};
