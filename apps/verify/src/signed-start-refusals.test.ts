// A signed-start book round's refusals and edge cases (V-24), over the
// page-written fixture and the Solana fake: a signed slot other than the one
// read, a skipped slot, no pinned Solana source, a `slotSource` outside 1 and
// 2, signatures `signing` refuses or the body cannot hold, a body without its
// entropy, and a delegation on a book round (V-18).

import { describe, expect, it } from "vitest";

import { checkOf } from "./fixtures/book-run.ts";
import { evidenceOfBody, highS } from "./fixtures/rounds.ts";
import { startBody, startConfig } from "./fixtures/signed-start-round.ts";
import { runStart } from "./fixtures/signed-start-run.ts";
import { URLS } from "./fixtures/solana-read.ts";
import { both } from "./fixtures/solana-round.ts";
import {
  agreeing,
  blockAt,
  skipping,
  SLOT,
  VALUE_B,
  type SolanaScript,
} from "./fixtures/solana-rpc.ts";
import { asRecord, vectorDelegation } from "./fixtures/verify-body.ts";
import { MESSAGES as M } from "./messages.ts";

const silent: SolanaScript = {
  genesis: { status: 503 },
  blocks: { [SLOT.toString()]: { status: 503 } },
};

const oneSkipping = (other: SolanaScript): Record<string, SolanaScript> =>
  Object.fromEntries(URLS.map((url, i) => [url, i === 0 ? skipping() : other]));

const signatureOf = (body: Record<string, unknown>): string =>
  String(asRecord(body["signedStart"])["signature"]);

describe("the signed slot", () => {
  it("fails checks 6 and 7 when the signed slot's block is not the signed blockhash", async () => {
    const other = SLOT + 1n;
    const { body } = await startBody({ slot: other.toString() });
    const report = await runStart(
      body,
      both({
        blocks: {
          [other.toString()]: { result: blockAt(other, VALUE_B.base58) },
        },
      }),
    );
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [6, 7] });
  });

  it("refuses a skipped signed slot, whose value is the next block's", async () => {
    const { body } = await startBody();
    const report = await runStart(body, both(skipping()));
    const block = checkOf(report, 6);
    expect(block.status).toBe("mismatch");
    expect(block.note).toBe(M["start.skipped"]);
    expect(block.comparisons.find(c => c.name === "slot")?.matches).toBe(false);
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [6] });
  });

  it.each([
    ["the other is silent", silent],
    ["the other reads another value", agreeing(VALUE_B.base58)],
  ])(
    "refuses a skipped signed slot on a read that fails because %s",
    async (_name, other) => {
      const { body } = await startBody();
      const report = await runStart(body, oneSkipping(other));
      const block = checkOf(report, 6);
      expect(block.status).toBe("mismatch");
      expect(block.note).toBe(M["start.skipped"]);
      expect(report.verdict).toEqual({ kind: "mismatch", failed: [6] });
    },
  );

  it("is not verified, never a mismatch, with no Solana source pinned", async () => {
    const { body } = await startBody();
    const { solana: _solana, ...sources } = startConfig.sources;
    const report = await runStart(body, {}, { ...startConfig, sources });
    const block = checkOf(report, 6);
    expect(block.status).toBe("unverified");
    expect(block.chainFailure).toBe("config");
    expect(block.comparisons).toEqual([]);
    expect(report.verdict).toEqual({ kind: "chain-unverified" });
  });
});

describe("check 11's refusals, shown and never thrown", () => {
  it.each([0, 3])("refuses slotSource %d", async slotSource => {
    const { body } = await startBody({}, b => {
      asRecord(asRecord(b["signedStart"])["playerStart"])["slotSource"] =
        slotSource;
    });
    const check = checkOf(await runStart(body), 11);
    expect(check.status).toBe("mismatch");
    expect(check.note).toContain("A value was refused (invalid-input).");
    expect(check.details).toContainEqual({
      label: "slotSource",
      value: String(slotSource),
    });
  });

  it("refuses a high-s signature", async () => {
    const { body } = await startBody({}, b => {
      asRecord(b["signedStart"])["signature"] = highS(signatureOf(b));
    });
    const report = await runStart(body);
    expect(checkOf(report, 11).note).toContain("A value was refused (high-s).");
    expect(report.verdict).toEqual({ kind: "mismatch", failed: [11] });
  });

  it("refuses a signature of the wrong length with the body (V-10)", async () => {
    const { body } = await startBody({}, b => {
      asRecord(b["signedStart"])["signature"] = signatureOf(b).slice(0, -2);
    });
    await expect(evidenceOfBody(body)).rejects.toThrow("does not validate");
  });
});

describe("the body around the start", () => {
  it("fails check 5 as missing without entropy, so no commitment", async () => {
    const { body } = await startBody({}, b => {
      Reflect.deleteProperty(b, "entropy");
    });
    const report = await runStart(body);
    const commitments = checkOf(report, 5);
    expect(commitments.status).toBe("mismatch");
    expect(commitments.note).toBe("A value it needs is missing.");
    expect(report.verdict).toMatchObject({ kind: "mismatch" });
  });

  it("refuses a signed start beside a key delegation (V-18)", async () => {
    const { body } = await startBody({}, b => {
      b["keyDelegation"] = vectorDelegation();
    });
    await expect(evidenceOfBody(body)).rejects.toThrow("does not validate");
  });
});
