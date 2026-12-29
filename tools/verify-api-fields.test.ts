// The verify page's closed reader (specs/verify-page.md, The evidence) against the vendored verify API document: every object
// schema of the document is read, and each reader names exactly the fields
// the schema's `properties` define. A document that adds or removes a field,
// or a reader that names one the document lacks, fails here until the other
// follows. The readers' field objects are exported for this test only.

import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import {
  objectSchemas,
  propertiesAt,
  schemaText as schema,
  verifyApiDocument as document,
} from "./verify-api-document.ts";

const root = join(import.meta.dirname, "..");

type Fields = Readonly<Record<string, unknown>>;
const load = async (name: string): Promise<Readonly<Record<string, Fields>>> =>
  (await import(
    pathToFileURL(join(root, "apps", "verify", "src", name)).href
  )) as Readonly<Record<string, Fields>>;

const [
  body,
  parts,
  game,
  amount,
  book,
  delegation,
  close,
  start,
  round,
  records,
  status,
] = await Promise.all([
  load("verify-body.ts"),
  load("verify-parts.ts"),
  load("verify-game.ts"),
  load("verify-amount.ts"),
  load("verify-book.ts"),
  load("verify-delegation.ts"),
  load("verify-close-authorization.ts"),
  load("verify-signed-start.ts"),
  load("verify-new-round.ts"),
  load("verify-records.ts"),
  load("status-body.ts"),
]);

/** Each object schema of the document, with the reader's field object. */
const READERS: Readonly<Record<string, Fields | undefined>> = {
  RoundVerification: body["ROUND_VERIFICATION_FIELDS"],
  Kernel: parts["KERNEL_FIELDS"],
  SignedAction: parts["SIGNED_ACTION_FIELDS"],
  Check: parts["CHECK_FIELDS"],
  RecomputedStep: parts["RECOMPUTED_STEP_FIELDS"],
  Recomputation: parts["RECOMPUTATION_FIELDS"],
  Entropy: parts["ENTROPY_FIELDS"],
  Commitment: parts["COMMITMENT_FIELDS"],
  CreateRoundAuth: round["CREATE_ROUND_AUTH_FIELDS"],
  Reveal: parts["REVEAL_FIELDS"],
  Game: game["GAME_FIELDS"],
  PayoutTerms: game["PAYOUT_TERMS_FIELDS"],
  TermsNode: game["TERMS_NODE_FIELDS"],
  Amount: amount["AMOUNT_FIELDS"],
  DrawnRow: book["DRAWN_ROW_FIELDS"],
  BookTableRow: book["BOOK_TABLE_ROW_FIELDS"],
  BookVerification: book["BOOK_VERIFICATION_FIELDS"],
  KeyDelegationEvidence: delegation["KEY_DELEGATION_FIELDS"],
  CloseAuthorization: close["CLOSE_AUTHORIZATION_FIELDS"],
  SignedPlayerStart: start["SIGNED_PLAYER_START_FIELDS"],
  ReceivedStart: start["RECEIVED_START_FIELDS"],
  PlayerStart: start["PLAYER_START_FIELDS"],
  DrawRegistryDomain: start["DRAW_REGISTRY_DOMAIN_FIELDS"],
  PlayerSeedEvidence: start["PLAYER_SEED_EVIDENCE_FIELDS"],
  PlayerSeedCommitment: start["PLAYER_SEED_COMMITMENT_FIELDS"],
  PlayerSeedStart: start["PLAYER_SEED_START_FIELDS"],
  PlayerSeedStartEvidence: start["PLAYER_SEED_START_EVIDENCE_FIELDS"],
  PlayerSeedStartReceipt: start["PLAYER_SEED_START_RECEIPT_FIELDS"],
  OpeningMessages: start["OPENING_MESSAGES_FIELDS"],
  MarkReadyAuth: start["MARK_READY_AUTH_FIELDS"],
  PlayerSeedRecords: records["RECORDS_FIELDS"],
  RecordStatement: records["RECORD_STATEMENT_FIELDS"],
  RecordProof: records["RECORD_PROOF_FIELDS"],
  RecordLogRef: records["RECORD_LOG_FIELDS"],
  RecordHead: records["BATCH_HEAD_FIELDS"],
  RecordClose: records["CLOSED_RECORD_FIELDS"],
  RecordIncident: records["RECORD_INCIDENT_FIELDS"],
  VerifierStatus: status["VERIFIER_STATUS_FIELDS"],
  VerifierMismatches: status["STATUS_MISMATCHES_FIELDS"],
  VerifierMismatch: status["STATUS_MISMATCH_FIELDS"],
  VerifierCoverage: status["STATUS_COVERAGE_FIELDS"],
  VerifierLastSweep: status["STATUS_LAST_SWEEP_FIELDS"],
  VerifierTail: status["STATUS_TAIL_FIELDS"],
  VerifierKernel: status["STATUS_KERNEL_FIELDS"],
};

/**
 * The object schemas the page never reads as a body: `Problem` is an error's
 * body, and the page branches on the status only (V-9, V-10).
 */
const NOT_READ: readonly string[] = ["Problem"];

/**
 * Every `properties:` block nested inside a component schema (deeper than a
 * schema's own, at 6 spaces), as `schema@indent`.
 */
const nestedPropertiesBlocks = (): readonly string[] => {
  const components = document.slice(document.indexOf("\n  schemas:\n"));
  const found: string[] = [];
  let current = "";
  for (const line of components.split("\n")) {
    const name = /^ {4}([A-Za-z0-9]+):$/u.exec(line)?.[1];
    if (name !== undefined) current = name;
    const block = /^( +)properties:$/u.exec(line)?.[1];
    if (block !== undefined && block.length > 6) {
      found.push(`${current}@${String(block.length)}`);
    }
  }
  return found;
};

const keysOf = (fields: Fields | undefined): readonly string[] =>
  Object.keys(fields ?? {}).toSorted();

/** `KeyDelegationEvidence.domain`'s properties (12-space indent). */
const domainProperties = (): readonly string[] => {
  const text = schema("KeyDelegationEvidence");
  return propertiesAt(text.slice(text.indexOf("\n        domain:\n")), 10);
};

describe("the closed reader against the vendored verify API document", () => {
  it("reads every object schema the document defines, apart from `Problem`", () => {
    expect(objectSchemas().toSorted()).toEqual(
      [...Object.keys(READERS), ...NOT_READ].toSorted(),
    );
  });

  it.each(Object.keys(READERS))("names exactly `%s`'s properties", name => {
    expect(keysOf(READERS[name]).length).toBeGreaterThan(0);
    expect(keysOf(READERS[name])).toEqual(propertiesAt(schema(name), 6));
  });

  it("names exactly `KeyDelegationEvidence.domain`'s properties", () => {
    expect(domainProperties()).toEqual(["name", "version"]);
    expect(keysOf(delegation["KEY_DELEGATION_DOMAIN_FIELDS"])).toEqual(
      domainProperties(),
    );
  });

  it("finds a nested object only at `KeyDelegationEvidence.domain`", () => {
    // Any other nested object would need its own reader and its own case here.
    expect(nestedPropertiesBlocks()).toEqual(["KeyDelegationEvidence@10"]);
  });

  it("reads the properties block of a schema, and only that block", () => {
    expect(propertiesAt(schema("Amount"), 6)).toEqual([
      "amount",
      "currency",
      "decimals",
    ]);
    expect(propertiesAt(schema("RoundId"), 6)).toEqual([]);
  });
});
