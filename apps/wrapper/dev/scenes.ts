// The HUD states the design system page shows (dev/hud.ts mounts one).

import type { RoundCheck, SeededState } from "../src/round-input.ts";
import type { BlockingState } from "../src/wrapper-state.ts";

export type Scene = {
  /** What the state is, for the page's heading. */
  readonly title: string;
  /** The vector the bar shows. */
  readonly vector: string;
  /** The shell's checks of a round this page started (W-84). */
  readonly check?: RoundCheck;
  /** The game declared `turbo` (and `inset`), so the bar shows the switch. */
  readonly turbo?: "off" | "on";
  /** A control to press once it renders, to open what it opens. */
  readonly press?: string;
  readonly problem?: string;
  readonly offline?: boolean;
  readonly blocking?: BlockingState;
  /** Overlapping book rounds (W-100): the game declared `overlap`. */
  readonly overlap?: OverlapScene;
};

/** What the bar is told of the rounds in flight (W-100). */
export type OverlapScene = {
  /** Every place of the depth is taken: the bet waits. */
  readonly full?: boolean;
  /** A released result's vector, shown in the status slot for its time. */
  readonly result?: string;
  /** The released round was given up: canceled, with its note. */
  readonly givenUp?: boolean;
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

const seeded = (revealChecked: boolean): SeededState => ({
  ruleSet: "player-seed",
  kind: "config",
  stage: "started",
  revealChecked,
});

/** A round this page started with a €1.00 bet, the vectors' stake. */
const PLAYING: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  bet: { value: "100", unit: "EUR" },
  seeded: seeded(false),
};

const ENDED: RoundCheck = { ...PLAYING, seeded: seeded(true) };

/** A released result's check (W-100): an ended round of a €1.00 bet. */
export const RELEASED: RoundCheck = ENDED;

/** Every state the page shows, by its `?state=` name. */
export const SCENES: Readonly<Record<string, Scene>> = {
  idle: { title: "Idle", vector: "coinflip-idle", turbo: "off" },
  "turbo-on": { title: "Turbo on", vector: "coinflip-idle", turbo: "on" },
  menu: {
    title: "Menu open",
    vector: "coinflip-idle",
    turbo: "off",
    press: ".se-menu-button",
  },
  fairness: {
    title: "Fairness popover",
    vector: "coinflip-idle",
    turbo: "off",
    press: ".se-receipt",
  },
  starting: {
    title: "Starting",
    vector: "coinflip-starting",
    check: PLAYING,
    turbo: "off",
  },
  active: {
    title: "In play",
    vector: "coinflip-active",
    check: PLAYING,
    turbo: "off",
  },
  "cash-out": {
    title: "Cash-out offered",
    vector: "cashorcrash-active-row2",
    check: { ...PLAYING, cashOutOffered: true },
    turbo: "off",
  },
  // A result is worded from its payout against the bet (W-31): the vectors
  // with a payout.
  won: {
    title: "Won",
    vector: "book-playback-won-rtp",
    check: ENDED,
    turbo: "off",
  },
  "book-idle": {
    title: "Book round, idle",
    vector: "book-lifecycle-idle",
    turbo: "off",
  },
  "book-lost": {
    title: "Book round, lost",
    vector: "book-lifecycle-lost",
    check: ENDED,
    turbo: "off",
  },
  receipt: {
    title: "Receipt open",
    vector: "book-playback-won-rtp",
    check: ENDED,
    turbo: "off",
    press: ".se-receipt",
  },
  lost: {
    title: "Lost",
    vector: "coinflip-lost-payout-zero",
    check: ENDED,
    turbo: "off",
  },
  canceled: {
    title: "Canceled",
    vector: "coinflip-canceled",
    check: ENDED,
    turbo: "off",
  },
  // The note line above the bar (W-57): a result the time limit ended, and the
  // longest note, a late start's refusal.
  expired: {
    title: "Time limit ended",
    vector: "cashorcrash-won-expired-payout",
    check: ENDED,
    turbo: "off",
  },
  "refused-late": {
    title: "Late start refused",
    vector: "coinflip-canceled",
    check: {
      ...ENDED,
      seeded: { ...seeded(false), stage: "refused", refusal: "late" },
    },
    turbo: "off",
  },
  alert: {
    title: "Alert: service unavailable",
    vector: "coinflip-idle",
    turbo: "off",
    problem: "problem-default-code-unavailable",
  },
  // Both lines above the bar: the alert, and the note of a move still waiting.
  waiting: {
    title: "Alert while a move waits",
    vector: "coinflip-active",
    check: { ...PLAYING, pending: "move" },
    turbo: "off",
    problem: "problem-default-code-unavailable",
  },
  "insufficient-funds": {
    title: "Alert: insufficient funds",
    vector: "coinflip-idle",
    turbo: "off",
    problem: "problem-insufficient-funds",
  },
  offline: {
    title: "Offline",
    vector: "coinflip-active",
    check: PLAYING,
    offline: true,
  },
  "session-ended": {
    title: "Session ended",
    vector: "coinflip-idle",
    blocking: "session-ended",
  },
  // Overlapping book rounds (W-100): the newest round is being prepared while
  // an earlier one's result is shown, with its own id and verify link.
  "overlap-result": {
    title: "Overlap: an earlier round's result",
    vector: "book-lifecycle-starting-bound",
    check: PLAYING,
    turbo: "off",
    overlap: { result: "book-playback-won-rtp", recent: RECENT },
  },
  "overlap-given-up": {
    title: "Overlap: a round given up",
    vector: "book-lifecycle-starting-bound",
    check: PLAYING,
    turbo: "off",
    overlap: { result: "book-lifecycle-starting-bound", givenUp: true },
  },
  "overlap-full": {
    title: "Overlap: every place taken",
    vector: "book-lifecycle-starting-bound",
    check: PLAYING,
    turbo: "off",
    overlap: { full: true, roundsFull: true, recent: RECENT },
  },
  "overlap-menu": {
    title: "Overlap: recent rounds in the menu",
    vector: "book-lifecycle-starting-bound",
    check: PLAYING,
    turbo: "off",
    press: ".se-menu-button",
    overlap: { recent: RECENT },
  },
};
