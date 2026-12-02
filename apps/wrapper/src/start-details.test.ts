// T-60, the round's signed start in its details (W-77, W-78, W-80, W-81): its
// client seed whole with whose it is, its slot with its source and W-26a's
// indicator, and whether the engine's receipt was checked, only for a round
// with a signed start; every `startFailure` and every refusal has its line,
// the refusal's code and detail shown as data.

import type { SignedStartState } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { elementBuilder } from "./dom.ts";
import { chipContent, failureText } from "./fairness-view.ts";
import type { ChipPlan } from "./fairness.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;
const el = elementBuilder(globalThis.document);

const SEED = `0x${"ab".repeat(32)}` as const;
const BLOCKHASH = `0x${"11".repeat(32)}` as const;
const START_HASH = `0x${"22".repeat(32)}` as const;

const SIGNED: SignedStartState = {
  clientSeed: { seed: SEED, source: "player" },
  slot: {
    slot: "301234567",
    blockhash: BLOCKHASH,
    slotSource: 1,
    degraded: false,
  },
  startHash: START_HASH,
};

const shownOf = (plan: ChipPlan): HTMLElement =>
  el("div", {}, [
    ...chipContent(
      {
        el,
        doc: globalThis.document,
        m,
        options: { intents: {} },
        announce: () => {},
      },
      plan,
    ),
  ]);

const textOf = (plan: ChipPlan): string => shownOf(plan).textContent ?? "";

const recorded = (signedStart?: SignedStartState): string =>
  textOf({
    kind: "recorded",
    game: "book",
    ...(signedStart === undefined ? {} : { signedStart }),
  });

const startLabel = (
  startFailure: NonNullable<ChipPlan["startFailure"]>,
): readonly string[] =>
  failureText(m, {
    kind: "not-verified",
    game: "book",
    failure: "signed-start",
    startFailure,
  });

describe("the round's signed start in its details (T-60, W-77, W-78, W-80)", () => {
  it("adds nothing to a round with no signed start", () => {
    expect(recorded({})).toBe(recorded());
    expect(recorded()).not.toContain(m["start.title"]);
  });

  it("shows the seed whole, the player's, with the slot from the device", () => {
    const text = recorded(SIGNED);
    expect(text).toContain(m["start.title"]);
    expect(text).toContain(`${m["start.seed"]}: ${SEED} (${m["start.yours"]})`);
    expect(text).toContain(
      `${m["start.slot"]}: 301234567 (${m["start.device"]})`,
    );
    expect(text).not.toContain(m["notice.chainNotIndependent"]);
    expect(text).not.toContain(BLOCKHASH);
    expect(text).not.toContain(START_HASH);
    expect(text).toContain(`${m["start.receipt"]}: ${m["start.receiptNone"]}`);
  });

  it("names a generated seed, the engine's fallback, W-26a's indicator, and a checked receipt", () => {
    const text = recorded({
      ...SIGNED,
      clientSeed: { seed: SEED, source: "generated" },
      slot: { slot: "7", blockhash: BLOCKHASH, slotSource: 2, degraded: true },
      receipt: { startHash: START_HASH, signature: "0x00" },
    });
    expect(text).toContain(`(${m["start.generated"]})`);
    expect(text).toContain(
      `${m["start.slot"]}: 7 (${m["start.fallback"]}) · ${m["notice.chainNotIndependent"]}`,
    );
    expect(text).toContain(
      `${m["start.receipt"]}: ${m["start.receiptChecked"]}`,
    );
  });

  it("shows no receipt line before the start is signed", () => {
    const { startHash: _unsigned, ...seedOnly } = SIGNED;
    expect(recorded(seedOnly)).not.toContain(m["start.receipt"]);
  });

  it.each([
    [
      { code: "SIGNED_START_FAILED", detail: "SLOT_TOO_OLD" },
      "start.refused",
      "SIGNED_START_FAILED SLOT_TOO_OLD",
    ],
    [{ code: "SIGNED_START_FAILED" }, "start.refused", "SIGNED_START_FAILED"],
    [{ code: "SECOND_START" }, "start.second", "SECOND_START"],
    [
      { code: "PREPARATION_TIMEOUT", detail: "START_TIMEOUT" },
      "start.late",
      "PREPARATION_TIMEOUT START_TIMEOUT",
    ],
    [{ code: "START_TIMEOUT" }, "start.late", "START_TIMEOUT"],
    [{ code: "NOT_FOUND" }, "start.answered", "NOT_FOUND"],
  ] as const)(
    "words the refusal %o with its line and the code as data",
    (refusal, key, data) => {
      const text = recorded({ ...SIGNED, refusal });
      // The line's own words, then the code and the detail, nothing else.
      expect(text.endsWith(`${m[key]} ${data}`)).toBe(true);
    },
  );

  it("puts a refusal's detail in as text, never as markup", () => {
    const plan: ChipPlan = {
      kind: "recorded",
      game: "book",
      signedStart: SIGNED,
    };
    const shown = shownOf(plan);
    const refused = shownOf({
      ...plan,
      signedStart: {
        ...SIGNED,
        refusal: { code: "SIGNED_START_FAILED", detail: "<b>x</b>" },
      },
    });
    // The refusal adds its line and one code element; the detail is text.
    expect(refused.querySelectorAll("*").length).toBe(
      shown.querySelectorAll("*").length + 2,
    );
    expect(refused.querySelector("b")).toBeNull();
    expect(refused.textContent).toContain("SIGNED_START_FAILED <b>x</b>");
  });

  it("keeps the details on a round that failed verification", () => {
    const text = textOf({
      kind: "not-verified",
      game: "book",
      failure: "signed-start",
      startFailure: "deadline",
      signedStart: SIGNED,
    });
    expect(text).toContain(m["fail.deadline"]);
    expect(text).toContain(SEED);
  });
});

describe("the signed start's failure lines (T-60, W-79, RFC-008 question 3)", () => {
  it.each([
    "issuance",
    "round",
    "session",
    "currency",
    "stake",
    "no-draw-domain",
    "no-cluster",
  ] as const)("words %s as a check that could not be made", startFailure => {
    expect(startLabel(startFailure)).toEqual([m["fail.signed-start"]]);
  });

  it("words a missed deadline and a missing slot with their own lines", () => {
    expect(startLabel("deadline")).toEqual([m["fail.deadline"]]);
    expect(startLabel("no-slot")).toEqual([m["pop.failedChain"]]);
  });
});
