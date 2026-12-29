// VT-3 and VT-16: the closed reader (The evidence, since the vendored document closed it)
// accepts a body that carries every optional field the vendored verify API
// document defines, on a config round started with a key delegation and on a
// book round. `tools/verify-api-fields.test.ts` holds each reader's fields to
// the document; this holds that a body using all of them is read. The optional
// fields are read from the document (`tools/verify-api-document.ts`: each
// object schema's `properties` less its `required`), never listed by hand.

import { describe, expect, it } from "vitest";

import {
  objectSchemas,
  optionalProperties,
  propertiesAt,
  schemaText,
} from "../../../tools/verify-api-document.ts";
import { BOOK_TABLE, bookBody } from "./fixtures/book-body.ts";
import { MAXIMAL_PROOF, MAXIMAL_RECORDS } from "./fixtures/maximal-records.ts";
import { playerSeedOf } from "./fixtures/player-seed-body.ts";
import { statusBody } from "./fixtures/status.ts";
import { asRecord, delegatedBody } from "./fixtures/verify-body.ts";
import { parseStatus } from "./status-body.ts";
import { parseEvidence } from "./verify-body.ts";
import { CHECK_NAMES } from "./verify-readers.ts";

type Json = Record<string, unknown>;

const HASH = `0x${"ab".repeat(32)}`;
const AMOUNT = { amount: "194", currency: "EUR", decimals: 2 };

const SIGNED_START = {
  playerStart: {
    round: HASH,
    session: HASH,
    currency: HASH,
    stake: "100",
    secretHash: HASH,
    clientSeed: HASH,
    cluster: HASH,
    slot: "400000000",
    blockhash: HASH,
    slotSource: 1,
  },
  signature: `0x${"ab".repeat(65)}`,
};

/** Every check name once, each with a detail. */
const CHECKS = CHECK_NAMES.map(name => ({
  name,
  result: "passed",
  detail: `the ${name} check`,
}));

/** The optional fields any round's body may carry, set on `body`. */
const withOptionals = (body: Json): Json => ({
  ...body,
  startRule: "player-seed",
  settledOffChain: true,
  demo: true,
  playerSeed: { ...playerSeedOf(), records: MAXIMAL_RECORDS },
  recordIncident: {
    kind: "chain",
    declaredAt: "2026-12-08T09:00:00Z",
    endsAt: "2026-12-08T11:00:00Z",
  },
  closeReason: "expired",
  voidReason: "ROOT_LOST",
  rejectCode: "INSUFFICIENT_FUNDS",
  kernel: {
    ...asRecord(body["kernel"]),
    vectorSets: ["kernel/public/v1/seed"],
  },
  commitment: { ...asRecord(body["commitment"]), commitmentRef: "commit-1" },
  entropy: { ...asRecord(body["entropy"]), value: HASH },
  reveal: {
    ...asRecord(body["reveal"]),
    seed: HASH,
    configuration: "0x0102",
  },
  transcriptHash: HASH,
  closeAuthorization: {
    payout: { ...AMOUNT },
    expired: false,
    resultHash: HASH,
    lastActionHash: HASH,
    expiry: 1_800_000_000,
    signature: `0x${"ab".repeat(65)}`,
  },
  signedStart: SIGNED_START,
  receivedStarts: [{ ...SIGNED_START, code: "SECOND_START" }],
  startRefusal: "START_TIMEOUT",
  recomputed: { ...asRecord(body["recomputed"]), payout: { ...AMOUNT } },
  checks: CHECKS,
});

/** The object schemas of a body's nested objects, by the field that holds one. */
const NESTED: Readonly<Record<string, string>> = {
  game: "Game",
  commitment: "Commitment",
  entropy: "Entropy",
  reveal: "Reveal",
  recomputed: "Recomputation",
  playerSeed: "PlayerSeedEvidence",
};

/** The status body's objects that have an optional field (V-43). */
const STATUS_SCHEMAS = [
  ["coverage", "VerifierCoverage"],
  ["lastSweep", "VerifierLastSweep"],
  ["tail", "VerifierTail"],
] as const;

/** `schema`'s optional fields that `value` lacks, each prefixed with `at`. */
const lacking = (value: unknown, schema: string, at: string): string[] =>
  optionalProperties(schema)
    .filter(key => !Object.hasOwn(asRecord(value), key))
    .map(key => `${at}${key}`);

/**
 * The document's optional fields that `body` leaves out, apart from `except`:
 * the top level's (`RoundVerification`'s), each nested object's, and each
 * check's, every list derived from the document.
 */
const missingOptionals = (body: Json, except: readonly string[]): string[] => {
  return [
    ...lacking(body, "RoundVerification", ""),
    ...Object.entries(NESTED).flatMap(([field, schema]) =>
      lacking(body[field], schema, `${field}.`),
    ),
    ...lacking(
      asRecord(body["playerSeed"])["commitment"],
      "PlayerSeedCommitment",
      "playerSeed.commitment.",
    ),
    ...lacking(
      asRecord(body["playerSeed"])["records"],
      "PlayerSeedRecords",
      "playerSeed.records.",
    ),
    ...lacking(
      MAXIMAL_RECORDS.close,
      "RecordClose",
      "playerSeed.records.close.",
    ),
    ...lacking(MAXIMAL_PROOF, "RecordProof", "playerSeed.records.proofs[]."),
    ...(body["receivedStarts"] as readonly unknown[]).flatMap(start =>
      lacking(start, "ReceivedStart", "receivedStarts[]."),
    ),
    ...(body["checks"] as readonly unknown[]).flatMap(check =>
      lacking(check, "Check", "checks[]."),
    ),
  ].filter(key => !except.includes(key));
};

/**
 * What a book round never carries: a delegation (V-22), and the config round's
 * fields a body with `book` fails on (the errors table; V-10, V-18).
 */
const BOOK_ROUND_LACKS: readonly string[] = [
  "keyDelegation",
  "readyHash",
  "game.terms",
  "commitment.createRoundAuth",
];

/** A book round with every optional field the document defines for it. */
const maximalBookBody = async (): Promise<Json> => {
  const body = withOptionals(await bookBody());
  return {
    ...body,
    // The default book body carries no table (check 8 is then not checked).
    book: {
      ...asRecord(body["book"]),
      table: BOOK_TABLE.table,
      actionKey: `0x${"56".repeat(20)}`,
      resultHash: HASH,
      createdHash: HASH,
      registry: {
        chainId: "31337",
        verifyingContract: `0x${"12".repeat(20)}`,
      },
    },
    seedHash: HASH,
    commitment: {
      ...asRecord(body["commitment"]),
      registryChainId: 1,
      registryAddress: `0x${"12".repeat(20)}`,
      adminSigner: `0x${"34".repeat(20)}`,
    },
  };
};

/** A delegated config round with every optional field the document defines. */
const maximalConfigBody = (): Json => {
  const body = withOptionals(delegatedBody());
  return {
    ...body,
    // A config round's `recomputed.draw` is read as nothing.
    recomputed: {
      ...asRecord(body["recomputed"]),
      draw: { index: 0, multiplierMilli: "0" },
    },
    shape: [2],
    payout: { ...AMOUNT },
    seedHash: HASH,
    readyHash: HASH,
    actions: [
      {
        sequence: 1,
        kind: "action",
        action: "pick",
        path: [1],
        previous: HASH,
        signature: `0x${"ab".repeat(65)}`,
      },
    ],
  };
};

describe("a body with every optional field the document defines", () => {
  it("is read on a config round with a key delegation", () => {
    const body = maximalConfigBody();
    const evidence = parseEvidence(body);
    expect(evidence).toBeDefined();
    expect(evidence?.keyDelegation?.noticeId).toBe("en-draft-1");
    expect(evidence?.closeReason).toBe("expired");
    expect(evidence?.payout?.value).toBe(194n);
    // Check 10's evidence (V-23): the signed actions and the transcript head.
    expect(evidence?.actions).toEqual(body["actions"]);
    expect(evidence?.transcriptHash).toBe(body["transcriptHash"]);
    // The close authorization and the signed start are carried, never checked
    // (V-23, V-24): a payout as a bigint, the stake and slot as text.
    expect(evidence?.closeAuthorization).toMatchObject({
      payout: { value: 194n, formatted: "1.94 EUR", unit: "EUR" },
      expired: false,
      expiry: 1_800_000_000,
    });
    expect(evidence?.signedStart?.playerStart.stake).toBe("100");
    expect(evidence?.receivedStarts?.[0]?.code).toBe("SECOND_START");
    expect(evidence?.startRefusal).toBe("START_TIMEOUT");
    // V-38: the rule set, the commitment, every start with its receipt.
    expect(evidence?.startRule).toBe("player-seed");
    expect(evidence?.playerSeed?.commitment?.stake).toBe("100");
    expect(evidence?.playerSeed?.starts[0]?.receipt.result).toBe(1);
    expect(evidence?.playerSeed?.openedSeedHash).toBe(HASH);
  });

  it("looks at every object schema that has an optional field", () => {
    // `BookVerification`'s are the book round's table (its own test), and
    // `Problem` is never read as a body (V-9, V-10).
    expect(
      objectSchemas()
        .filter(name => optionalProperties(name).length > 0)
        .toSorted(),
    ).toEqual(
      [
        "RoundVerification",
        ...Object.values(NESTED),
        "Check",
        "PlayerSeedCommitment",
        "PlayerSeedRecords",
        "RecordClose",
        "RecordProof",
        ...STATUS_SCHEMAS.map(([, schema]) => schema),
        "ReceivedStart",
        "BookVerification",
        "Problem",
      ].toSorted(),
    );
  });

  it("carries every optional field the document defines, `book` apart", () => {
    const body = maximalConfigBody();
    expect(missingOptionals(body, ["book"])).toEqual([]);
  });

  it("is read whole in the verifier's status", () => {
    const body = statusBody();
    expect(
      STATUS_SCHEMAS.flatMap(([field, schema]) =>
        lacking(body[field], schema, `${field}.`),
      ),
    ).toEqual([]);
    expect(parseStatus(body)).toBeDefined();
  });

  it("is read on a book round, its table's every field included", async () => {
    const body = await maximalBookBody();
    expect(missingOptionals(body, BOOK_ROUND_LACKS)).toEqual([]);
    expect(Object.keys(asRecord(body["book"])).toSorted()).toEqual(
      propertiesAt(schemaText("BookVerification"), 6),
    );
    const evidence = parseEvidence(body);
    expect(evidence).toBeDefined();
    expect(evidence?.book?.mode).toBeDefined();
  });
});
