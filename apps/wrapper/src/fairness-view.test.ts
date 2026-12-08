// T-30, the fairness chip's view (W-59, RFC-005 section 3): its popover, with
// the seed checks; the round id and the verify link only once the round has
// ended (W-39); a player label for a failed round (W-48), with the check that
// refused it as data; no "Verified" anywhere; and the chip in the bar, with
// its popover opened and closed.

import { describe, expect, it } from "vitest";

import { elementBuilder } from "./dom.ts";
import { chipContent, failureText } from "./fairness-view.ts";
import { chipOf, type ChipPlan } from "./fairness.ts";
import { mount } from "./fixtures/app.ts";
import { CHECKED } from "./fixtures/screen.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import {
  acceptRead,
  initialState,
  type WrapperState,
} from "./wrapper-state.ts";

const m = messagesFor("en").messages;

/** The state after one read of the vector `name`, with `CHECKED`. */
const heldAfter = (name: string): WrapperState => {
  const { blocking: _loading, ...open } = initialState;
  return acceptRead(open, {
    kind: "snapshot",
    snapshot: snapshotVector(name),
    check: CHECKED,
  });
};

/** The chip's and its popover's texts, in English. */
const CHIP_TEXTS: readonly string[] = Object.entries(m)
  .filter(([key]) => key.startsWith("chip.") || key.startsWith("pop."))
  .map(([, text]) => text);

describe("the chip's popover (T-30)", () => {
  const el = elementBuilder(globalThis.document);
  const context = {
    el,
    doc: globalThis.document,
    m,
    options: { intents: {}, verifyBaseUrl: "https://se.example/verify" },
    announce: () => {},
  };
  const textOf = (plan: ChipPlan): string =>
    el("div", {}, [...chipContent(context, plan)]).textContent ?? "";

  it("shows the round id and the verify link only once the round has ended (W-39)", () => {
    const live = heldAfter("coinflip-active");
    const ended = heldAfter("coinflip-won");
    const id = String(snapshotVector("coinflip-won").roundId);
    expect(textOf(chipOf(live) as ChipPlan)).not.toContain(id.slice(-8));
    expect(textOf(chipOf(ended) as ChipPlan)).toContain(id.slice(-8));
  });

  it("lists the seed checks of a round, each with its outcome", () => {
    const text = textOf({
      kind: "checked",
      seeded: {
        ruleSet: "player-seed",
        kind: "config",
        stage: "started",
        revealChecked: false,
      },
    });
    for (const key of [
      "pop.seedCommitment",
      "pop.seedStart",
      "pop.seedSecret",
    ] as const) {
      expect(text).toContain(m[key]);
    }
  });

  it("labels a failed round, with the check that refused it as data", () => {
    const labels = failureText(m, {
      kind: "not-verified",
      seededFailure: { check: "reveal", reason: "secret" },
    });
    expect(labels).toEqual([m["fail.player-seed"], "reveal: secret"]);
    expect(failureText(m, { kind: "not-verified" })).toEqual([
      m["fail.unknown"],
    ]);
  });

  it("never says Verified or Provably fair", () => {
    expect(CHIP_TEXTS.length).toBeGreaterThan(0);
    expect(
      CHIP_TEXTS.filter(text => /\bVerified\b|Provably fair/u.test(text)),
    ).toEqual([]);
  });
});

describe("the chip in the bar (T-30)", () => {
  it("reads Checked in the bar, with a label naming its popover", () => {
    const ui = mount();
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: snapshotVector("coinflip-won"),
        check: CHECKED,
      },
      "poll",
    );
    const chip = ui.host.querySelector(".se-chip");
    const roundId = String(snapshotVector("coinflip-won").roundId);
    // Ended: the shortened round id shows; the name says it in full.
    expect(chip?.textContent).toBe(`\u2026${roundId.slice(-8)}`);
    // The visible label leads the name (WCAG 2.5.3).
    expect(chip?.getAttribute("aria-label")).toBe(
      `\u2026${roundId.slice(-8)}. ${m["chip.checked"]}, ${m["receipt.round"]} ${roundId}: ${m["receipt.openEnded"]}`,
    );
    expect(chip?.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens its popover on a click, and Escape closes it and returns the focus", () => {
    const ui = mount();
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: snapshotVector("coinflip-won"),
        check: CHECKED,
      },
      "poll",
    );
    const chip = ui.host.querySelector<HTMLButtonElement>(".se-chip");
    chip?.focus();
    chip?.click();
    expect(chip?.getAttribute("aria-expanded")).toBe("true");
    const panel = ui.host.querySelector<HTMLElement>(
      ".se-chip-anchor .se-popover",
    );
    expect(panel?.hidden).toBe(false);
    panel?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(panel?.hidden).toBe(true);
    expect(document.activeElement).toBe(chip);
  });
});
