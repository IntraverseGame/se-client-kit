// A signed-start book round's refusals and edge cases (V-24), over the
// page-written fixture: no explorer link for a chain the page has none for, a
// `slotSource` outside 1 and 2, signatures `signing` refuses or the body cannot
// hold, a body without its entropy, and a delegation on a book round (V-18).

import { describe, expect, it } from "vitest";

import { checkOf } from "./fixtures/book-run.ts";
import { evidenceOfBody, highS } from "./fixtures/rounds.ts";
import { startBody } from "./fixtures/signed-start-round.ts";
import { runStart } from "./fixtures/signed-start-run.ts";
import { asRecord, vectorDelegation } from "./fixtures/verify-body.ts";

const signatureOf = (body: Record<string, unknown>): string =>
  String(asRecord(body["signedStart"])["signature"]);

describe("the explorer link of the signed slot", () => {
  it("has none for a chain the page knows no explorer of", async () => {
    const { body } = await startBody({}, b => {
      asRecord(b["entropy"])["chainId"] = 1;
    });
    const block = checkOf(await runStart(body), 6);
    expect(block.status).toBe("not-checked");
    expect(block.explorerUrl).toBeUndefined();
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
