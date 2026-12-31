import { afterEach, describe, expect, it } from "vitest";

import { markBar, markPress } from "./play-marks.ts";
import type { WrapperState } from "./wrapper-state.ts";

const shown = (roundId: string): WrapperState["snapshot"] =>
  ({ roundId, status: "won" }) as unknown as WrapperState["snapshot"];

describe("the press-to-result marks", () => {
  afterEach(() => {
    performance.clearMarks();
  });

  it("keeps one entry per name, however many rounds are played", () => {
    for (const roundId of ["a", "b", "c"]) {
      markPress();
      markBar(shown(roundId));
    }
    expect(performance.getEntriesByName("se.play.press")).toHaveLength(1);
    expect(performance.getEntriesByName("se.play.bar")).toHaveLength(1);
  });
});
