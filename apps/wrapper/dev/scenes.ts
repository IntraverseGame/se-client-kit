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
};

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
};
