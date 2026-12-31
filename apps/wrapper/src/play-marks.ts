// Press-to-result timing for a scripted browser (specs/wrapper.md,
// "Observability"): `performance.mark` entries of the page, with a name and no
// detail. Nothing is sent or stored.

import type { WrapperState } from "./wrapper-state.ts";

// One entry per name is kept: the page's marks do not grow with its rounds.
const mark = (name: string): void => {
  performance.clearMarks(name);
  performance.mark(name);
};

// Once per round that shows a result, or a steps round's open board.
const handedAs = (
  name: string,
): ((shown: WrapperState["snapshot"]) => void) => {
  let marked: string | undefined;
  return shown => {
    if (
      shown?.roundId !== marked &&
      /^(?:active|won|lost)$/u.test(shown?.status ?? "")
    ) {
      marked = shown?.roundId;
      mark(name);
    }
  };
};

export const markPress = (): void => {
  mark("se.play.press");
};
export const markGame = handedAs("se.play.game");
export const markBar = handedAs("se.play.bar");
