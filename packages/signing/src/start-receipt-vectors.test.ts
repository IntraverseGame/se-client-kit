// The backend's `player-start/v2` receipt vectors (W-86; T-62), replayed byte
// for byte: the receipt's type, hashes and exact signature by the runtime key,
// each result from 1 to 5, and every negative case refused as it says.

import { describe, expect, it } from "vitest";

import { encodeType, typeHash } from "./eip712.ts";
import { codeOf } from "./fixtures/helpers.ts";
import { START_RUNTIME_KEY, scriptedRandom } from "./fixtures/keys.ts";
import {
  domainOf,
  list,
  messageOf,
  must,
  receiptFile,
  receiptOf,
  startFile,
} from "./fixtures/seeded-vectors.ts";
import { hex, text } from "./fixtures/vectors.ts";
import { domainSeparator } from "./messages.ts";
import { hashStartReceipt, verifyStartReceipt } from "./seeded-start.ts";
import { createSigner } from "./signer.ts";
import { START_RECEIPT } from "./types.ts";

const where = "player-start/v2";
const runtime = createSigner({ random: scriptedRandom(START_RUNTIME_KEY) });
const signer = hex(startFile, "signer", where);
const positive = list(startFile, "positive", where);
type Entry = Record<string, unknown>;

describe("the player-start/v2 receipt vectors", () => {
  const receiptWhere = "player-start/v2 receipt vectors";
  const domain = domainOf(receiptFile, receiptWhere);
  const receiptSigner = hex(receiptFile, "signer", receiptWhere);
  const good = list(receiptFile, "positive", receiptWhere);
  const bad = list(receiptFile, "negative", receiptWhere);
  const startDigests = positive.map(v => hex(v, "digest", where));
  const nameIn = (entry: Entry): string => text(entry, "name", receiptWhere);
  const badNamed = (match: (name: string) => boolean) =>
    bad.filter(v => match(nameIn(v))).map(v => [nameIn(v), v] as const);
  const readReceipt = (entry: Entry) => ({
    receipt: receiptOf(messageOf(entry, receiptWhere), receiptWhere),
    signature: hex(entry, "signature", receiptWhere),
  });

  it("reproduce the type, its hash, the domain, and the signer", () => {
    expect(encodeType(START_RECEIPT)).toBe(
      text(receiptFile, "encodeType", receiptWhere),
    );
    expect(typeHash(START_RECEIPT)).toBe(
      hex(receiptFile, "typeHash", receiptWhere),
    );
    expect(domainSeparator(domain)).toBe(
      hex(receiptFile, "domainSeparator", receiptWhere),
    );
    expect(runtime.address).toBe(receiptSigner);
  });

  it.each(good.map(v => [nameIn(v), v] as const))(
    "%s: reproduces the hashes and exact signature, and verifies",
    (_, entry) => {
      const { receipt, signature } = readReceipt(entry);
      expect(hashStartReceipt(receipt)).toBe(
        hex(entry, "structHash", receiptWhere),
      );
      expect(runtime.sign(hex(entry, "digest", receiptWhere))).toBe(signature);
      expect(
        verifyStartReceipt(domain, receipt, signature, receiptSigner),
      ).toBe(true);
      expect(startDigests).toContain(receipt.start);
      expect(
        verifyStartReceipt(
          domain,
          { ...receipt, receivedAt: "1" },
          signature,
          receiptSigner,
        ),
      ).toBe(false);
    },
  );

  it("take every result from 1 to 5", () => {
    expect(good.map(v => readReceipt(v).receipt.result)).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it.each(badNamed(name => name === "result-0"))(
    "%s is refused",
    (_, entry) => {
      const { receipt, signature } = readReceipt(entry);
      expect(codeOf(() => hashStartReceipt(receipt))).toBe("invalid-input");
      expect(
        codeOf(() =>
          verifyStartReceipt(domain, receipt, signature, receiptSigner),
        ),
      ).toBe("invalid-input");
    },
  );

  // Signed under another domain: it verifies there, never under the
  // registry's own.
  it.each(badNamed(name => name.startsWith("wrong-domain")))(
    "%s",
    (_, entry) => {
      const { receipt, signature } = readReceipt(entry);
      expect(
        verifyStartReceipt(
          domainOf(entry, receiptWhere),
          receipt,
          signature,
          receiptSigner,
        ),
      ).toBe(true);
      expect(
        verifyStartReceipt(domain, receipt, signature, receiptSigner),
      ).toBe(false);
    },
  );

  it.each(badNamed(name => name === "wrong-signer-action-key"))(
    "%s",
    (_, entry) => {
      const { receipt, signature } = readReceipt(entry);
      expect(
        verifyStartReceipt(domain, receipt, signature, receiptSigner),
      ).toBe(false);
      expect(verifyStartReceipt(domain, receipt, signature, signer)).toBe(true);
    },
  );

  it("refuses a result of 6 and a signer that is not an address", () => {
    const { receipt, signature } = readReceipt(must(good[0], "positive"));
    expect(
      codeOf(() => hashStartReceipt({ ...receipt, result: 6 as never })),
    ).toBe("invalid-input");
    expect(
      codeOf(() => verifyStartReceipt(domain, receipt, signature, "0x12")),
    ).toBe("invalid-input");
  });
});
