import { describe, expect, it } from "vitest";

import { CASH_OR_CRASH } from "./fixtures/cash-or-crash.ts";
import { detail, heading, mount } from "./fixtures/page.ts";
import { snapshotMessage } from "./fixtures/snapshots.ts";
import { send } from "./fixtures/wrapper.ts";

describe("a finished steps round's result multiplier", () => {
  it.each<[keyof typeof CASH_OR_CRASH, number, string, string]>([
    ["lost", 0, "×0.00", "A tile ended the round."],
    ["wonByCashOut", 2.182, "×2.18", "The round ended."],
    ["wonByCashOut", 1, "×1.00", "The round ended."],
    ["wonByCashOut", 0.97, "×0.97", "The round ended."],
    ["wonExpired", 1.455, "×1.46", "The time limit ended the round."],
    ["wonExpired", 0.97, "×0.97", "The time limit ended the round."],
    ["wonExpired", 0, "×0.00", "The time limit ended the round."],
  ])("shows %s at ×%s as %j", async (name, currentMultiplier, title, text) => {
    const { wrapper, host } = await mount();
    send(
      wrapper,
      snapshotMessage({ ...CASH_OR_CRASH[name], currentMultiplier }),
    );
    expect(heading(host)).toBe(title);
    expect(detail(host)).toBe(text);
  });

  it("shows the multiplier even for an expiry with lost status", async () => {
    const { wrapper, host } = await mount();
    send(
      wrapper,
      snapshotMessage({
        ...CASH_OR_CRASH.wonExpired,
        status: "lost",
        currentMultiplier: 0.97,
      }),
    );
    expect(heading(host)).toBe("×0.97");
    expect(detail(host)).toBe("The time limit ended the round.");
  });
});
