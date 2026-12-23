// Test-only. A batched config round that was played: a win over one signed
// pick and a player's cancel, each with the records the engine owes for it, and
// the whole page's run over them (V-23, V-47).

import {
  type Bytes32,
  domainSeparator,
  hashCloseRoundAuth,
  hashPlayerAction,
  hashPlayerCancel,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import { verifyPlayerSeedRound } from "../player-seed-round.ts";
import { CONFIG_STATUSES } from "../record-codec.ts";
import type { RoundEvidence } from "../round-evidence.ts";
import type { RoundReport } from "../round-report.ts";
import {
  keccakWords,
  recordsOf,
  type RecordsInput,
} from "./batched-records.ts";
import {
  batchedConfigRound,
  configChain,
  configHashes,
  factsFor,
  RESULT_HASH,
} from "./batched-rounds.ts";
import { ACTION_KEY, RUNTIME_KEY, seedCase } from "./player-seed-case.ts";
import { after, clock, type Rpc, word } from "./record-rpc.ts";
import { asRecord } from "./verify-body.ts";

type Json = Record<string, unknown>;
type Mutate = (body: Json) => void;

const { domain } = seedCase("config");
const { created, ready, round, seedHash } = configHashes();
const separator = domainSeparator(domain);

export const WON = "49000000";
const usd = (amount: string): Json => ({
  amount,
  currency: "USD",
  decimals: 6,
});

const firstOf = (list: unknown): unknown =>
  Array.isArray(list) ? list[0] : undefined;

type Played = { readonly served: Json; readonly hash: Bytes32 };

const pick = (tile: number): Played => {
  const message = { action: `pick row 0 tile ${String(tile)}`, path: [0] };
  const hash = hashPlayerAction({
    ...message,
    sequence: 1,
    round,
    previous: ready,
  });
  return {
    hash,
    served: {
      ...message,
      sequence: 1,
      kind: "action",
      previous: ready,
      signature: ACTION_KEY.sign(typedDataDigest(separator, hash)),
    },
  };
};

const cancel = (): Played => {
  const message = { action: "cancel", path: [] };
  const hash = hashPlayerCancel({
    ...message,
    sequence: 1,
    round,
    previous: ready,
  });
  return {
    hash,
    served: {
      ...message,
      sequence: 1,
      kind: "cancel",
      previous: ready,
      signature: ACTION_KEY.sign(typedDataDigest(separator, hash)),
    },
  };
};

const losingTile = (body: Json): number =>
  Number(
    firstOf(asRecord(firstOf(asRecord(body["recomputed"])["steps"]))["losers"]),
  );

const winning = (() => {
  let tile = 0;
  batchedConfigRound(undefined, body => {
    tile = 1 - losingTile(body);
  });
  return { tile, move: pick(tile) };
})();

export const winClosed = (payout: string): Bytes32 =>
  keccakWords(
    ready,
    word(BigInt(payout)),
    word(0),
    winning.move.hash,
    RESULT_HASH,
  );

/** The win's records, with the payout the `closed` statement was signed over. */
export const winRecords = (
  payout: string = WON,
  { extra, ...input }: Partial<RecordsInput> = {},
): Json =>
  recordsOf({
    domain,
    round,
    hashes: { created, ready, closed: winClosed(payout) },
    ...input,
    extra: {
      seedHash,
      close: {
        payout: usd(payout),
        expired: false,
        resultHash: RESULT_HASH,
        lastActionHash: winning.move.hash,
      },
      ...extra,
    },
  });

/** The win, its payout 49 by the page's own recomputation. */
export const wonRound = (
  records: unknown = winRecords(),
  mutate?: Mutate,
): RoundEvidence =>
  batchedConfigRound(records, body => {
    const losers = [losingTile(body)];
    Object.assign(body, {
      status: "won",
      payout: usd(WON),
      actions: [winning.move.served],
      transcriptHash: winning.move.hash,
      recomputed: {
        kind: "won",
        payout: usd(WON),
        steps: [{ node: 0, option: winning.tile, losers, survived: true }],
      },
    });
    mutate?.(body);
  });

/** A valid `closeAuthorization` of the win, by the engine's own key. */
export const winAuthorization = (): Json => {
  const signed = {
    expired: false,
    resultHash: RESULT_HASH,
    lastActionHash: winning.move.hash,
  };
  const expiry = 1_900_000_000;
  const digest = typedDataDigest(
    separator,
    hashCloseRoundAuth({
      ...signed,
      roundId: round,
      payoutAmount: BigInt(WON),
      expiry: BigInt(expiry),
    }),
  );
  return {
    ...signed,
    payout: usd(WON),
    expiry,
    signature: RUNTIME_KEY.sign(digest),
  };
};

const canceling = cancel();
export const CANCELED = keccakWords(ready, canceling.hash);

export const cancelRecords = ({
  extra,
  ...input
}: Partial<RecordsInput> = {}): Json =>
  recordsOf({
    domain,
    round,
    hashes: { created, ready, canceled: CANCELED },
    ...input,
    extra: { seedHash, ...extra },
  });

export const canceledRound = (
  records: unknown = cancelRecords(),
  mutate?: Mutate,
): RoundEvidence =>
  batchedConfigRound(records, body => {
    Object.assign(body, {
      status: "canceled",
      payout: undefined,
      actions: [canceling.served],
      transcriptHash: canceling.hash,
      recomputed: { kind: "none", steps: [] },
    });
    mutate?.(body);
  });

/** The page's whole run over a batched round. */
export const runBatched = (
  evidence: RoundEvidence,
  net: Rpc = configChain(),
  now: number = after,
): Promise<RoundReport> =>
  verifyPlayerSeedRound(
    { fetch: net.fetch, clock, now: () => now },
    factsFor(evidence),
    "none",
  );

export const failedChecks = ({ verdict }: RoundReport): readonly number[] =>
  verdict.kind === "mismatch" ? verdict.failed : [];

/** An endpoint whose config registry holds the round under `evidence`. */
export const held = (
  status: "Ready" | "Closed" | "Canceled",
  evidence: string,
): ReturnType<typeof configChain> =>
  configChain({
    getRound: `0x${[
      word(CONFIG_STATUSES.indexOf(status)),
      word(0),
      word(0),
      word(1),
      word(0),
      String(seedCase("config").commitment["actionKey"])
        .slice(2)
        .padStart(64, "0"),
      evidence.slice(2),
      word(0),
    ].join("")}`,
  });
