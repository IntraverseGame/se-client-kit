// A signed-start book round's checks run end to end (V-24), over the
// page-written fixture of `fixtures/signed-start-round.ts` and the Solana fake:
// every check matches when nothing is changed; a start field signed otherwise
// than the round used fails the check that compares it, and nothing else; the
// quorum read of the signed slot never passes on a disagreement and is not a
// mismatch when it cannot read; and the on-chain draw record stays pending.

import { describe, expect, it } from "vitest";

import { checkOf, statuses } from "./fixtures/book-run.ts";
import { startBody, startConfig } from "./fixtures/signed-start-round.ts";
import { runStart } from "./fixtures/signed-start-run.ts";
import { URLS } from "./fixtures/solana-read.ts";
import { agreeing, SLOT, VALUE_B } from "./fixtures/solana-rpc.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { MESSAGES as M } from "./messages.ts";

const OTHER = `0x${"ab".repeat(32)}`;

const ALL_MATCH = [
  "1 matches",
  "2 not-applicable",
  "3 not-applicable",
  "4 not-applicable",
  "5 matches",
  "6 matches",
  "7 matches",
  "8 matches",
  "11 matches",
];

describe("a signed-start book round", () => {
  it("matches on every check, its start shown and its record pending", async () => {
    const { body } = await startBody();
    const report = await runStart(body);
    expect(statuses(report)).toEqual(ALL_MATCH);
    expect(report.verdict).toEqual({ kind: "matches" });
    const start = checkOf(report, 11);
    expect(start.title).toBe("Signed start");
    expect(start.note).toContain(M["start.session"]);
    expect(start.note).toContain(M["start.onchain"]);
    expect(start.details?.map(d => d.label)).toEqual([
      "startHash",
      "resultHash",
      "clientSeed",
      "slot",
      "slotSource",
    ]);
    expect(start.details).toContainEqual({
      label: "slot",
      value: String(SLOT),
    });
    expect(start.details).toContainEqual({ label: "slotSource", value: "1" });
    expect(checkOf(report, 6).comparisons.map(c => c.name)).toEqual([
      "entropy.chainId",
      "signedStart.blockhash",
      "cluster",
    ]);
  });

  it("labels the engine's fallback slot", async () => {
    const { body } = await startBody({ slotSource: 2 });
    const report = await runStart(body);
    expect(report.verdict).toEqual({ kind: "matches" });
    expect(checkOf(report, 11).details).toContainEqual({
      label: "slotSource",
      value: "2 (the engine's fallback slot)",
    });
  });

  it.each([
    ["round", { round: OTHER }, [11]],
    ["currency", { currency: OTHER }, [11]],
    ["stake", { stake: "101" }, [11]],
    ["secretHash", { secretHash: OTHER }, [5]],
    ["cluster", { cluster: OTHER }, [6]],
    ["blockhash", { blockhash: OTHER }, [6]],
    ["clientSeed", { clientSeed: OTHER }, [7]],
  ] as const)(
    "fails only the check that compares a signed %s",
    async (_name, signed, failed) => {
      const { body } = await startBody(signed);
      const report = await runStart(body);
      expect(report.verdict).toEqual({ kind: "mismatch", failed });
    },
  );

  it("fails check 11 when the start recovers to another key than book.actionKey", async () => {
    const { body } = await startBody({}, b => {
      asRecord(b["book"])["actionKey"] = `0x${"11".repeat(20)}`;
    });
    const report = await runStart(body);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [11] });
  });

  it("fails check 11 when the start is signed under another draw domain", async () => {
    const { body } = await startBody({}, undefined, {
      chainId: 1n,
      verifyingContract: "0x2222222222222222222222222222222222222222",
    });
    const report = await runStart(body);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [11] });
  });

  it("fails check 11 when the configuration pins no draw domain", async () => {
    const { body } = await startBody();
    const { drawRegistryDomain: _pinned, ...config } = startConfig;
    const report = await runStart(body, undefined, config);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [11] });
    expect(checkOf(report, 11).note).toContain(M["start.noDomain"]);
  });

  it("refuses a non-canonical signature as a mismatch, never a throw", async () => {
    const { body } = await startBody({}, b => {
      const start = asRecord(b["signedStart"]);
      // `v` of 0 instead of 27 or 28.
      start["signature"] = `${String(start["signature"]).slice(0, -2)}00`;
    });
    const check = checkOf(await runStart(body), 11);
    expect(check.status).toBe("mismatch");
    expect(check.note).toContain("A value was refused (invalid-signature-v).");
  });

  it("fails check 11 on a result hash the draw does not give (another startHash)", async () => {
    const { body } = await startBody({}, b => {
      asRecord(b["book"])["resultHash"] = OTHER;
    });
    const report = await runStart(body);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [11] });
  });

  it("keeps the on-chain record pending, and compares nothing, without book.resultHash", async () => {
    const { body } = await startBody({}, b => {
      Reflect.deleteProperty(asRecord(b["book"]), "resultHash");
    });
    const report = await runStart(body);
    expect(report.verdict).toEqual({ kind: "matches" });
    const check = checkOf(report, 11);
    expect(check.comparisons.map(c => c.name)).not.toContain("book.resultHash");
    expect(check.details).toContainEqual({
      label: "book.resultHash",
      value: M["check.notChecked"],
    });
    expect(check.note).toContain(M["start.onchain"]);
  });

  it.each([
    [
      "no payout",
      (b: Record<string, unknown>) => Reflect.deleteProperty(b, "payout"),
    ],
  ])(
    "says the result binding was not compared when it cannot be recomputed (%s)",
    async (_name, change) => {
      const { body } = await startBody({}, change);
      const report = await runStart(body);
      const check = checkOf(report, 11);
      expect(check.comparisons.map(c => c.name)).not.toContain(
        "book.resultHash",
      );
      expect(check.details).toContainEqual({
        label: "book.resultHash",
        value: M["check.notChecked"],
      });
    },
  );
});

describe("the quorum read of the signed slot", () => {
  const [a = "", b = ""] = URLS;

  it.each([
    ["a lone endpoint disagrees", agreeing(VALUE_B.base58), "hash-mismatch"],
    [
      "an endpoint lags, without the slot yet",
      { blocks: { [String(SLOT)]: { error: -32_004 } } },
      "too-few",
    ],
    [
      "an endpoint is unavailable",
      { blocks: { [String(SLOT)]: { status: 503 } } },
      "too-few",
    ],
  ] as const)(
    "is not verified, never matched, when %s",
    async (_case, other, reason) => {
      const { body } = await startBody();
      const report = await runStart(body, {
        [a]: agreeing(),
        [b]: other,
      });
      const block = checkOf(report, 6);
      expect(block.status).toBe("unverified");
      expect(block.chainFailure).toBe(reason);
      expect(checkOf(report, 7).status).toBe("not-checked");
      expect(report.verdict).toEqual({ kind: "chain-unverified" });
    },
  );
});

describe("a signed-start book round without its start", () => {
  it("checks the secret's commitment of a void and replays nothing", async () => {
    const { body } = await startBody({}, b => {
      b["status"] = "idle";
      b["voidReason"] = "START_TIMEOUT";
      b["startRefusal"] = "START_TIMEOUT";
      Reflect.deleteProperty(b, "signedStart");
      Reflect.deleteProperty(asRecord(b["reveal"]), "seed");
      Reflect.deleteProperty(b, "payout");
      Reflect.deleteProperty(b, "recomputed");
      Reflect.deleteProperty(asRecord(b["book"]), "drawn");
    });
    const report = await runStart(body, {});
    expect(statuses(report)).toEqual([
      "1 matches",
      "2 not-applicable",
      "3 not-applicable",
      "4 not-applicable",
      "5 matches",
      "6 not-checked",
      "7 not-checked",
      "8 not-checked",
      "11 not-checked",
    ]);
    expect(checkOf(report, 11).note).toBe(M["start.none"]);
    expect(report.verdict).toEqual({
      kind: "not-recomputable",
      reason: "voided",
    });
  });

  it("fails check 11 for a drawn round that publishes no start", async () => {
    const { body } = await startBody({}, b => {
      Reflect.deleteProperty(b, "signedStart");
      b["receivedStarts"] = [];
    });
    const report = await runStart(body, {});
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [11] });
  });
});

describe("a book round bound under the future-block mode", () => {
  it("has no check 11", async () => {
    const { body } = await startBody({}, b => {
      Reflect.deleteProperty(b, "signedStart");
    });
    const report = await runStart(body);
    expect(report.checks.map(c => c.id)).not.toContain(11);
  });
});
