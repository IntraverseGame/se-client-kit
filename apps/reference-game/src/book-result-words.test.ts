// The heading of a drawn book round in the Wrapper's words (W-31, issue #279):
// the draw's display multiplier against 1, so the game and the Wrapper's bar
// say the same result beside each other. "You lost" at ×0 whatever the status,
// "You won" above ×1, "Bet returned" at ×1, and "Part of your bet returned"
// below ×1; the row keeps its multiplier and the page shows no amount.

import { describe, expect, it } from "vitest";

import { BOOK, WON_DRAW, withDraw } from "./fixtures/book-playback.ts";
import { detail, heading, mount } from "./fixtures/page.ts";
import { snapshotMessage } from "./fixtures/snapshots.ts";

describe("a drawn book round's result words", () => {
  it.each<["won" | "lost", number, string, string]>([
    ["won", 1.94, "You won", "Book 41 (×1.94)"],
    ["won", 1.01, "You won", "Book 41 (×1.01)"],
    ["won", 1, "Bet returned", "Book 41 (×1.00)"],
    ["won", 0.99, "Part of your bet returned", "Book 41 (×0.99)"],
    ["won", 0.5, "Part of your bet returned", "Book 41 (×0.50)"],
    ["won", 0, "You lost", "Book 41 (×0.00)"],
    ["lost", 0, "You lost", "Book 41 (×0.00)"],
    ["lost", 0.5, "Part of your bet returned", "Book 41 (×0.50)"],
  ])(
    "words a %s draw of ×%s as %j, as the Wrapper's bar does",
    (status, payoutMultiplier, title, row) => {
      const { parent, host } = mount();
      parent.send(
        snapshotMessage(
          withDraw(BOOK[status], { ...WON_DRAW, payoutMultiplier }),
        ),
      );
      expect(heading(host)).toBe(title);
      expect(detail(host)).toBe("Book 41 was drawn.");
      expect(host.querySelector(".rg-book-row")?.textContent).toBe(row);
      expect(
        host.querySelector<HTMLElement>(".rg-game")?.dataset["status"],
      ).toBe(status);
      expect(host.textContent).not.toMatch(/€|EUR|payout/u);
    },
  );
});
