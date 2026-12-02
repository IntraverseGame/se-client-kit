// The signed start's slot read (W-78): a finalized Solana slot that has a
// block, and its blockhash, from the configured `solana` source's endpoints
// with W-26a's and W-26b's quorum, never the engine's. One read is the tip
// check's round of calls (`getGenesisHash` and `getSlot` at `finalized` on
// every endpoint, tip-check-solana.ts), which must pass, then `getBlock` of
// `h_low` (the lowest final slot, one every answering endpoint has finalized)
// with the engine's options on every endpoint that gave a final slot: at least
// `minRpcQuorum` must give a blockhash, and all the same one. The sample is
// usable only within five slots of `h_top`, the head that read saw.
//
// A prefetched sample is checked against a fresh head before it is used: more
// than five slots behind, or a head read that fails, means a fresh sample, and
// a sample is used at most once. It logs nothing; nothing in it is secret.

import {
  type Clock,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "@intraverse/se-client-play-client";
import type { Bytes32 } from "@intraverse/se-client-signing";

import type { ChainConfig } from "./chain-config.ts";
import type { GetBlockOptions, RpcTransport } from "./rpc-transport.ts";
import { readBlockhash } from "./solana-answers.ts";
import type { SourceConfig } from "./source-config.ts";
import { ask, NO_ANSWER } from "./tip-check-ask.ts";
import { readSolanaTip, type SolanaTipReading } from "./tip-check-solana.ts";

/** How far behind the head a sample may be and still be signed (W-78). */
export const FRESH_SLOTS = 5n;

/** A usable sample of the kit's own endpoints. */
export type KitSlot = {
  readonly slot: bigint;
  readonly blockhash: Bytes32;
};

export type SlotSampler = {
  /** Starts a sample now, for `take` to check and use (before `start`). */
  readonly prefetch: () => void;
  /** A usable sample, or `undefined` when the kit cannot get one. */
  readonly take: () => Promise<KitSlot | undefined>;
};

export type SlotSamplerOptions = {
  readonly config: ChainConfig;
  readonly rpc: RpcTransport;
  readonly clock: Pick<Clock, "setTimeout" | "clearTimeout">;
  /** Each call's timeout; the Wrapper's 15 s by default (W-43). */
  readonly timeoutMs?: number;
};

type Sample = KitSlot & { readonly head: bigint };

const GET_BLOCK_OPTIONS: GetBlockOptions = Object.freeze({
  commitment: "finalized",
  encoding: "json",
  transactionDetails: "none",
  rewards: false,
  maxSupportedTransactionVersion: 0,
});

type SolanaSource = Extract<SourceConfig, { readonly kind: "solana" }>;

/** The configuration's `solana` source, if it pins one. */
export const solanaSourceOf = (
  config: ChainConfig,
): SolanaSource | undefined => {
  const source = Object.hasOwn(config.sources, "solana")
    ? config.sources["solana"]
    : undefined;
  return source?.kind === "solana" ? source : undefined;
};

const fresh = (sample: KitSlot, head: bigint): boolean =>
  head >= sample.slot && head - sample.slot <= FRESH_SLOTS;

/** The slot read, or `undefined` when the configuration has no `solana` source. */
export const createSlotSampler = (
  options: SlotSamplerOptions,
): SlotSampler | undefined => {
  const source = solanaSourceOf(options.config);
  if (source === undefined) return undefined;
  const quorum = options.config.minRpcQuorum;
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const asking = { transport: options.rpc, clock: options.clock };
  let prefetched: Promise<Sample | undefined> | undefined;

  const readHead = async (): Promise<SolanaTipReading | undefined> => {
    const reading = await readSolanaTip(asking, timeoutMs, source, quorum);
    return reading.failure === undefined ? reading : undefined;
  };

  const sample = async (): Promise<Sample | undefined> => {
    const reading = await readHead();
    if (reading === undefined || reading.low === null || reading.tip === null) {
      return undefined;
    }
    const slot = reading.low;
    const answered = source.endpoints.filter(
      (_, i) => reading.answers[i]?.finalSlot !== null,
    );
    const call = {
      method: "getBlock",
      params: [Number(slot), GET_BLOCK_OPTIONS],
    } as const;
    const hashes = (
      await Promise.all(
        answered.map(endpoint =>
          ask(asking, timeoutMs, endpoint, call, readBlockhash),
        ),
      )
    ).filter(hash => hash !== NO_ANSWER);
    const [blockhash] = hashes;
    // Too few answered, or they disagree: no sample (W-78's fallback).
    if (
      blockhash === undefined ||
      hashes.length < quorum ||
      hashes.some(hash => hash !== blockhash)
    ) {
      return undefined;
    }
    return Object.freeze({ slot, blockhash, head: reading.tip });
  };

  const usable = (got: Sample | undefined): KitSlot | undefined =>
    got !== undefined && fresh(got, got.head)
      ? Object.freeze({ slot: got.slot, blockhash: got.blockhash })
      : undefined;

  return Object.freeze({
    prefetch: (): void => {
      prefetched ??= sample();
    },
    take: async (): Promise<KitSlot | undefined> => {
      const cached = await prefetched;
      prefetched = undefined;
      if (cached !== undefined) {
        const head = (await readHead())?.tip;
        if (typeof head === "bigint" && fresh(cached, head))
          return usable(cached);
      }
      return usable(await sample());
    },
  });
};
