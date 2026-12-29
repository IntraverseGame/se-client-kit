// VT-29: the two rounds the engine recorded with a batched record, a config
// round won over two picks and a book round, are whole and match (V-46, V-47);
// one changed value of either fails.

import { describe, expect, it } from "vitest";

import { failedChecks } from "./fixtures/batched-plays.ts";
import {
  RECORDED_BATCHED,
  recordedBody,
  runRecordedBatched,
} from "./fixtures/recorded-batched.ts";
import { asRecord } from "./fixtures/verify-body.ts";

type Json = Record<string, unknown>;

const HASH = `0x${"5b".repeat(32)}`;
const recordsOf = (body: Json): Json =>
  asRecord(asRecord(body["playerSeed"])["records"]);
const lastOf = (body: Json, key: "statements" | "proofs"): Json => {
  const list = recordsOf(body)[key];
  return asRecord(Array.isArray(list) ? list.at(-1) : undefined);
};
const firstSignature = (body: Json): unknown => {
  const { statements } = recordsOf(body);
  return asRecord(Array.isArray(statements) ? statements[0] : undefined)[
    "signature"
  ];
};

const resultsOf = ({ checks }: Json): ReadonlySet<unknown> =>
  new Set(
    (Array.isArray(checks) ? checks : []).map(
      check => asRecord(check)["result"],
    ),
  );

const CALLS = {
  "batched-config": ["0xdd2be61d", "0xb7d225a6", "0xb24f5dd7"],
  "batched-book": ["0xdd2be61d", "0xb7d225a6"],
} as const;

const CHANGES: readonly (readonly [string, (body: Json) => void])[] = [
  [
    "another payout in the close",
    body => {
      const close = asRecord(recordsOf(body)["close"]);
      close["payout"] = { ...asRecord(close["payout"]), amount: "22" };
    },
  ],
  [
    "another result hash",
    body => {
      asRecord(recordsOf(body)["close"])["resultHash"] = HASH;
    },
  ],
  [
    "another evidence in the closed statement",
    body => {
      lastOf(body, "statements")["evidence"] = HASH;
    },
  ],
  [
    "the created statement's signature under the closed one",
    body => {
      lastOf(body, "statements")["signature"] = firstSignature(body);
    },
  ],
  [
    "another path",
    body => {
      lastOf(body, "proofs")["path"] = [HASH];
    },
  ],
  [
    "another head before the signed one",
    body => {
      asRecord(lastOf(body, "proofs")["head"])["prevHead"] = HASH;
    },
  ],
  [
    "no proof of the close, days later",
    body => {
      const { proofs } = recordsOf(body);
      recordsOf(body)["proofs"] = Array.isArray(proofs)
        ? proofs.slice(0, -1)
        : [];
    },
  ],
];

describe.each(RECORDED_BATCHED)("the recorded round %s", name => {
  it("matches, its record included", async () => {
    const { report, asked } = await runRecordedBatched(name);
    expect(report.verdict).toEqual({ kind: "matches", unrun: [14, 19] });
    expect(report.checks.find(c => c.id === 20)?.status).toBe("matches");
    expect(asked).toEqual(CALLS[name]);
  });

  it("is served with every check of the engine's own passed or not applicable", () => {
    expect(resultsOf(recordedBody(name))).toEqual(
      new Set(["passed", "not_applicable"]),
    );
  });

  it.each(CHANGES)("fails check 20 with %s", async (_, change) => {
    const { report } = await runRecordedBatched(name, change);
    expect(failedChecks(report)).toContain(20);
  });

  it("fails another settled payout", async () => {
    const { report } = await runRecordedBatched(name, body => {
      body["payout"] = { ...asRecord(body["payout"]), amount: "22" };
    });
    expect(failedChecks(report)).toContain(17);
  });
});
