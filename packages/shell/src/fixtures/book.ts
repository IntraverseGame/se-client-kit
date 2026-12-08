// Test-only: the Snapshots of one book round (`playback`, W-50 to W-56), built
// from the vendored `snapshot-v2/valid/book-lifecycle-*` vectors and validated.
// Each is validated, so a test never reads an unvalidated document.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { validated, vectorInput } from "./vectors.ts";

export type BookStatus = "idle" | "starting" | "won" | "lost";

/** The book vectors' round id. */
export const BOOK_ROUND_ID = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3c";

type Input = Record<string, unknown>;

const objectAt = (parent: Input, key: string): Input => {
  const value = parent[key];
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`fixture: ${key} is not an object`);
  }
  return value as Input;
};

/**
 * A book Snapshot's input of `status`, as a test may change it before it
 * validates it: `idle` and `starting` (the commitment waiting for the start)
 * are the vendored vectors, `won` is the vendored vector, `lost` is it with a
 * payout of 0.
 */
export const bookInput = (status: BookStatus): Input => {
  if (status === "idle") return vectorInput("book-lifecycle-idle");
  if (status === "starting") {
    return vectorInput("book-lifecycle-starting-waiting");
  }
  const input = vectorInput("book-lifecycle-won");
  if (status === "lost") {
    input["status"] = "lost";
    input["payout"] = {
      value: "0",
      decimals: 2,
      unit: "EUR",
      normalized: 0,
      formatted: "€0.00",
    };
  }
  return input;
};

/** A validated book Snapshot of `status`. */
export const bookSnapshot = (status: BookStatus): ValidSnapshotV2 =>
  validated(bookInput(status));

/** `input` with its `version` set, validated. */
export const versioned = (input: Input, version: number): ValidSnapshotV2 =>
  validated({ ...input, version });

/** The `randomnessProof` of a book Snapshot input, to change in a test. */
export const proofOf = (input: Input): Input =>
  objectAt(objectAt(input, "proofs"), "randomnessProof");

/** The `config` of a Snapshot input, to change in a test. */
export const configOf = (input: Input): Input => objectAt(input, "config");

type Event = { index: number; type: string; data?: unknown };

/** The events of a `won` or `lost` input's draw, to change in a test. */
export const eventsOf = (input: Input): Event[] => {
  const draw = configOf(input)["draw"] as { events?: Event[] } | undefined;
  if (draw?.events === undefined) throw new TypeError("fixture: no draw");
  return draw.events;
};

/**
 * A `won` book Snapshot at `version` whose events carry `data`, in order (an
 * event past the list has none). Validated: the data is JSON.
 */
export const wonWithData = (
  data: readonly unknown[],
  version = 8,
): ValidSnapshotV2 => {
  const input = bookInput("won");
  input["version"] = version;
  for (const [index, event] of eventsOf(input).entries()) {
    if (index < data.length) event.data = data[index];
    else delete event.data;
  }
  return validated(input);
};

/**
 * A valid `won` book Snapshot whose first event's `data` is then set to `data`,
 * past validation: a value the network never yields (an accessor, a cycle, a
 * value that is not JSON), which only the copy's own guard meets.
 */
export const wonWithRawData = (data: unknown): ValidSnapshotV2 => {
  const snapshot = wonWithData([{}]);
  const config = snapshot.config as { draw?: { events: Event[] } };
  const [first] = config.draw?.events ?? [];
  if (first === undefined) throw new TypeError("fixture: no event");
  first.data = data;
  return snapshot;
};

/**
 * `data` nested `levels` objects deep (`{ n: { n: ... {} } }`), level 1
 * outermost.
 */
export const nested = (levels: number): Input => {
  let inner: Input = {};
  for (let level = 1; level < levels; level += 1) inner = { n: inner };
  return inner;
};

/** A `data` of exactly `values` values: the object, its array, and numbers. */
export const ofValues = (values: number): Input => ({
  items: Array.from({ length: values - 2 }, (_, index) => index),
});
