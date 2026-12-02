// The fake Solana RPC (RFC-007, T-42, VT-15): a route per configured endpoint
// answering from a scripted ledger, one of the vendored `entropy/v1/solana`
// reads (solana-ledger.ts). For the signed start's slot read (W-78), a scene may
// also give the finalized head a block (`headBlock`): `getBlock` of the slot
// `getSlot` answers, with the read's own block options, answers that block with
// the scripted blockhash in base58, so the kit's sample is that slot and hash.
// Each provider's behavior applies to it as to the ledger's block: `skip` and
// `gap` answer -32007 for it, `pruned` -32001, `error` -32000; `other-hash`
// gives it another hash (the providers disagree), and `ahead` answers
// `getSlot` six slots on (one past the shell's five-slot freshness), so a
// sample at the lowest final slot is stale against the highest.

import { createHash } from "node:crypto";

import type { BrowserContext, Route } from "@playwright/test";

import type {
  RpcAnswer,
  RpcCallRecord,
  RpcEndpointConfig,
} from "./fake-rpc.ts";
import {
  blockOptionsOf,
  type Exchange,
  findExchange,
  producedBlock,
  relocated,
  SKIPPED_CODE,
  type SolanaLedger,
} from "./solana-ledger.ts";

export type SolanaBehavior =
  | "agree"
  | "other-cluster"
  | "error"
  | "lagging"
  | "skip"
  | "gap"
  | "pruned"
  | "other-hash"
  | "ahead";

/** How far `ahead` moves a provider's head: one past the five-slot freshness. */
export const AHEAD_SLOTS = 6n;

export const MAINNET_GENESIS = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
export const TESTNET_GENESIS = "4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY";

export const PRUNED_CODE = -32_001;

export type SolanaScene = {
  readonly ledger: SolanaLedger;
  readonly lagMargin: bigint;
  /** The finalized head's blockhash, `0x` hex: the kit's slot read (W-78). */
  readonly headBlock?: string;
};

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** `0x` hex bytes in base58, as Solana writes a blockhash. */
export const base58Of = (hex: string): string => {
  const digits = hex.replace(/^0x/u, "");
  let value = BigInt(`0x${digits === "" ? "0" : digits}`);
  let out = "";
  while (value > 0n) {
    out = (BASE58[Number(value % 58n)] ?? "") + out;
    value /= 58n;
  }
  const zeros = /^(?:00)*/u.exec(digits)?.[0].length ?? 0;
  return "1".repeat(zeros / 2) + out;
};

/** Another 32-byte hash than `hex`: its SHA-256. */
export const otherHash = (hex: string): string =>
  `0x${createHash("sha256")
    .update(Buffer.from(hex.replace(/^0x/u, ""), "hex"))
    .digest("hex")}`;

/** The head's block exchange for `behavior`, when the scene gives one. */
export const headExchange = (
  behavior: SolanaBehavior,
  scene: SolanaScene,
): Exchange | undefined => {
  const { ledger, headBlock } = scene;
  const block = producedBlock(ledger);
  if (headBlock === undefined || block === undefined) return undefined;
  const slot = ledger.finalizedSlot;
  const params = [Number(slot), blockOptionsOf(ledger)];
  if (behavior === "skip" || behavior === "gap") {
    return {
      method: "getBlock",
      params,
      answer: {
        error: {
          code: SKIPPED_CODE,
          message: `Slot ${slot.toString()} was skipped, or missing due to ledger jump to recent snapshot`,
        },
      },
    };
  }
  const hash = behavior === "other-hash" ? otherHash(headBlock) : headBlock;
  return {
    method: "getBlock",
    params,
    answer: {
      result: {
        ...block,
        blockhash: base58Of(hash),
        parentSlot: Number(slot - 1n),
      },
    },
  };
};

export type FakeSolanaRpcOptions = SolanaScene & {
  readonly endpoints: readonly RpcEndpointConfig[];
  readonly allowOrigin: string;
};

export type FakeSolanaRpc = {
  readonly behave: (provider: string, behavior: SolanaBehavior) => void;
  readonly calls: () => readonly RpcCallRecord[];
  readonly unexpected: () => readonly string[];
  readonly install: (context: BrowserContext) => Promise<void>;
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFinalized = (params: unknown): boolean =>
  Array.isArray(params) &&
  params.length === 1 &&
  isRecord(params[0]) &&
  Object.keys(params[0]).length === 1 &&
  params[0]["commitment"] === "finalized";

const isEmpty = (params: unknown): boolean =>
  Array.isArray(params) && params.length === 0;

export const exchangesFor = (
  behavior: SolanaBehavior,
  ledger: SolanaLedger,
): readonly Exchange[] =>
  behavior === "skip" || behavior === "gap"
    ? relocated(ledger, behavior)
    : ledger.exchanges;

const recognisedAnswer = (
  behavior: SolanaBehavior,
  method: string,
  params: unknown,
  scene: SolanaScene,
  exchanges: readonly Exchange[],
): RpcAnswer | undefined => {
  if (method === "getGenesisHash") {
    return isEmpty(params)
      ? {
          result:
            behavior === "other-cluster" ? TESTNET_GENESIS : MAINNET_GENESIS,
        }
      : undefined;
  }
  if (method === "getSlot") {
    if (!isFinalized(params)) return undefined;
    const lag = behavior === "lagging" ? scene.lagMargin + 1n : 0n;
    const ahead = behavior === "ahead" ? AHEAD_SLOTS : 0n;
    return { result: Number(scene.ledger.finalizedSlot - lag + ahead) };
  }
  const head = headExchange(behavior, scene);
  const found = findExchange(
    head === undefined ? exchanges : [head, ...exchanges],
    method,
    params,
  );
  if (found === undefined) return undefined;
  return behavior === "pruned" && method === "getBlock"
    ? {
        error: {
          code: PRUNED_CODE,
          message: "Block cleaned up, does not exist on node",
        },
      }
    : found.answer;
};

export const solanaAnswer = (
  behavior: SolanaBehavior,
  method: string,
  params: unknown,
  scene: SolanaScene,
  exchanges: readonly Exchange[],
): RpcAnswer | undefined => {
  const answer = recognisedAnswer(behavior, method, params, scene, exchanges);
  return behavior === "error" && answer !== undefined
    ? { error: { code: -32_000, message: "unavailable" } }
    : answer;
};

export const createFakeSolanaRpc = (
  options: FakeSolanaRpcOptions,
): FakeSolanaRpc => {
  const behaviors = new Map<string, SolanaBehavior>();
  const exchanges = new Map<SolanaBehavior, readonly Exchange[]>();
  const exchangesOf = (behavior: SolanaBehavior): readonly Exchange[] =>
    exchanges.get(behavior) ?? options.ledger.exchanges;
  const calls: RpcCallRecord[] = [];
  const unexpected: string[] = [];
  const cors = {
    "access-control-allow-origin": options.allowOrigin,
    "access-control-allow-methods": "POST",
    "access-control-allow-headers": "content-type",
    "cache-control": "no-store",
  };

  const handle =
    (provider: string) =>
    async (route: Route): Promise<void> => {
      const request = route.request();
      if (request.method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: cors });
        return;
      }
      let body: unknown;
      try {
        body = JSON.parse(request.postData() ?? "");
      } catch {
        body = undefined;
      }
      const behavior = behaviors.get(provider) ?? "agree";
      const method = isRecord(body) ? body["method"] : undefined;
      const params = isRecord(body) ? body["params"] : undefined;
      const answer =
        request.method() === "POST" &&
        isRecord(body) &&
        body["jsonrpc"] === "2.0" &&
        typeof method === "string"
          ? solanaAnswer(
              behavior,
              method,
              params,
              options,
              exchangesOf(behavior),
            )
          : undefined;
      if (answer === undefined) {
        unexpected.push(
          `${provider}: ${request.method()} ${String(method ?? "no method")} ${JSON.stringify(params)}`,
        );
        await route.fulfill({ status: 400, headers: cors, body: "" });
        return;
      }
      calls.push({ provider, method: String(method), params });
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: isRecord(body) ? (body["id"] ?? null) : null,
          ...answer,
        }),
      });
    };

  return {
    behave: (provider, behavior) => {
      if (!exchanges.has(behavior)) {
        exchanges.set(behavior, exchangesFor(behavior, options.ledger));
      }
      behaviors.set(provider, behavior);
    },
    calls: () => [...calls],
    unexpected: () => [...unexpected],
    install: async context => {
      for (const endpoint of options.endpoints) {
        // oxlint-disable-next-line no-await-in-loop -- one route per endpoint, in order
        await context.route(endpoint.url, handle(endpoint.provider));
      }
    },
  };
};
