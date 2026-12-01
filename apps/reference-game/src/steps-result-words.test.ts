// The heading of a finished steps round in the Wrapper's words (W-31, issue
// #281): the multiplier it paid (`currentMultiplier`, which matches the payout
// on a finished round) against 1, as a drawn book's is (#279). The reason line
// stays beside it where it still says something true.

import { describe, expect, it } from "vitest";

import { CASH_OR_CRASH } from "./fixtures/cash-or-crash.ts";
import { detail, heading, mount } from "./fixtures/page.ts";
import { snapshotMessage } from "./fixtures/snapshots.ts";

describe("a finished steps round's result words", () => {
  it.each<[keyof typeof CASH_OR_CRASH, number, string, string]>([
    ["lost", 0, "You lost", "A tile ended the round."],
    [
      "wonByCashOut",
      2.182,
      "You won",
      "The round ended. The round paid ×2.18.",
    ],
    [
      "wonByCashOut",
      1,
      "Bet returned",
      "The round ended. The round paid ×1.00.",
    ],
    [
      "wonByCashOut",
      0.97,
      "Part of your bet returned",
      "The round ended. The round paid ×0.97.",
    ],
    [
      "wonExpired",
      1.455,
      "You won",
      "The time limit ended the round. The round paid ×1.46.",
    ],
    [
      "wonExpired",
      0.97,
      "Part of your bet returned",
      "The time limit ended the round. The round paid ×0.97.",
    ],
    ["wonExpired", 0, "You lost", "The time limit ended the round."],
  ])(
    "words %s at ×%s as %j, as the Wrapper's bar does",
    (name, currentMultiplier, title, text) => {
      const { parent, host } = mount();
      parent.send(
        snapshotMessage({ ...CASH_OR_CRASH[name], currentMultiplier }),
      );
      expect(heading(host)).toBe(title);
      expect(detail(host)).toBe(text);
    },
  );

  it("words an expiry on a lost status from the multiplier too", () => {
    const { parent, host } = mount();
    parent.send(
      snapshotMessage({
        ...CASH_OR_CRASH.wonExpired,
        status: "lost",
        currentMultiplier: 0.97,
      }),
    );
    expect(heading(host)).toBe("Part of your bet returned");
    expect(detail(host)).toBe(
      "The time limit ended the round. The round paid ×0.97.",
    );
  });
});
