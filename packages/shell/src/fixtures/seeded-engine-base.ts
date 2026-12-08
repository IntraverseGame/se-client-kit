// Test-only: what the scripted engine (seeded-engine.ts) builds on: the vendored
// `snapshot-v2` templates, a validated reader of them, and a bet's body.

import { snapshotV2Vectors } from "@intraverse/se-client-contracts/testing";
import type { PlayRequest } from "@intraverse/se-client-play-client";
import type { Bytes32, Domain } from "@intraverse/se-client-signing";
import {
  validateSnapshotV2,
  type ValidSnapshotV2,
} from "@intraverse/se-client-snapshot";

export type Kind = "book" | "config";

/** The registry domain the pinned configuration names for config games. */
export const configDomain: Domain = {
  name: "SuperEngine",
  version: "1",
  chainId: 31_337n,
  verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
};

export const TEMPLATES = {
  book: {
    waiting: "book-lifecycle-starting-waiting",
    accepted: "book-lifecycle-won",
    won: "book-lifecycle-won",
    idle: "book-lifecycle-idle",
    noCommitment: "book-lifecycle-starting-no-commitment",
  },
  config: {
    waiting: "config-lifecycle-starting-waiting",
    accepted: "config-lifecycle-starting-accepted",
    active: "config-lifecycle-active",
    won: "config-lifecycle-won",
    idle: "config-lifecycle-idle",
    noCommitment: "config-lifecycle-starting-no-commitment",
  },
} as const;

export type Json = Record<string, unknown>;

export const obj = (value: unknown): Json => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("fixture: not an object");
  }
  return value as Json;
};

export const template = (name: string): Json => {
  const vectors: Readonly<Record<string, unknown>> = snapshotV2Vectors.valid;
  return structuredClone(obj(obj(vectors[name])["input"]));
};

/** A `se.snapshot/2` input, validated (a test never reads an unvalidated one). */
export const validatedV2 = (input: unknown): ValidSnapshotV2 => {
  const result = validateSnapshotV2(input);
  if (!result.ok) {
    throw new TypeError(
      `not a valid se.snapshot/2: ${result.issues.map(i => i.instancePath).join(", ")}`,
    );
  }
  return result.value;
};

export const hexOf = (bytes: Uint8Array): Bytes32 =>
  `0x${[...bytes].map(b => b.toString(16).padStart(2, "0")).join("")}`;

/** What a bet asked of the engine, read off its body. */
export type Bet = {
  readonly playerSeedHash: Bytes32;
  readonly actionKey: string;
  readonly stake: string;
  readonly unit: string;
};

export const betOf = (request: PlayRequest): Bet => {
  const body = obj(request.body);
  const bet = obj(body["bet"]);
  return {
    playerSeedHash: String(body["playerSeedHash"]) as Bytes32,
    actionKey: String(body["actionKey"]).toLowerCase(),
    stake: String(bet["value"]),
    unit: String(bet["unit"]),
  };
};
