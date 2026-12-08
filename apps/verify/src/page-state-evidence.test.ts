// VT-24: the link's evidence fragment (V-36) at the page: read once through
// `PageLocation.hash()`, bounded before any decoding, validated by `signing`'s
// reader, removed from the address bar after it is read, kept in memory only,
// fuzzed with malformed and oversized input, and never sent anywhere.

import {
  buildEvidenceFragment,
  MAX_FRAGMENT_LENGTH,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { ROUND_PATH, setup } from "./fixtures/page-controller.ts";
import { evidence, ROUND_ID } from "./fixtures/page.ts";
import { linkedEvidence } from "./fixtures/player-seed-case.ts";
import type { VerifyApiResult } from "./verify-api.ts";

const found: VerifyApiResult = { kind: "found", evidence: evidence() };
const OK = { roundId: ROUND_ID, fresh: `0x${"59".repeat(32)}`, typed: "" };
const FRAGMENT = buildEvidenceFragment(linkedEvidence({}, ROUND_ID));

/** The `link` argument of each verify call. */
const links = (s: ReturnType<typeof setup>): unknown[] =>
  s.verify.mock.calls.map(call => call[4]);

describe("the fragment at load (V-36)", () => {
  it("reads it once, hands the checks the evidence, and removes it from the address bar", async () => {
    const s = setup({
      path: ROUND_PATH,
      answers: [found],
      hash: `#${FRAGMENT}`,
    });
    await s.page.start();
    expect(s.cleared()).toBe(1);
    const [link] = links(s) as [
      { kind: string; evidence: { roundId: string; secret: string } },
    ];
    expect(link.kind).toBe("evidence");
    expect(link.evidence.roundId).toBe(ROUND_ID);
  });

  it("keeps the evidence in memory for 'check again' after the address bar lost it", async () => {
    const s = setup({
      path: ROUND_PATH,
      answers: [found, found],
      hash: `#${FRAGMENT}`,
    });
    await s.page.start();
    await s.page.retry();
    const [first, second] = links(s) as { kind: string }[];
    expect(first?.kind).toBe("evidence");
    expect(second).toBe(first);
    expect(s.cleared()).toBe(1);
  });

  it("treats a link with no fragment as none, and removes nothing", async () => {
    const s = setup({ path: ROUND_PATH, answers: [found] });
    await s.page.start();
    expect(links(s)).toEqual([{ kind: "none" }]);
    expect(s.cleared()).toBe(0);
  });

  it("runs as if the link had none when the fragment is unreadable, and still removes it", async () => {
    const s = setup({
      path: ROUND_PATH,
      answers: [found],
      hash: "#se.evidence.v1.not-base64!",
    });
    await s.page.start();
    expect(links(s)).toEqual([{ kind: "unreadable" }]);
    expect(s.cleared()).toBe(1);
  });

  it("refuses the evidence of another round as a whole", async () => {
    const other = buildEvidenceFragment(
      linkedEvidence({}, "01927c5e-8b3a-7f21-9c4d-000000000000"),
    );
    const s = setup({ path: ROUND_PATH, answers: [found], hash: `#${other}` });
    await s.page.start();
    expect(links(s)).toEqual([{ kind: "unreadable" }]);
  });

  it("does not hand one round's evidence to another round the player then asks for", async () => {
    const s = setup({
      path: ROUND_PATH,
      answers: [found, found],
      hash: `#${FRAGMENT}`,
    });
    await s.page.start();
    await s.page.submit("01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0e");
    expect(links(s)).toEqual([
      expect.objectContaining({ kind: "evidence" }),
      { kind: "none" },
    ]);
  });

  it("leaves a fragment alone on the form, where there is no round to read it for", async () => {
    const s = setup({ path: "/verify/", hash: `#${FRAGMENT}` });
    await s.page.start();
    expect(s.cleared()).toBe(0);
  });

  it("sends the fragment nowhere: no request the page makes carries any part of it", async () => {
    const s = setup({
      path: ROUND_PATH,
      answers: [found],
      hash: `#${FRAGMENT}`,
    });
    await s.page.start();
    const sent = JSON.stringify([
      s.urls,
      s.readRound.mock.calls.map(c => c[0]),
    ]);
    for (const part of [
      FRAGMENT.slice(0, 24),
      FRAGMENT.slice(40, 64),
      FRAGMENT.slice(-24),
    ]) {
      expect(sent).not.toContain(part);
    }
  });
});

type Link = { kind: string; evidence: { roundId: string } };

/** The link the page hands the checks for a fragment in the address bar. */
const linkOf = async (hash: string): Promise<Link> => {
  const s = setup({ path: ROUND_PATH, answers: [found], hash: `#${hash}` });
  await s.page.start();
  return links(s)[0] as Link;
};

/** A deterministic generator: the same inputs on every run. */
const prng = (start: number) => {
  let seed = start;
  return () => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return seed / 2 ** 32;
  };
};

const encode = (value: unknown): string =>
  `se.evidence.v1.${btoa(JSON.stringify(value)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")}`;

const ALPHABET =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.=%#{}[]":,\\ \u0000\u00E9\uD800';

describe("the bound and fuzzing (V-36)", () => {
  it("refuses a fragment past the bound without decoding it", async () => {
    const s = setup({
      path: ROUND_PATH,
      answers: [found],
      hash: `#se.evidence.v1.${"A".repeat(MAX_FRAGMENT_LENGTH)}`,
    });
    await s.page.start();
    expect(links(s)).toEqual([{ kind: "unreadable" }]);
    expect(MAX_FRAGMENT_LENGTH).toBe(16 * 1024);
  });

  it("never throws, and reads only evidence for the page's round, whatever the fragment", async () => {
    const random = prng(7);
    const pick = () => ALPHABET.charAt(Math.floor(random() * ALPHABET.length));
    const inputs = Array.from({ length: 200 }, () => {
      // Random text, the prefix with random text, and a valid fragment with a
      // character replaced, cut, or doubled.
      const text = Array.from(
        { length: Math.floor(random() * 300) },
        pick,
      ).join("");
      const at = Math.floor(random() * FRAGMENT.length);
      return [
        text,
        `se.evidence.v1.${text}`,
        FRAGMENT.slice(0, at) + pick() + FRAGMENT.slice(at + 1),
        FRAGMENT.slice(0, at),
        FRAGMENT.slice(0, at) + FRAGMENT.slice(at - 3),
      ];
    }).flat();
    const results = await Promise.all(inputs.map(input => linkOf(input)));
    expect(
      results.every(r => ["none", "unreadable", "evidence"].includes(r.kind)),
    ).toBe(true);
    expect(
      results
        .filter(r => r.kind === "evidence")
        .every(r => r.evidence.roundId === ROUND_ID),
    ).toBe(true);
  });

  it.each([
    ["an unknown field", { ...OK, session: "x" }],
    ["a missing field", { roundId: ROUND_ID, fresh: OK.fresh }],
    ["a fresh of the wrong length", { ...OK, fresh: "0x59" }],
    ["a typed text past 64 bytes", { ...OK, typed: "x".repeat(65) }],
    ["a typed that is not text", { ...OK, typed: 1 }],
    ["a secret that is not 32 bytes", { ...OK, secret: "0x03" }],
    ["a list", [OK]],
  ])("refuses an object with %s", async (_, value) => {
    expect(await linkOf(encode(value))).toEqual({ kind: "unreadable" });
  });

  it("reads an object with exactly the evidence's fields", async () => {
    expect(await linkOf(encode(OK))).toEqual({
      kind: "evidence",
      evidence: OK,
    });
  });
});
