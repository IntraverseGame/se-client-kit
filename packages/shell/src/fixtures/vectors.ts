// Test-only: the vendored vectors the shell's tests read, through the
// `contracts` test-only entry: the signing vectors' domain and worked round,
// and Snapshot documents. The files are data of unknown shape, so every field
// used is checked first.

import {
  signingVectors,
  snapshotV2Vectors,
  snapshotVectors,
} from "@intraverse/se-client-contracts/testing";
import type { Bytes32, Domain, Hex } from "@intraverse/se-client-signing";
import {
  type ValidSnapshotV2,
  validateSnapshotV2,
} from "@intraverse/se-client-snapshot";

export type Json = Readonly<Record<string, unknown>>;

export const record = (value: unknown, where: string): Json => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${where}: not an object`);
  }
  return value as Json;
};

export const text = (parent: Json, key: string, where: string): string => {
  const value = parent[key];
  if (typeof value !== "string") throw new TypeError(`${where}.${key}`);
  return value;
};

export const hex = (parent: Json, key: string, where: string): Hex => {
  const value = text(parent, key, where);
  if (!/^0x[0-9a-fA-F]*$/u.test(value)) throw new TypeError(`${where}.${key}`);
  return `0x${value.slice(2)}`;
};

const integer = (parent: Json, key: string, where: string): number => {
  const value = parent[key];
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new TypeError(`${where}.${key}`);
  }
  return value;
};

export type WorkedAction = {
  readonly kind: "action" | "cash-out";
  readonly action: string;
  readonly path: readonly number[];
  readonly sequence: number;
  readonly previous: Bytes32;
  readonly structHash: Bytes32;
  readonly digest: Bytes32;
};

const root = record(signingVectors, "signing");
const domainJson = record(root["domain"], "domain");
const newRound = record(root["newRound"], "newRound");

/** The signing vectors' EIP-712 domain. */
export const domain: Domain = {
  name: text(domainJson, "name", "domain"),
  version: text(domainJson, "version", "domain"),
  chainId: BigInt(integer(domainJson, "chainId", "domain")),
  verifyingContract: hex(domainJson, "verifyingContract", "domain"),
};

/** The worked round's `bytes32` round id. */
export const workedRound: Bytes32 = hex(newRound, "roundId", "newRound");

/** The worked round's `T_0` (the Ready evidence hash). */
export const workedInitial: Bytes32 = hex(root, "ready", "signing");

const actionsJson = root["actions"];
if (!Array.isArray(actionsJson)) throw new TypeError("actions");

/** The worked round's player messages, in order. */
export const workedActions: readonly WorkedAction[] = actionsJson.map(
  (value: unknown, index: number): WorkedAction => {
    const where = `actions[${index}]`;
    const entry = record(value, where);
    const kind = text(entry, "kind", where);
    const path = entry["path"];
    if (
      !Array.isArray(path) ||
      !path.every((step: unknown) => typeof step === "number")
    ) {
      throw new TypeError(`${where}.path`);
    }
    return {
      kind: kind === "CashOut" ? "cash-out" : "action",
      action: text(entry, "action", where),
      path: path as readonly number[],
      sequence: integer(entry, "sequence", where),
      previous: hex(entry, "previous", where),
      structHash: hex(entry, "structHash", where),
      digest: hex(entry, "digest", where),
    };
  },
);

/** A Snapshot `roundId` the tests use for their round. */
export const ROUND_ID = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d";

/** Another round's id. */
export const OTHER_ROUND_ID = "01927c5e-8b3a-7f21-9c4d-000000000001";

// The `snapshot-v2/valid` vector each status is built from, with the round's
// play (steps, progress, payout) of a version 1 steps vector, which has the
// three steps the shell's tests play; `canceled` changes the status of `active`.
const BASES = {
  idle: { vector: "config-lifecycle-idle" },
  starting: { vector: "config-lifecycle-starting-accepted" },
  active: {
    vector: "config-lifecycle-active",
    play: "cashorcrash-active-row2",
  },
  resolving: {
    vector: "config-lifecycle-active",
    play: "cashorcrash-resolving-row2",
    status: "resolving",
  },
  won: { vector: "config-lifecycle-won", play: "cashorcrash-won-cashout" },
  lost: {
    vector: "config-lifecycle-won",
    play: "cashorcrash-lost-row2",
    status: "lost",
  },
  canceled: {
    vector: "config-lifecycle-active",
    play: "cashorcrash-active-row2",
    status: "canceled",
  },
} as const;

const PLAY_FIELDS = [
  "step",
  "currentMultiplier",
  "bankedAmount",
  "cashOutValue",
  "closeReason",
  "payout",
  "config",
] as const;

export type Status = keyof typeof BASES;

/**
 * A validated Snapshot of `status`, built from the golden vector of that status
 * with `roundId` and `step` replaced. Fails when the result is not valid, so a
 * test never reads an unvalidated document.
 */
export const snapshot = (
  status: Status,
  changes: { readonly roundId?: string; readonly step?: number } = {},
): ValidSnapshotV2 => {
  const base = BASES[status];
  const vector = record(snapshotV2Vectors.valid[base.vector], status);
  const input: Record<string, unknown> = {
    ...record(vector["input"], `${status}.input`),
  };
  if ("play" in base) {
    const play = record(
      record(snapshotVectors.valid[base.play], base.play)["input"],
      `${base.play}.input`,
    );
    for (const field of PLAY_FIELDS) {
      if (field in play) input[field] = play[field];
      else delete input[field];
    }
  }
  if ("status" in base) input["status"] = base.status;
  if (changes.roundId !== undefined) input["roundId"] = changes.roundId;
  if (changes.step !== undefined) input["step"] = changes.step;
  const result = validateSnapshotV2(input);
  if (!result.ok) throw new TypeError(`${status}: the fixture is not valid`);
  return result.value;
};

/**
 * A deep copy of a vendored vector's `input`, by its name (a `snapshot-v2/`
 * vector, else a version 1 `problem-*` one, which carries no Snapshot), for a
 * test to change before it validates it.
 */
export const vectorInput = (name: string): Record<string, unknown> => {
  const vector = record(
    snapshotV2Vectors.valid[name] ?? snapshotVectors.valid[name],
    name,
  );
  return structuredClone(record(vector["input"], `${name}.input`));
};

/** `input` validated, or a thrown error: a test never reads it unvalidated. */
export const validated = (input: unknown): ValidSnapshotV2 => {
  const result = validateSnapshotV2(input);
  if (!result.ok) {
    throw new TypeError(
      `not a valid Snapshot: ${result.issues.map(i => i.instancePath).join(", ")}`,
    );
  }
  return result.value;
};

/** Every `snapshot-v2/valid` vector, validated. */
export const vectorSnapshots: readonly ValidSnapshotV2[] = Object.keys(
  snapshotV2Vectors.valid,
).map(name => validated(vectorInput(name)));

/** A `typed-data/` vector's expected `typedData`: its bytes in hex, and base64. */
export type TypedDataVector = {
  readonly hex: Hex;
  readonly base64: string;
};

/** The `typed-data/` vector `name`, read and checked. */
export const typedDataVector = (name: string): TypedDataVector => {
  const vectors: Readonly<Record<string, unknown>> = snapshotVectors.typedData;
  const vector = record(vectors[name], name);
  const typedData = record(vector["typedData"], `${name}.typedData`);
  return {
    hex: hex(typedData, "hex", `${name}.typedData`),
    base64: text(typedData, "base64", `${name}.typedData`),
  };
};
