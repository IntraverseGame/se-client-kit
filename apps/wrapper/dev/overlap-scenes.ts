// The design page's scenes of overlapping book rounds (W-100, RFC-011): an
// earlier round's released result, a round given up, a round ended at its
// receipt, every place taken, and the menu's recent rounds. Serve-only, never built (see scenes.ts).

import type { RoundCheck } from "../src/round-input.ts";
import type { Scene } from "./scenes.ts";

/** What the bar is told of the rounds in flight (W-100). */
export type OverlapScene = {
  /** Every place of the depth is taken: the bet waits. */
  readonly full?: boolean;
  /** A released result's vector, shown in the status slot for its time. */
  readonly result?: string;
  /** The released round was given up: canceled, with its note. */
  readonly givenUp?: boolean;
  /** The released round ended at its receipt: "Round over", no amount. */
  readonly endedAtReceipt?: boolean;
  /** The menu's list of recent rounds, newest first. */
  readonly recent?: readonly string[];
  /** A full engine's `ROUND_ACTIVE`, worded as the page's own earlier bets. */
  readonly roundsFull?: boolean;
};

/** Ended rounds for the menu's list: ids only, the vectors' shape. */
const RECENT = [
  "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b40",
  "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b41",
  "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b42",
] as const;

/** More ended rounds, so the open list has more than it shows. */
const MORE = [
  "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b43",
  "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b44",
  "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b45",
] as const;

/** The overlap scenes, each with the round's `check` while it plays. */
export const overlapScenes = (
  check: RoundCheck,
): Readonly<Record<string, Scene>> => ({
  // Overlapping book rounds (W-100): the newest round is being prepared while
  // an earlier one's result is shown, with its own id and verify link.
  "overlap-result": {
    title: "Overlap: an earlier round's result",
    vector: "book-lifecycle-starting-bound",
    check,
    turbo: "off",
    overlap: { result: "book-playback-won-rtp", recent: RECENT },
  },
  "overlap-given-up": {
    title: "Overlap: a round given up",
    vector: "book-lifecycle-starting-bound",
    check,
    turbo: "off",
    overlap: { result: "book-lifecycle-starting-bound", givenUp: true },
  },
  "overlap-ended-at-receipt": {
    title: "Overlap: a round ended at its receipt",
    vector: "book-lifecycle-starting-bound",
    check,
    turbo: "off",
    overlap: { result: "book-lifecycle-starting-bound", endedAtReceipt: true },
  },
  "overlap-full": {
    title: "Overlap: every place taken",
    vector: "book-lifecycle-starting-bound",
    check,
    turbo: "off",
    overlap: { full: true, roundsFull: true, recent: RECENT },
  },
  "overlap-menu": {
    title: "Overlap: recent rounds in the menu",
    vector: "book-lifecycle-starting-bound",
    check,
    turbo: "off",
    press: ".se-menu-button",
    overlap: { recent: RECENT },
  },
  // The menu's "Recent rounds" accordion, open: its list within a bounded
  // height, scrolling from four and a half rows.
  "overlap-menu-open": {
    title: "Overlap: recent rounds open in the menu",
    vector: "book-lifecycle-starting-bound",
    check,
    turbo: "off",
    press: [".se-menu-button", ".se-recent__summary"],
    overlap: { recent: [...RECENT, ...MORE] },
  },
});
