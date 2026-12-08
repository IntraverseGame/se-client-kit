// The Snapshot vectors the fake Play API answers with. This module is the e2e
// suite's only importer of the test-only entry of the `contracts` package: the
// suite is development-only, and nothing here reaches a bundle.
//
// A `valid/` vector is a document the vendored `se.snapshot/1` schema accepts
// (the `snapshot` package's T-5 replay proves it), and the Play API document's
// `Snapshot` and `PlayProblem` components are generated from that schema, so a
// body taken from one is a body the document allows. Only `valid/` vectors are
// served, except through `invalidVector`, the one answer of W-28's rejected
// Snapshot: a body the document does not allow, on purpose.
//
// It also reads the action vectors of the vendored Coin Flip round
// (`typed-data/`, `signed-action/`), whose bytes the Wrapper must send, and the
// public test key of the signed-action vector (`signedActionTestKey`), which
// the round tests give the seeded random source so that the session's key is
// that vector's (round-play.ts). The key is read here at run time only and is
// never copied into a file (AGENTS.md). The signed start's `player-start/v1`
// files (`playerStartFile`) name their signers by address only.

import {
  kernelVectors,
  playerStartVectors,
  roundCommitmentVectors,
  snapshotV2Vectors,
  snapshotVectors,
} from "@intraverse/se-client-contracts/testing";

/** The definition a vector is an instance of, in the Play API document. */
export type VectorDefinition = "PlayProblem" | "Snapshot";

export type ValidVector = {
  readonly name: string;
  readonly definition: VectorDefinition;
  /** The document itself, as vendored. */
  readonly input: Readonly<Record<string, unknown>>;
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDefinition = (value: unknown): value is VectorDefinition =>
  value === "PlayProblem" || value === "Snapshot";

/**
 * The `snapshot-v2/valid/` vector the Wrapper reads where the suite names a
 * `valid/` (`se.snapshot/1`) one: the Wrapper refuses a version 1 Snapshot
 * (W-82), so the fake serves the same state as version 2.
 */
const V2_OF: Readonly<Record<string, string>> = {
  "coinflip-idle": "config-lifecycle-idle",
  "coinflip-starting": "config-lifecycle-starting-waiting",
  "coinflip-starting-created": "config-lifecycle-starting-waiting",
  "coinflip-active": "config-lifecycle-active",
  "coinflip-won": "config-lifecycle-won",
};

/**
 * The `valid/` vector `name`, checked to be an instance of `definition`. Throws
 * on an unknown name, a vector that is not `expected: "valid"`, or a vector of
 * another definition, so a test cannot serve a body the document does not allow
 * at that place.
 */
export const validVector = (
  name: string,
  definition: VectorDefinition,
): ValidVector => {
  const v2 = definition === "Snapshot" ? V2_OF[name] : undefined;
  if (v2 !== undefined) {
    return { name, definition, input: snapshotV2Input(v2) };
  }
  const file: unknown = snapshotVectors.valid[name];
  if (!isRecord(file)) {
    throw new Error(`no valid/ Snapshot vector named "${name}"`);
  }
  const { definition: actual, expected, input } = file;
  if (expected !== "valid" || !isDefinition(actual) || !isRecord(input)) {
    throw new Error(`vector "${name}" is not a valid Snapshot or PlayProblem`);
  }
  if (actual !== definition) {
    throw new Error(
      `vector "${name}" is a ${actual}, not the ${definition} this answer needs`,
    );
  }
  return { name, definition: actual, input };
};

/**
 * The `valid/` Snapshot `name` as vendored: an `se.snapshot/1` document, which
 * the Wrapper refuses (W-82).
 */
export const snapshotV1Document = (
  name: string,
): Readonly<Record<string, unknown>> => {
  const file: unknown = snapshotVectors.valid[name];
  const input = isRecord(file) ? file["input"] : undefined;
  if (!isRecord(input)) throw new Error(`no valid/ Snapshot vector "${name}"`);
  return input;
};

/** An amount a vector carries: the strings a test compares, never a number. */
export type VectorAmount = {
  readonly value: string;
  readonly formatted: string;
};

/** The amount at the top-level `field` of the `valid/` Snapshot `name`. */
export const amountOf = (name: string, field: string): VectorAmount => {
  const amount = validVector(name, "Snapshot").input[field];
  if (
    !isRecord(amount) ||
    typeof amount["value"] !== "string" ||
    typeof amount["formatted"] !== "string"
  ) {
    throw new TypeError(`${name} carries no ${field}`);
  }
  return { value: amount["value"], formatted: amount["formatted"] };
};

/** The names of the `valid/` vectors of one definition. */
export const validVectorNames = (
  definition: VectorDefinition,
): readonly string[] =>
  Object.entries(snapshotVectors.valid)
    .filter(([, file]) => isRecord(file) && file["definition"] === definition)
    .map(([name]) => name);

/**
 * The `invalid/` vector `name`, a Snapshot the schema refuses: only for the
 * answer that tests W-28's rejected Snapshot.
 */
export const invalidVector = (name: string): ValidVector["input"] => {
  const file: unknown = snapshotVectors.invalid[name];
  if (
    !isRecord(file) ||
    file["expected"] !== "invalid" ||
    file["definition"] !== "Snapshot" ||
    !isRecord(file["input"])
  ) {
    throw new Error(`no invalid/ Snapshot vector named "${name}"`);
  }
  return file["input"];
};

const fieldOf = (
  record: Readonly<Record<string, unknown>>,
  key: string,
  where: string,
): Readonly<Record<string, unknown>> => {
  const value = record[key];
  if (!isRecord(value)) throw new Error(`${where}: no ${key}`);
  return value;
};

const textOf = (
  record: Readonly<Record<string, unknown>>,
  key: string,
  where: string,
): string => {
  const value = record[key];
  if (typeof value !== "string") throw new TypeError(`${where}: no ${key}`);
  return value;
};

/** The base64 `typedData` of the `typed-data/` vector `name`. */
export const typedDataBase64 = (name: string): string => {
  const file: unknown = snapshotVectors.typedData[name];
  if (!isRecord(file)) throw new Error(`no typed-data/ vector named "${name}"`);
  return textOf(fieldOf(file, "typedData", name), "base64", name);
};

const signedAction = (name: string): Readonly<Record<string, unknown>> => {
  const file: unknown = snapshotVectors.signedAction[name];
  if (!isRecord(file)) {
    throw new Error(`no signed-action/ vector named "${name}"`);
  }
  return file;
};

/** The signature of the `signed-action/` vector `name`, as `0x` hex. */
export const signedActionSignature = (name: string): string =>
  textOf(fieldOf(signedAction(name), "signature", name), "hex", name);

/**
 * The signed cancel of the `signed-action/` vector `name`: the transcript head
 * it was signed over (`previous`), its signature, and its struct hash (the head
 * after it).
 */
export const signedCancel = (
  name: string,
): {
  readonly previous: string;
  readonly signature: string;
  readonly structHash: string;
} => {
  const file = signedAction(name);
  const message = fieldOf(fieldOf(file, "eip712", name), "message", name);
  return {
    previous: textOf(message, "previous", name),
    signature: textOf(fieldOf(file, "signature", name), "hex", name),
    structHash: textOf(file, "structHash", name),
  };
};

/**
 * The public test key the `signed-action/` vector `name` was signed with, and
 * its address. Public by design and test-only: it holds nothing. Read at run
 * time only; never copy it into a file.
 */
export const signedActionTestKey = (
  name: string,
): { readonly privateKey: string; readonly address: string } => {
  const key = fieldOf(signedAction(name), "testKey", name);
  return {
    privateKey: textOf(key, "privateKey", name),
    address: textOf(key, "address", name),
  };
};

/** A kernel vector of a public set (`kernel/public/v1/<set>`), as vendored. */
export const kernelVector = (set: string, name: string): unknown => {
  const found = (
    kernelVectors.v1[set] as { vectors: { vector: string }[] }
  ).vectors.find(v => v.vector === `kernel/public/v1/${set}/${name}`);
  if (found === undefined) throw new Error(`no kernel vector ${set}/${name}`);
  return found;
};

/** The `player-start/v1` file `name` (`vectors` or `start-receipts`). */
export const playerStartFile = (
  name: "vectors" | "start-receipts",
): Readonly<Record<string, unknown>> => {
  const file: unknown = playerStartVectors.v1[name];
  if (!isRecord(file)) throw new Error(`no player-start/v1 file "${name}"`);
  return file;
};

/** The `player-start/v2` file `name` (`vectors` or `start-receipts`). */
export const playerStartV2File = (
  name: "vectors" | "start-receipts",
): Readonly<Record<string, unknown>> => {
  const file: unknown = playerStartVectors.v2[name];
  if (!isRecord(file)) throw new Error(`no player-start/v2 file "${name}"`);
  return file;
};

/** The `round-commitment/v1` vectors file. */
export const roundCommitmentFile = (): Readonly<Record<string, unknown>> => {
  const file: unknown = roundCommitmentVectors.v1["vectors"];
  if (!isRecord(file)) throw new Error("no round-commitment/v1 vectors file");
  return file;
};

/**
 * The `input` of the `snapshot-v2/valid/` vector `name`: a `se.snapshot/2`
 * document the vendored schema accepts, as vendored (its signatures are
 * placeholders; the signed values are the commitment and receipt vectors').
 */
export const snapshotV2Input = (
  name: string,
): Readonly<Record<string, unknown>> => {
  const file: unknown = snapshotV2Vectors.valid[name];
  if (
    !isRecord(file) ||
    file["expected"] !== "valid" ||
    !isRecord(file["input"])
  ) {
    throw new Error(`no valid snapshot-v2 vector named "${name}"`);
  }
  return file["input"];
};

/** The `kernel/public/v1/round-seed` vector `name`: its input and expected. */
export const roundSeedVector = (
  name: string,
): {
  readonly input: Readonly<Record<string, string>>;
  readonly expected: Readonly<Record<string, string>>;
} =>
  kernelVector("round-seed", name) as {
    readonly input: Readonly<Record<string, string>>;
    readonly expected: Readonly<Record<string, string>>;
  };
