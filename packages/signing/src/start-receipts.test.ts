// The engine's signed-start receipts (RFC-008; W-76, W-80): `StartIssued` and
// `StartReceived` verify only under the draw registry's domain, over the exact
// message, by the trusted runtime signer; a value outside its field, or a
// signature `recoverAddress` refuses, throws instead of verifying.

import { describe, expect, it } from "vitest";

import { codeOf, withByte } from "./fixtures/helpers.ts";
import {
  START_ACTION_KEY,
  START_RUNTIME_KEY,
  scriptedRandom,
} from "./fixtures/keys.ts";
import {
  flipped,
  OTHER_DOMAINS,
  receiptVectors as receipts,
  start,
  startVector as vector,
} from "./fixtures/player-start-vectors.ts";
import type { Domain } from "./messages.ts";
import {
  playerStartHash,
  type StartIssued,
  startIssuedDigest,
  verifyStartIssued,
  verifyStartReceived,
} from "./signed-start.ts";
import { createSigner } from "./signer.ts";

const UINT64_MAX = (1n << 64n) - 1n;

const runtime = createSigner({ random: scriptedRandom(START_RUNTIME_KEY) });
const actionKey = createSigner({ random: scriptedRandom(START_ACTION_KEY) });

const issuedVerifies = (domain: Domain, issued: StartIssued): boolean =>
  verifyStartIssued(domain, issued, receipts.issued.signature, receipts.signer);

describe("StartIssued", () => {
  const { message } = receipts.issued;

  it.each(OTHER_DOMAINS)("does not verify under another %s", (_, domain) => {
    expect(issuedVerifies(domain, message)).toBe(false);
  });

  it("does not verify another round, secret hash, or expiresAt", () => {
    for (const changed of [
      { ...message, round: flipped(message.round) },
      { ...message, secretHash: flipped(message.secretHash) },
      { ...message, expiresAt: BigInt(message.expiresAt) + 1n },
      { ...message, expiresAt: BigInt(message.expiresAt) - 1n },
    ]) {
      expect(issuedVerifies(receipts.domain, changed)).toBe(false);
    }
  });

  it("does not verify a signature by another signer", () => {
    const signature = actionKey.sign(
      startIssuedDigest(receipts.domain, message),
    );
    expect(
      verifyStartIssued(receipts.domain, message, signature, receipts.signer),
    ).toBe(false);
    expect(
      verifyStartIssued(receipts.domain, message, signature, actionKey.address),
    ).toBe(true);
  });

  it("takes whole unix seconds up to the uint64 maximum", () => {
    for (const expiresAt of [
      0n,
      "1795773610",
      UINT64_MAX,
      UINT64_MAX.toString(),
    ]) {
      const issued = { ...message, expiresAt };
      const signature = runtime.sign(
        startIssuedDigest(receipts.domain, issued),
      );
      expect(
        verifyStartIssued(receipts.domain, issued, signature, receipts.signer),
      ).toBe(true);
    }
  });

  it.each([
    ["2^64", UINT64_MAX + 1n],
    ["a fraction of a second", "1795773610.5"],
    ["a number", 1_795_773_610],
    ["a negative time", -1n],
    ["a date-time", "2026-11-29T12:00:10Z"],
  ])("refuses an expiresAt of %s", (_, expiresAt) => {
    expect(
      codeOf(() =>
        issuedVerifies(receipts.domain, {
          ...message,
          expiresAt,
        } as StartIssued),
      ),
    ).toBe("invalid-input");
  });

  it("refuses a trusted signer that is not an address", () => {
    expect(
      codeOf(() =>
        verifyStartIssued(
          receipts.domain,
          message,
          receipts.issued.signature,
          `${receipts.signer}00`,
        ),
      ),
    ).toBe("invalid-input");
  });

  it("refuses, rather than rejects, a signature that is not canonical", () => {
    const { signature } = receipts.issued;
    expect(
      codeOf(() =>
        verifyStartIssued(
          receipts.domain,
          message,
          withByte(signature, 64, 1),
          receipts.signer,
        ),
      ),
    ).toBe("invalid-signature-v");
    expect(
      codeOf(() =>
        verifyStartIssued(
          receipts.domain,
          message,
          signature.slice(0, -2),
          receipts.signer,
        ),
      ),
    ).toBe("invalid-signature-length");
  });
});

describe("StartReceived", () => {
  const { message, signature } = receipts.received;

  it.each(OTHER_DOMAINS)("does not verify under another %s", (_, domain) => {
    expect(
      verifyStartReceived(domain, message, signature, receipts.signer),
    ).toBe(false);
  });

  it("does not verify a receipt over another round or another startHash", () => {
    for (const changed of [
      { ...message, round: flipped(message.round) },
      {
        ...message,
        startHash: playerStartHash(vector.domain, start({ slotSource: 1 })),
      },
    ]) {
      expect(
        verifyStartReceived(
          receipts.domain,
          changed,
          signature,
          receipts.signer,
        ),
      ).toBe(false);
    }
  });

  it("does not verify a signature by another signer", () => {
    expect(
      verifyStartReceived(receipts.domain, message, signature, vector.signer),
    ).toBe(false);
  });

  it("is not a StartIssued signature", () => {
    expect(
      verifyStartReceived(
        receipts.domain,
        {
          round: receipts.issued.message.round,
          startHash: receipts.issued.message.secretHash,
        },
        receipts.issued.signature,
        receipts.signer,
      ),
    ).toBe(false);
  });
});
