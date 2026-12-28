// The verify page's reader (`apps/verify/src/verify-api.ts`) spells the vendored
// verify API document's string patterns and limits itself, since the document
// is data and not importable code. This test holds each spelling to the
// document, so a document that changes a pattern fails here until the reader
// follows (specs/verify-page.md, A-1).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const document = readFileSync(
  join(
    root,
    "packages",
    "contracts",
    "src",
    "schemas",
    "verify.v1.openapi.yaml",
  ),
  "utf8",
);

type Reader = {
  readonly PATTERNS: Readonly<Record<string, string>>;
  readonly BOOK_TABLE_MAX_ROWS: number;
  readonly NOTICE_MAX_LENGTH: number;
  readonly CHECK_NAMES: readonly string[];
};
const reader = (await import(
  pathToFileURL(join(root, "apps", "verify", "src", "verify-readers.ts")).href
)) as Reader;

const status: {
  readonly INCIDENTS_LISTED_MAX: number;
  readonly MISMATCHES_LISTED_MAX: number;
  readonly SWEEP_MAX_AGE_MS: number;
} = await import(
  pathToFileURL(join(root, "apps", "verify", "src", "status-body.ts")).href
);
const records: { readonly MAX_RECORDS: number; readonly MAX_PATH: number } =
  await import(
    pathToFileURL(join(root, "apps", "verify", "src", "verify-records.ts")).href
  );

/** `maxItems` of the list `property` of schema `name`. */
const limitOf = (name: string, property: string): number =>
  Number(
    new RegExp(
      `\\n {8}${property}:\\n {10}type: array\\n {10}maxItems: (\\d+)\\n`,
      "u",
    ).exec(schema(name))?.[1],
  );

/** The text of schema `name` under `components.schemas` (4-space indent). */
const schema = (name: string): string => {
  const start = document.indexOf(`\n    ${name}:\n`);
  if (start < 0) throw new Error(`no schema ${name}`);
  const rest = document.slice(start + 1);
  const end = rest.search(/\n {4}[A-Za-z0-9]+:\n/u);
  return end < 0 ? rest : rest.slice(0, end);
};

/** The first `pattern` written in `text`, unquoted. */
const patternIn = (text: string): string | undefined =>
  /pattern: "([^"\n]*)"/u.exec(text)?.[1];

/** The `pattern` of property `property` of schema `name` (8-space indent). */
const patternOf = (name: string, property: string): string | undefined => {
  const text = schema(name);
  const start = text.indexOf(`\n        ${property}:\n`);
  if (start < 0) return undefined;
  const rest = text.slice(start + 1);
  const end = rest.slice(1).search(/\n {8}[A-Za-z0-9]+:\n/u);
  return patternIn(end < 0 ? rest : rest.slice(0, end + 1));
};

/** The document's list of check names (`Check.name`'s `x-extensible-enum`). */
const checkNames = (): readonly string[] =>
  (
    /name:\n {10}type: string\n {10}x-extensible-enum:\n((?: {12}- [a-z_]+\n)+)/u.exec(
      schema("Check"),
    )?.[1] ?? ""
  )
    .split("\n")
    .filter(line => line !== "")
    .map(line => line.replace(/^ {12}- /u, ""));

/** The pattern of a flow-style property `{ type: string, pattern: "..." }`. */
const inlinePattern = (name: string, property: string): string | undefined =>
  new RegExp(`\\n {8}${property}: \\{[^\\n]*pattern: "([^"]*)"`, "u").exec(
    schema(name),
  )?.[1];

describe("the verify page's reader against the vendored verify API document", () => {
  it.each([
    ["roundId", "RoundId"],
    ["hex32", "Hex32"],
    ["address", "Address"],
    ["signature", "Signature"],
    ["hexBytes", "HexBytes"],
    ["amount", "Amount"],
  ] as const)("spells %s as the document's %s", (key, name) => {
    expect(patternIn(schema(name))).toBeDefined();
    expect(reader.PATTERNS[key]).toBe(patternIn(schema(name)));
  });

  it("spells roundId as the Snapshot schema's RoundId (V-4)", () => {
    const snapshot: unknown = JSON.parse(
      readFileSync(
        join(
          root,
          "packages",
          "contracts",
          "src",
          "schemas",
          "se.snapshot.v1.schema.json",
        ),
        "utf8",
      ),
    );
    expect(snapshot).toMatchObject({
      $defs: { RoundId: { pattern: reader.PATTERNS["roundId"] } },
    });
  });

  it.each([
    ["amount", "DrawnRow", "multiplierMilli"],
    ["cost", "BookVerification", "cost"],
    ["positive", "BookVerification", "totalWeight"],
    ["amount", "BookTableRow", "id"],
    ["amount", "BookTableRow", "weight"],
    ["amount", "BookTableRow", "multiplierMilli"],
  ] as const)("spells %s as the document's %s.%s (V-21)", (key, name, prop) => {
    expect(patternOf(name, prop)).toBeDefined();
    expect(reader.PATTERNS[key]).toBe(patternOf(name, prop));
  });

  it.each([
    ["stake", "PlayerStart", "stake"],
    ["slot", "PlayerStart", "slot"],
  ] as const)("spells %s as the document's %s.%s (V-24)", (key, name, prop) => {
    expect(inlinePattern(name, prop)).toBeDefined();
    expect(reader.PATTERNS[key]).toBe(inlinePattern(name, prop));
  });

  it("spells the draw registry's chain id as the document does (V-24)", () => {
    expect(inlinePattern("DrawRegistryDomain", "chainId")).toBe(
      reader.PATTERNS["registryChainId"],
    );
  });

  it("holds a book round's int64 fields to integers from their minimum (V-21)", () => {
    expect(schema("DrawnRow")).toMatch(
      /index:\n {10}type: integer\n {10}format: int64\n {10}minimum: 0\b/u,
    );
    expect(schema("BookVerification")).toMatch(
      /entryCount:\n {10}type: integer\n {10}format: int64\n {10}minimum: 1\b/u,
    );
    expect(schema("BookVerification")).toMatch(/required: \[mode\]/u);
  });

  it("caps `book.table` at the document's row limit, every row field required (V-21)", () => {
    const limit = /table:\n {10}type: array\n {10}maxItems: (\d+)\n/u.exec(
      schema("BookVerification"),
    )?.[1];
    expect(limit).toBeDefined();
    expect(reader.BOOK_TABLE_MAX_ROWS).toBe(Number(limit));
    expect(schema("BookTableRow")).toMatch(
      /required: \[id, weight, multiplierMilli\]/u,
    );
  });

  it("caps the status's lists and the records' at the document's limits (V-43, V-46, V-49)", () => {
    expect(limitOf("VerifierStatus", "incidents")).toBe(
      status.INCIDENTS_LISTED_MAX,
    );
    expect(limitOf("VerifierMismatches", "rounds")).toBe(
      status.MISMATCHES_LISTED_MAX,
    );
    expect(limitOf("PlayerSeedRecords", "statements")).toBe(
      records.MAX_RECORDS,
    );
    expect(limitOf("PlayerSeedRecords", "proofs")).toBe(records.MAX_RECORDS);
    expect(limitOf("RecordProof", "path")).toBe(records.MAX_PATH);
  });

  it("allows an `ok` the age the document allows its last full sweep (V-43)", () => {
    const hours =
      /`ok`: none of these, so the last full sweep can be up to (\d+) hours old/u.exec(
        schema("VerifierStatus").replaceAll(/\s+/gu, " "),
      )?.[1];
    expect(hours).toBeDefined();
    expect(status.SWEEP_MAX_AGE_MS).toBe(Number(hours) * 60 * 60 * 1000);
  });

  it("knows every record kind, form and check result the document names (V-46)", () => {
    expect(schema("RecordKind")).toContain(
      "enum: [created, ready, closed, canceled]",
    );
    expect(schema("RecordForm")).toContain("enum: [per_round, batched]");
    expect(schema("RecordIncident")).toContain("enum: [chain, pipeline]");
    expect(schema("Check")).toContain(
      "enum: [passed, failed, not_applicable, pending]",
    );
  });

  it("spells the house edge's pattern as an amount's", () => {
    expect(patternIn(schema("PayoutTerms"))).toBe(reader.PATTERNS["amount"]);
  });

  it("keeps an amount to 78 digits and decimals to 77", () => {
    const amount = schema("Amount");
    expect(amount).toMatch(/maxLength: 78\b/u);
    expect(amount).toMatch(/maximum: 77\b/u);
  });

  it("spells a key delegation's notice id and domain as the document does (V-22)", () => {
    const delegation = schema("KeyDelegationEvidence");
    expect(patternOf("KeyDelegationEvidence", "noticeId")).toBe(
      reader.PATTERNS["noticeId"],
    );
    const domain =
      /\n {12}name: \{ type: string, pattern: "([^"]*)" \}\n {12}version: \{ type: string, pattern: "([^"]*)" \}\n/u.exec(
        delegation,
      );
    expect(domain?.[1]).toBe(reader.PATTERNS["delegationName"]);
    expect(domain?.[2]).toBe(reader.PATTERNS["delegationVersion"]);
    expect(delegation).toMatch(
      new RegExp(
        `notice:\\n {10}type: string\\n {10}minLength: 1\\n {10}maxLength: ${String(reader.NOTICE_MAX_LENGTH)}\\n`,
        "u",
      ),
    );
    expect(delegation).toMatch(
      /required: \[wallet, actionKey, sessionId, expiry, noticeId, noticeHash, notice, signature, domain, acceptedAt\]/u,
    );
  });

  it("lists the document's check names, and only those (V-10)", () => {
    expect(checkNames()).toHaveLength(21);
    expect(checkNames()).toEqual(reader.CHECK_NAMES);
  });

  it("names the kernel version `kernel.version`, an integer from 1", () => {
    const kernel = schema("Kernel");
    expect(kernel).toMatch(/required: \[name, version, vectorSets\]/u);
    expect(kernel).toMatch(/version:\n {10}type: integer\n {10}minimum: 1\b/u);
  });
});
