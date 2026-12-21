// The HUD states the design system page shows (dev/hud.ts mounts one).

import type { EarlierRound } from "../src/earlier-round-input.ts";
import type {
  RoundCheck,
  SeededState,
  SnapshotInput,
} from "../src/round-input.ts";
import type { BlockingState } from "../src/wrapper-state.ts";
import { type OverlapScene, overlapScenes } from "./overlap-scenes.ts";

export type Scene = {
  /** What the state is, for the page's heading. */
  readonly title: string;
  /** The vector the bar shows. */
  readonly vector: string;
  /** The shell's checks of a round this page started (W-84). */
  readonly check?: RoundCheck;
  /** The game declared `turbo` (and `inset`), so the bar shows the switch. */
  readonly turbo?: "off" | "on";
  /** The controls to press, in order, once they render, to open what they open. */
  readonly press?: string | readonly string[];
  readonly problem?: string;
  /** A demo session (W-102): the bar tells play money. */
  readonly demo?: true;
  readonly offline?: boolean;
  readonly blocking?: BlockingState;
  /** Overlapping book rounds (W-100): the game declared `overlap`. */
  readonly overlap?: OverlapScene;
  /** A round of an earlier page, as the redeem answer named it (W-40a). */
  readonly earlier?: EarlierRound;
  /** The operator's autoplay policy, stated in the vector's context (W-61). */
  readonly autoplay?: NonNullable<SnapshotInput["context"]["autoplay"]>;
  /** A run of autoplay with this many rounds to come (W-61). */
  readonly autoplayLeft?: number;
  /** A start call in flight: the start control busy (W-49f). */
  readonly calling?: boolean;
  /** The round ids the tab's evidence store keeps (W-89, W-98). */
  readonly kept?: readonly string[];
};

/** The operator policy of the autoplay scenes: five counts, no loss limit. */
const POLICY: NonNullable<Scene["autoplay"]> = {
  counts: [5, 10, 25, 50, 100],
  minIntervalMs: 2000,
  requireLossLimit: false,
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
  demo: {
    title: "Demo idle",
    vector: "coinflip-idle",
    turbo: "off",
    demo: true,
  },
  "demo-active": {
    title: "Demo in play",
    vector: "coinflip-active",
    check: PLAYING,
    turbo: "off",
    demo: true,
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
  // A round of an earlier page that ended while the player was away (W-40a):
  // its note above the bar; its id, copy control, and verify link in the bar.
  "earlier-ended": {
    title: "An earlier round, ended",
    vector: "coinflip-idle",
    turbo: "off",
    earlier: {
      roundId: "8d0f6c2e-5b7a-4e19-a3c4-2f7e941b13ac",
      status: "won",
      payout: { value: "70", decimals: 2, unit: "EUR", formatted: "0.7 EUR" },
    },
  },
  // The same, a round still in play when the player left (W-40a).
  "earlier-active": {
    title: "An earlier round, in play",
    vector: "coinflip-idle",
    turbo: "off",
    earlier: {
      roundId: "3c1e7a5d-9b2f-4d8e-a6c0-7e1d895c13aa",
      status: "active",
    },
  },
  // The widest round line: a book game's return to player under the status,
  // and the round's evidence kept in this tab, so it can be downloaded.
  "earlier-evidence": {
    title: "An earlier round with its evidence, book game",
    vector: "book-lifecycle-idle",
    turbo: "off",
    earlier: {
      roundId: "8d0f6c2e-5b7a-4e19-a3c4-2f7e941b13ac",
      status: "won",
      payout: { value: "70", decimals: 2, unit: "EUR", formatted: "0.7 EUR" },
    },
    kept: ["8d0f6c2e-5b7a-4e19-a3c4-2f7e941b13ac"],
  },
  // Autoplay (W-61): the start control's split segment, its popover, a run.
  autoplay: {
    title: "Autoplay offered",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
  },
  "autoplay-won": {
    title: "Won, with autoplay offered",
    vector: "book-lifecycle-won",
    check: ENDED,
    turbo: "off",
    autoplay: POLICY,
  },
  "autoplay-open": {
    title: "Autoplay popover",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
    press: ".se-autoplay",
  },
  "autoplay-running": {
    title: "Autoplay running",
    vector: "book-lifecycle-idle",
    turbo: "off",
    autoplay: POLICY,
    autoplayLeft: 7,
  },
  // The busy states (W-49f): a start in flight, and the page before its read.
  "start-busy": {
    title: "Start in flight",
    vector: "coinflip-idle",
    turbo: "off",
    calling: true,
  },
  loading: { title: "Loading", vector: "coinflip-idle", blocking: "loading" },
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
  "demo-insufficient-funds": {
    title: "Alert: insufficient funds, demo",
    vector: "coinflip-idle",
    turbo: "off",
    problem: "problem-insufficient-funds",
    demo: true,
  },
  "demo-session-ended": {
    title: "Session ended, demo",
    vector: "coinflip-idle",
    blocking: "session-ended",
    demo: true,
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
  ...overlapScenes(PLAYING),
  // After a reload of an ended session: the rounds this tab kept (W-89, W-98).
  "session-ended-kept": {
    title: "Session ended, rounds kept",
    vector: "coinflip-idle",
    blocking: "session-ended",
    kept: [
      "9f4b2c1a-7d3e-4a60-b8c5-e2a15a32958b",
      "52c8e0f4-1b6d-4f27-9a3e-6d0bc04e7b21",
    ],
  },
};
