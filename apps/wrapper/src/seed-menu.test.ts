// T-60, the menu's "My seed" (W-77): in a book game only, a labelled field
// with its hint and a status line, a submit and a clear control, not a dialog;
// a seed is set in the shell's lowercase form, a bad one is refused by the
// shell and logs nothing, and the field reads empty once a signed start
// consumed the seed.

import { afterEach, describe, expect, it, vi } from "vitest";

import { openMenu } from "./fixtures/delegation-ui.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { round, type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

const SEED = `0x${"ab".repeat(32)}`;
const OTHER = `0x${"0c".repeat(32)}`;
const BOOK = "book-signed-start-awaiting";
const START_HASH = `0x${"22".repeat(32)}` as const;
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

describe('the menu\'s "My seed" (T-60, W-77)', () => {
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
    // Native controls in the tab order; Enter in the field submits its form.
    expect(set.type).toBe("submit");
    expect(clear.type).toBe("button");
    for (const control of [input, set, clear]) {
      expect(control.tabIndex).toBe(0);
    }
    expect(panel.querySelector("dialog")).toBeNull();
  });

  it("is absent in a config game", async () => {
    const ui = await wired(fake => {
      fake.reads.push(snapshotRead("coinflip-idle"));
    });
    expect(openMenu(ui.host).querySelector("#se-seed")).toBeNull();
  });

  it.each([
    ["with 0x", SEED],
    ["without 0x", SEED.slice(2)],
    ["in upper case", `0X${SEED.slice(2).toUpperCase()}`],
    ["with spaces around", `  ${SEED}  `],
  ])("sets a seed %s, in the shell's lowercase form", async (_name, value) => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(value);
    expect(ui.fake.clientSeed()).toBe(SEED);
    expect(seed.input.value).toBe(SEED);
    expect(seed.input.hasAttribute("aria-invalid")).toBe(false);
    expect(seed.note()).toBe(m["seed.on"]);
  });

  it.each([
    ["empty", ""],
    ["63 digits", SEED.slice(0, -1)],
    ["65 digits", `${SEED}a`],
    ["not hex", `0x${"zz".repeat(32)}`],
    ["two prefixes", `0x${SEED}`],
  ])(
    "refuses %s, keeps the seed it had, and logs nothing",
    async (_name, value) => {
      const logs = (["log", "info", "warn", "error", "debug"] as const).map(
        level => vi.spyOn(console, level).mockImplementation(() => {}),
      );
      const ui = await bookUi();
      const seed = seedItem(openMenu(ui.host));
      seed.apply(OTHER);
      seed.apply(value);
      expect(ui.fake.clientSeed()).toBe(OTHER);
      expect(seed.input.getAttribute("aria-invalid")).toBe("true");
      expect(seed.note()).toBe(m["seed.invalid"]);
      expect(seed.input.value).toBe(value);
      for (const log of logs) expect(log).not.toHaveBeenCalled();
    },
  );

  it("clears the seed", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(SEED);
    seed.clear.click();
    expect(ui.fake.clientSeed()).toBeUndefined();
    expect(ui.fake.seedCalls.at(-1)).toBeUndefined();
    expect(seed.input.value).toBe("");
    expect(seed.note()).toBe(m["seed.off"]);
  });

  it("reads empty once a signed start consumed it, and keeps a seed set after that", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(SEED);
    // The shell signed the round's start with the player's seed.
    ui.fake.setRound(
      round({
        roundId: bookId,
        signedStart: {
          clientSeed: { seed: SEED as `0x${string}`, source: "player" },
          startHash: START_HASH,
        },
      }),
    );
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(seed.input.value).toBe("");
    expect(seed.note()).toBe(m["seed.off"]);
    // A new seed for the next round is not taken as consumed by this one.
    seed.apply(OTHER);
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(seed.input.value).toBe(OTHER);
    expect(seed.note()).toBe(m["seed.on"]);
    // The round's details show the consumed seed as the player's.
    ui.host.querySelector<HTMLButtonElement>(".se-chip")?.click();
    expect(
      ui.host.querySelector(".se-chip-anchor .se-popover")?.textContent,
    ).toContain(`${m["start.seed"]}: ${SEED} (${m["start.yours"]})`);
  });

  it("keeps the seed while the round's start is not signed, and after it is set again", async () => {
    const ui = await bookUi();
    const seed = seedItem(openMenu(ui.host));
    seed.apply(SEED);
    // The shell bound the player's seed, then signed nothing (no slot, say):
    // the seed stays held for the next start.
    const unsigned = round({
      roundId: bookId,
      signedStart: {
        clientSeed: { seed: SEED as `0x${string}`, source: "player" },
      },
    });
    ui.fake.setRound(unsigned);
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(seed.input.value).toBe(SEED);
    expect(seed.note()).toBe(m["seed.on"]);
    // The same value set again after the failed start stays shown.
    seed.apply(SEED);
    ui.fake.change(snapshotRead(BOOK), "autoplay");
    expect(ui.fake.clientSeed()).toBe(SEED);
    expect(seed.input.value).toBe(SEED);
    expect(seed.note()).toBe(m["seed.on"]);
  });
});
