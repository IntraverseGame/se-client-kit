// The signed start's refusals (RFC-008, W-79): a `PlayerStart` with a changed
// domain or message recovers to another signer, and a value outside its field
// is refused with `invalid-input`, never truncated.

import { describe, expect, it } from "vitest";

import { codeOf } from "./fixtures/helpers.ts";
import {
  flipped,
  OTHER_DOMAINS,
  start,
  startVector as vector,
} from "./fixtures/player-start-vectors.ts";
import {
  type PlayerStart,
  playerStartHash,
  recoverPlayerStart,
  signPlayerStart,
} from "./signed-start.ts";

const UINT64_MAX = (1n << 64n) - 1n;
const UINT128_MAX = (1n << 128n) - 1n;

describe("a PlayerStart that differs from the signed one", () => {
  it.each(OTHER_DOMAINS)(
    "under another %s recovers to another signer",
    (_, domain) => {
      expect(playerStartHash(domain, vector.message)).not.toBe(
        vector.startHash,
      );
      expect(
        recoverPlayerStart(domain, vector.message, vector.signature),
      ).not.toBe(vector.signer);
    },
  );

  it.each([
    "round",
    "session",
    "currency",
    "secretHash",
    "clientSeed",
    "cluster",
    "blockhash",
  ] as const)("with a bit of %s flipped recovers to another signer", key => {
    const changed = start({ [key]: flipped(vector.message[key]) });
    expect(
      recoverPlayerStart(vector.domain, changed, vector.signature),
    ).not.toBe(vector.signer);
  });

  it("with another stake, slot, or slot source recovers to another signer", () => {
    for (const changed of [
      start({ stake: BigInt(vector.message.stake) + 1n }),
      start({ slot: BigInt(vector.message.slot) - 1n }),
      start({ slotSource: 1 }),
    ]) {
      expect(
        recoverPlayerStart(vector.domain, changed, vector.signature),
      ).not.toBe(vector.signer);
    }
  });
});

describe("the PlayerStart fields", () => {
  it.each([
    ["slotSource 0", { slotSource: 0 }],
    ["slotSource 3", { slotSource: 3 }],
    ["slotSource as text", { slotSource: "1" }],
    ["slotSource not an integer", { slotSource: 1.5 }],
    ["a stake of 2^128", { stake: UINT128_MAX + 1n }],
    ["a negative stake", { stake: -1n }],
    ["a stake as a number", { stake: 1 }],
    ["a stake with a leading zero", { stake: "01" }],
    ["a stake with a fraction", { stake: "1.5" }],
    ["a slot of 2^64", { slot: UINT64_MAX + 1n }],
    ["a slot as a number", { slot: 1 }],
    ["a slot with a sign", { slot: "+1" }],
    ["a round of 31 bytes", { round: vector.message.round.slice(0, -2) }],
    ["a cluster of 33 bytes", { cluster: `${vector.message.cluster}00` }],
    [
      "a blockhash without 0x",
      { blockhash: vector.message.blockhash.slice(2) },
    ],
    ["a client seed that is not hex", { clientSeed: `0x${"zz".repeat(32)}` }],
    ["a field not of the type", { extra: vector.message.round }],
  ])("refuses %s", (_, fields) => {
    expect(codeOf(() => playerStartHash(vector.domain, start(fields)))).toBe(
      "invalid-input",
    );
  });

  it("refuses a missing field", () => {
    const { session: _, ...rest } = vector.message;
    expect(
      codeOf(() => playerStartHash(vector.domain, rest as PlayerStart)),
    ).toBe("invalid-input");
  });

  it.each([null, undefined, "a string", 7])(
    "refuses a message that is %s, in each of the three functions",
    message => {
      const bad = message as unknown as PlayerStart;
      expect(codeOf(() => playerStartHash(vector.domain, bad))).toBe(
        "invalid-input",
      );
      expect(
        codeOf(() => signPlayerStart(vector.domain, bad, () => "0x")),
      ).toBe("invalid-input");
      expect(codeOf(() => recoverPlayerStart(vector.domain, bad, "0x"))).toBe(
        "invalid-input",
      );
    },
  );

  it("takes the largest stake and slot", () => {
    expect(
      codeOf(() =>
        playerStartHash(
          vector.domain,
          start({ stake: UINT128_MAX, slot: UINT64_MAX.toString() }),
        ),
      ),
    ).toBeUndefined();
  });

  it("refuses a signature of the wrong length", () => {
    for (const signature of [
      vector.signature.slice(0, -2),
      `${vector.signature}00`,
    ]) {
      expect(
        codeOf(() =>
          recoverPlayerStart(vector.domain, vector.message, signature),
        ),
      ).toBe("invalid-signature-length");
    }
  });
});
