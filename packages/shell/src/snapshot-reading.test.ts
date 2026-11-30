// The one round-over check (W-35, W-39): a round is over at `won`, `lost`, and
// `canceled`, and at no other status.

import { describe, expect, it } from "vitest";

import { isRoundOver } from "./snapshot-reading.ts";

describe("whether a round is over (W-35, W-39)", () => {
  it.each([
    ["won", true],
    ["lost", true],
    ["canceled", true],
    ["idle", false],
    ["starting", false],
    ["active", false],
    ["resolving", false],
  ])("%s: %s", (status, over) => {
    expect(isRoundOver({ status })).toBe(over);
  });
});
