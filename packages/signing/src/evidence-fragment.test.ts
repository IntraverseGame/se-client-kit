// The verify link's evidence fragment (V-36, W-98; VT-24 for the shared
// module): a round trip of vendored evidence, the size bound, field-by-field
// validation, and that nothing a hostile fragment holds throws.

import { describe, expect, it } from "vitest";

import {
  buildEvidenceFragment,
  type Evidence,
  MAX_FRAGMENT_LENGTH,
  parseEvidenceFragment,
} from "./evidence-fragment.ts";
import { codeOf } from "./fixtures/helpers.ts";
import {
  commitmentOf,
  list,
  messageOf,
  must,
  receiptFile,
  receiptOf,
  seedStartOf,
  startFile,
} from "./fixtures/seeded-vectors.ts";
import { at, hex, record } from "./fixtures/vectors.ts";

const where = "player-start/v2";
const first = must(list(startFile, "positive", where)[0], "start vector");
const accepted = must(
  list(receiptFile, "positive", where)[0],
  "receipt vector",
);
const named = record(at(first, "commitment", where), where);

const evidence: Evidence = {
  roundId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d",
  fresh: hex(messageOf(first, where), "fresh", where),
  typed: "",
  commitment: {
    message: commitmentOf(messageOf(named, where), where),
    signature: hex(named, "signature", where),
  },
  start: {
    message: seedStartOf(messageOf(first, where), where),
    signature: hex(first, "signature", where),
  },
  receipt: {
    message: receiptOf(messageOf(accepted, where), where),
    signature: hex(accepted, "signature", where),
  },
  secret: hex(first, "secret", where),
};

const link = buildEvidenceFragment(evidence);
const parse = (fragment: string) =>
  parseEvidenceFragment(fragment, evidence.roundId);
const unreadable = { kind: "unreadable" };

// The fragment of a hand-made object, bypassing `build`'s own checks.
const encode = (value: unknown): string =>
  `se.evidence.v1.${btoa(JSON.stringify(value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")}`;
const edited = (change: Record<string, unknown>): string =>
  encode({ ...JSON.parse(JSON.stringify(evidence)), ...change });

describe("the evidence fragment", () => {
  it("round-trips the closed list, and well inside the bound", () => {
    expect(link.length).toBeLessThan(MAX_FRAGMENT_LENGTH / 2);
    expect(parse(link)).toEqual({ kind: "evidence", evidence });
    expect(parse(`#${link}`)).toEqual({ kind: "evidence", evidence });
  });

  it("round-trips a round with only the seed, and a typed seed", () => {
    const early: Evidence = {
      roundId: evidence.roundId,
      fresh: evidence.fresh,
      typed: "café 🎲",
    };
    expect(parse(buildEvidenceFragment(early))).toEqual({
      kind: "evidence",
      evidence: early,
    });
  });

  it("writes a bigint as a decimal string", () => {
    const receipt = must(evidence.receipt, "receipt");
    const big = {
      ...evidence,
      receipt: {
        ...receipt,
        message: { ...receipt.message, receivedAt: 1795773600n },
      },
    };
    expect(parse(buildEvidenceFragment(big))).toEqual({
      kind: "evidence",
      evidence,
    });
  });

  it("is none for an empty fragment, with or without #", () => {
    expect(parse("")).toEqual({ kind: "none" });
    expect(parse("#")).toEqual({ kind: "none" });
  });

  it("holds only the closed list: no token, key, or launch code rides in", () => {
    for (const key of ["sessionToken", "actionKey", "launchCode", "token"]) {
      expect(parse(edited({ [key]: "x" }))).toEqual(unreadable);
    }
    expect(
      codeOf(() => buildEvidenceFragment({ ...evidence, token: "x" } as never)),
    ).toBe("invalid-input");
    expect(
      parse(
        edited({
          start: { ...evidence.start, extra: 1 },
        }),
      ),
    ).toEqual(unreadable);
  });

  it("refuses another round's evidence as a whole", () => {
    expect(parseEvidenceFragment(link, "another-round")).toEqual(unreadable);
  });

  it.each([
    ["a short fresh", { fresh: "0x59" }],
    ["a non-hex fresh", { fresh: `0x${"zz".repeat(32)}` }],
    ["a typed text over 64 bytes", { typed: "a".repeat(65) }],
    ["a typed text that is not a string", { typed: 7 }],
    ["a round id with a slash", { roundId: "a/b" }],
    ["a missing fresh", { fresh: undefined }],
    ["a secret of 31 bytes", { secret: `0x${"03".repeat(31)}` }],
    ["a typed that is not the start's", { typed: "a" }],
    ["a fresh that is not the start's", { fresh: `0x${"ab".repeat(32)}` }],
  ])("refuses %s", (_, change) => {
    expect(parse(edited(change))).toEqual(unreadable);
  });

  it("refuses a message field outside its type, and parts of two rounds", () => {
    const commitment = must(evidence.commitment, "commitment");
    const bad = (message: Record<string, unknown>) =>
      parse(edited({ commitment: { ...commitment, message } }));
    expect(bad({ ...commitment.message, stake: 25000000 })).toEqual(unreadable);
    expect(bad({ ...commitment.message, stake: "-1" })).toEqual(unreadable);
    expect(
      bad({ ...commitment.message, stake: (1n << 128n).toString() }),
    ).toEqual(unreadable);
    expect(bad({ ...commitment.message, gameId: 2 ** 32 })).toEqual(unreadable);
    expect(bad({ ...commitment.message, gameId: 1.5 })).toEqual(unreadable);
    expect(bad({ ...commitment.message, actionKey: "0x12" })).toEqual(
      unreadable,
    );
    expect(
      bad({ ...commitment.message, round: `0x${"ab".repeat(32)}` }),
    ).toEqual(unreadable);
    const receipt = must(evidence.receipt, "receipt");
    expect(
      parse(
        edited({
          receipt: { ...receipt, message: { ...receipt.message, result: 6 } },
        }),
      ),
    ).toEqual(unreadable);
    expect(
      parse(edited({ receipt: { ...receipt, signature: "0x00" } })),
    ).toEqual(unreadable);
  });

  it("refuses an oversize fragment before reading it", () => {
    expect(parse(`${link}${"A".repeat(MAX_FRAGMENT_LENGTH)}`)).toEqual(
      unreadable,
    );
    expect(
      codeOf(() =>
        buildEvidenceFragment({
          ...evidence,
          typed: "a".repeat(64),
          fresh: "0x",
        } as never),
      ),
    ).toBe("invalid-input");
  });

  it("refuses text that is not the encoding", () => {
    for (const text of [
      "x",
      "se.evidence.v1.",
      "se.evidence.v1.!!!!",
      "se.evidence.v1.A",
      `se.evidence.v1.${btoa("{")}`,
      `se.evidence.v1.${btoa("[]")}`,
      `se.evidence.v1.${btoa("null")}`,
      // Not ASCII.
      "se.evidence.v1.__8",
      `${link}=`,
    ]) {
      expect(parse(text)).toEqual(unreadable);
    }
  });

  it("never throws on a mutated or cut fragment", () => {
    let state = 12345;
    const next = (n: number): number => {
      state = (state * 1103515245 + 12345) % 2 ** 31;
      return state % n;
    };
    const alphabet = 'AZaz09-_=.!{}"';
    const kinds = Array.from({ length: 500 }, () => {
      const chars = [...link];
      chars[next(chars.length)] = alphabet.charAt(next(alphabet.length));
      chars[next(chars.length)] = alphabet.charAt(next(alphabet.length));
      return parse(chars.join("").slice(0, next(link.length))).kind;
    });
    expect(
      kinds.every(kind => ["none", "unreadable", "evidence"].includes(kind)),
    ).toBe(true);
  });
});
