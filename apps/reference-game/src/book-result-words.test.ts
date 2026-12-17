import { describe, expect, it } from "vitest";

import { BOOK, WON_DRAW, withDraw } from "./fixtures/book-playback.ts";
import { detail, heading, mount } from "./fixtures/page.ts";
import { snapshotMessage } from "./fixtures/snapshots.ts";
import { send } from "./fixtures/wrapper.ts";

describe("a drawn book round's result multiplier", () => {
  it.each<["won" | "lost", number, string, string]>([
    ["won", 1.94, "×1.94", "gain"],
    ["won", 1.01, "×1.01", "gain"],
    ["won", 1, "×1.00", "even"],
    ["won", 0.99, "×0.99", "loss"],
    ["won", 0.5, "×0.50", "loss"],
    ["won", 0, "×0.00", "loss"],
    ["lost", 0, "×0.00", "loss"],
    ["lost", 0.5, "×0.50", "loss"],
  ])(
    "shows a %s draw of ×%s as %j",
    async (status, payoutMultiplier, title, tone) => {
      const { wrapper, host } = await mount();
      send(
        wrapper,
        snapshotMessage(
          withDraw(BOOK[status], { ...WON_DRAW, payoutMultiplier }),
        ),
      );
      expect(heading(host)).toBe(title);
      expect(
        host.querySelector<HTMLElement>("#rg-heading")?.dataset["result"],
      ).toBe(tone);
      expect(detail(host)).toBe("Book 41 was drawn.");
      expect(host.querySelector(".rg-book-row")?.textContent).toBe(
        `Book 41 (${title})`,
      );
      expect(
        host.querySelector<HTMLElement>(".rg-game")?.dataset["status"],
      ).toBe(status);
      expect(host.textContent).not.toMatch(/€|EUR|payout/u);
    },
  );
});
