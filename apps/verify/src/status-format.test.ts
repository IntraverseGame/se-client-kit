// VT-27: the status page's numbers, times, and durations (V-44).

import { describe, expect, it } from "vitest";

import { formatCount, formatDuration, formatTime } from "./status-format.ts";

describe("the status page's numbers, times, and durations (V-44)", () => {
  it.each([
    ["UTC", /^Jan 2, 2026, 3:04:05\sAM UTC$/u],
    ["Asia/Tokyo", /^Jan 2, 2026, 12:04:05\sPM GMT\+9$/u],
    ["America/New_York", /^Jan 1, 2026, 10:04:05\sPM EST$/u],
  ])("writes a time in English, in the zone %s", (timeZone, text) => {
    expect(formatTime(new Date("2026-01-02T03:04:05Z"), timeZone)).toMatch(
      text,
    );
  });

  it.each([
    [0, "0 seconds"],
    [0.9, "0 seconds"],
    [1, "1 second"],
    [61, "1 minute 1 second"],
    [3_600, "1 hour"],
    [5_400, "1 hour 30 minutes"],
    [90_061, "1 day 1 hour"],
  ])("writes %d seconds as %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });

  it("groups a count's digits", () => {
    expect(formatCount(1_234_567)).toBe("1,234,567");
  });
});
