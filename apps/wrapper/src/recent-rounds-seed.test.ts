// W-83 and W-100: a seed typed in the menu's "My seed" and not yet set, while a
// round ends and the menu, open, is built again.

import { describe, expect, it } from "vitest";

import { openMenu } from "./fixtures/delegation-ui.ts";
import {
  ROUND_A,
  ROUND_B,
  shown,
  starting,
  view,
} from "./fixtures/recent-rounds.ts";
import { messagesFor } from "./messages.ts";
import type { SeedView } from "./view-options.ts";

const m = messagesFor("en").messages;

const seedField = (host: HTMLElement): HTMLInputElement => {
  const input = host.querySelector<HTMLInputElement>("input#se-seed");
  if (input === null) throw new Error("no seed field");
  return input;
};

/** A seed view with none set: the field reads empty (W-83). */
const noSeed: SeedView = {
  pending: () => [].at(0),
  set: () => true,
};

describe("the seed typed while the menu is built again (W-83, W-100)", () => {
  it("is handed to the new field, which keeps the focus, and is still unsaved", async () => {
    const ui = shown(
      starting(ROUND_B),
      view({ recent: () => [ROUND_A] }),
      noSeed,
    );
    openMenu(ui.host);
    const field = seedField(ui.host);
    field.focus();
    field.value = "my-lu";
    field.dispatchEvent(new Event("input"));
    ui.app.overlap(view({ recent: () => [ROUND_B, ROUND_A] }));
    await ui.settle();
    const again = seedField(ui.host);
    expect(again).not.toBe(field);
    expect(again.value).toBe("my-lu");
    expect(document.activeElement).toBe(again);
    expect(ui.host.querySelector("#se-seed-note")?.textContent).toBe(
      m["seed.unsaved"],
    );
  });

  it("is forgotten when the menu is opened again", async () => {
    const ui = shown(
      starting(ROUND_B),
      view({ recent: () => [ROUND_A] }),
      noSeed,
    );
    openMenu(ui.host);
    const field = seedField(ui.host);
    field.value = "not set";
    field.dispatchEvent(new Event("input"));
    ui.host.querySelector<HTMLButtonElement>(".se-menu-button")?.click();
    await ui.settle();
    openMenu(ui.host);
    expect(seedField(ui.host).value).toBe("");
  });
});
