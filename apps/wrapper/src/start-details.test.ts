// A player-seed round's details in the round receipt's popover (W-81, W-83):
// both seed parts once the round is over, the engine's last problem answering
// the start as data, and nothing for a round with neither. Backend values go in
// as text, never as markup.

import type { SeededState } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { elementBuilder } from "./dom.ts";
import { messagesFor } from "./messages.ts";
import { seedDetails } from "./start-details.ts";

const m = messagesFor("en").messages;
const el = elementBuilder(globalThis.document);

const FRESH = `0x${"ab".repeat(32)}` as const;

const seeded = (more: Partial<SeededState> = {}): SeededState => ({
  ruleSet: "player-seed",
  kind: "config",
  stage: "started",
  revealChecked: false,
  ...more,
});

const shown = (state?: SeededState): HTMLElement =>
  el("div", {}, [...seedDetails(el, m, state)]);

describe("a player-seed round's seed in its details (W-83)", () => {
  it("adds nothing to a round with no seed parts and no problem", () => {
    expect(shown().textContent).toBe("");
    expect(shown(seeded()).textContent).toBe("");
  });

  it("shows both parts once the round is over", () => {
    const text = shown(
      seeded({ seed: { typed: "my seed", fresh: FRESH } }),
    ).textContent;
    expect(text).toContain(m["pop.seedTitle"]);
    expect(text).toContain(`${m["seed.partYours"]}: my seed`);
    expect(text).toContain(`${m["seed.partGenerated"]}: ${FRESH}`);
  });

  it("names an empty typed part as none", () => {
    expect(
      shown(seeded({ seed: { typed: "", fresh: FRESH } })).textContent,
    ).toContain(`${m["seed.partYours"]}: ${m["seed.none"]}`);
  });

  it("puts the typed text in as text, never as markup", () => {
    const view = shown(seeded({ seed: { typed: "<b>x</b>", fresh: FRESH } }));
    expect(view.querySelector("b")).toBeNull();
    expect(view.textContent).toContain("<b>x</b>");
  });
});

describe("the engine's problem answering the start (W-81)", () => {
  it("shows its line, then its status and code as data in a code element", () => {
    const view = shown(seeded({ problem: { status: 409, code: "NOT_FOUND" } }));
    expect(view.textContent).toBe(`${m["seed.answered"]} 409 NOT_FOUND`);
    expect(view.querySelector("code")?.textContent).toBe("409 NOT_FOUND");
  });

  it("comes before the seed parts of a round that is over", () => {
    const text = shown(
      seeded({
        problem: { status: 503, code: "UNAVAILABLE" },
        seed: { typed: "", fresh: FRESH },
      }),
    ).textContent;
    expect(text).toMatch(
      new RegExp(`${m["seed.answered"]}.*${m["pop.seedTitle"]}`, "u"),
    );
  });

  it("puts a code in as text, never as markup", () => {
    const view = shown(seeded({ problem: { status: 409, code: "<b>x</b>" } }));
    expect(view.querySelector("b")).toBeNull();
  });
});
