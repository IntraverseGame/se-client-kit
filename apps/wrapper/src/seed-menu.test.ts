// T-60, the menu's "My seed" (W-83, OQ-22): in every game, a labelled field
// with its hint and a status line, a submit and a clear control, not a dialog;
// the typed text is set as typed, a bad one is refused by the shell and logs
// nothing, and the field reads empty once a player-seed round consumed it.

import { afterEach, describe, expect, it, vi } from "vitest";

import { openMenu } from "./fixtures/delegation-ui.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { round, type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

const SEED = "my lucky seed";
const OTHER = "another seed";
const BOOK = "book-signed-start-awaiting";
const bookId = String(snapshotVector(BOOK).roundId);

const bookUi = (): Promise<Wired> =>
  wired(fake => {
    fake.reads.push(snapshotRead(BOOK));
  });

const named = (root: ParentNode, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll("button")].find(
    button => button.textContent === name,
  );
  if (found === undefined) throw new Error(`no ${name}`);
  return found;
};

/** The seed item of an open menu panel. */
const seedItem = (panel: HTMLElement) => {
  const input = panel.querySelector<HTMLInputElement>("input#se-seed");
  if (input === null || input.form === null) throw new Error("no seed field");
  return {
    input,
    note: () => panel.querySelector("#se-seed-note")?.textContent,
    set: named(input.form, m["seed.set"]),
    clear: named(input.form, m["seed.clear"]),
    apply: (value: string): void => {
      input.value = value;
      named(panel, m["seed.set"]).click();
    },
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the menu\'s "My seed" (T-60, W-83)', () => {
  it("is a labelled field with its hint and state, and two named controls", async () => {
    const ui = await bookUi();
    const panel = openMenu(ui.host);
    const { input, set, clear, note } = seedItem(panel);
    expect(panel.querySelector(`label[for="${input.id}"]`)?.textContent).toBe(
      m["seed.label"],
    );
    const described = String(input.getAttribute("aria-describedby"));
    expect(
      described
        .split(" ")
        .map(id => panel.querySelector(`#${id}`)?.textContent),
    ).toEqual([m["seed.hint"], m["seed.off"]]);
    expect(panel.querySelector("#se-seed-note")?.getAttribute("role")).toBe(
      "status",
    );
    expect(note()).toBe(m["seed.off"]);
    expect(input.value).toBe("");
    expect(set.type).toBe("submit");
    expect(clear.type).toBe("button");
    for (const control of [input, set, clear]) {
      expect(control.tabIndex).toBe(0);
    }
    expect(panel.querySelector("dialog")).toBeNull();
  });

  it("is offered in a config game too", async () => {
    const ui = await wired(fake => {
      fake.reads.push(snapshotRead("coinflip-idle"));
    });
    expect(openMenu(ui.host).querySelector("#se-seed")).not.toBeNull();
  });

  it("sets the text as typed, spaces and all", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(`  ${SEED}  `);
    expect(ui.fake.playerSeed()).toBe(`  ${SEED}  `);
    expect(seed.input.hasAttribute("aria-invalid")).toBe(false);
    expect(seed.note()).toBe(m["seed.on"]);
  });

  it("keeps edits separate from the seed set for the bet", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(SEED);
    seed.apply("");
    seed.input.value = OTHER;
    seed.input.dispatchEvent(new Event("input"));
    expect(seed.input.hasAttribute("aria-invalid")).toBe(false);
    expect(seed.note()).toBe(m["seed.unsaved"]);
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(seed.input.value).toBe(OTHER);
    expect(ui.fake.playerSeed()).toBe(SEED);
    seed.input.value = SEED;
    seed.input.dispatchEvent(new Event("input"));
    expect(seed.note()).toBe(m["seed.on"]);
  });

  it.each([
    ["empty", ""],
    ["65 bytes", "a".repeat(65)],
    ["33 two-byte characters", "é".repeat(33)],
  ])(
    "refuses %s, keeps the seed it had, and logs nothing",
    async (_n, value) => {
      const log = vi.spyOn(console, "warn").mockImplementation(() => {});
      const ui = await bookUi();
      const seed = seedItem(openMenu(ui.host));
      seed.apply(OTHER);
      seed.apply(value);
      expect(ui.fake.playerSeed()).toBe(OTHER);
      expect(seed.input.getAttribute("aria-invalid")).toBe("true");
      expect(seed.note()).toBe(m["seed.invalid"]);
      expect(log).not.toHaveBeenCalled();
    },
  );

  it("clears the seed", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(SEED);
    seed.clear.click();
    expect(ui.fake.playerSeed()).toBeUndefined();
    expect(seed.input.value).toBe("");
    expect(seed.note()).toBe(m["seed.off"]);
  });

  it("reads empty once a player-seed round consumed it, and keeps a seed set after that", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(SEED);
    // A round of this page that ran under player-seed: the bet took the seed.
    ui.fake.setRound(
      round({
        roundId: bookId,
        seeded: {
          ruleSet: "player-seed",
          kind: "book",
          stage: "started",
          revealChecked: false,
        },
      }),
    );
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(seed.input.value).toBe("");
    seed.apply(OTHER);
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(seed.input.value).toBe(OTHER);
  });

  it("shows both parts of the seed after the round, in its receipt", async () => {
    const ui = await bookUi();
    const fresh = `0x${"cd".repeat(32)}` as const;
    ui.fake.setRound(
      round({
        roundId: bookId,
        verdict: "ready",
        seeded: {
          ruleSet: "player-seed",
          kind: "book",
          stage: "started",
          revealChecked: true,
          seed: { typed: SEED, fresh },
        },
      }),
    );
    ui.fake.change(snapshotRead("book-lifecycle-won"), "autoplay");
    ui.host.querySelector<HTMLButtonElement>(".se-chip")?.click();
    const popover = ui.host.querySelector(".se-chip-anchor .se-popover");
    expect(popover?.textContent).toContain(`${m["seed.partYours"]}: ${SEED}`);
    expect(popover?.textContent).toContain(
      `${m["seed.partGenerated"]}: ${fresh}`,
    );
  });
});
