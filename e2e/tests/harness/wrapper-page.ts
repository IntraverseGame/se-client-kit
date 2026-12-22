// Driving the Wrapper's release bundle as a player would: launching it through
// the fake's launch URL (the code in the fragment), and reading its status
// heading, alert, and live region. The texts are the Wrapper's English
// catalogue, the session language of every vector.

import type { Frame, Page } from "@playwright/test";

import type { FakePlayApi } from "./fake-play-types.ts";
import { WRAPPER_ORIGIN } from "./origins.ts";

/** The Wrapper's page, without a fragment. */
export const WRAPPER_PAGE = `${WRAPPER_ORIGIN}/`;

/** Texts of the Wrapper's English catalogue the tests look for. */
export const TEXT = {
  idle: "Place your bet",
  starting: "Preparing the round",
  active: "Your round is in play",
  resolving: "Settling the result",
  /** A result the game is still revealing (W-101). */
  revealing: "Revealing",
  /** The start control at `idle` (W-57). */
  placeBet: "Place bet",
  /** The start control beside a result: the next bet (W-57). */
  playAgain: "Play again",
  /**
   * The same, when bets overlap (W-100): a book game that declared `overlap`,
   * as the reference game does, where the rounds run side by side.
   */
  play: "Play",
  cashOut: "Cash out",
  sessionEnded: "Your session has ended",
  otherTab: "This session is open in another tab",
  unsupported: "This browser cannot keep your session safe",
  connection: "Connection problem",
  offline: "Your device is offline.",
  error: "Something went wrong",
  verificationFailed: "This round failed verification",
  configuration: "The game cannot start",
  won: "You won",
  /**
   * A `won` round worded without a verdict: its stake or payout is not known
   * (W-31).
   */
  settled: "Round over",
  payout: "Payout",
  /** The default bar's win field under the balance (W-57). */
  win: "Win",
  lost: "You lost",
  canceled: "Round canceled",
  expired: "The time limit ended this round.",
  moveUnconfirmed: "Your move hasn't been confirmed",
  unconfirmedDetail: "If it never arrives, the round ends by its time limit.",
  checkAgain: "Check again",
  outOfSync: "This round is out of sync",
  rejected: "The game state could not be read",
  verify: "Verify this round",
  lobby: "Back to the lobby",
  /** The bar's menu, which holds the lobby and the deposit (RFC-005). */
  menu: "Menu",
  raiseBet: "Raise bet",
  notHeld: "This round can't be played here",
  waitingMove: "Waiting for your move to be confirmed.",
} as const;

/**
 * Opens the round receipt's popover (W-59, W-39), as the player's click does,
 * when it is closed: the round id, its copy control, and the verify link are in
 * it once the round has ended.
 */
export const openReceipt = async (page: Page | Frame): Promise<void> => {
  const chip = page.locator(".se-receipt");
  if ((await chip.getAttribute("aria-expanded")) !== "true") {
    await chip.click();
  }
};

/**
 * Opens the Wrapper with the fake's launch URL. When `scan` is given, the
 * launch navigation is allowed in the secret scan (the code is in the fragment,
 * which the Wrapper removes before any request).
 */
export const launch = async (
  page: Page,
  fake: FakePlayApi,
  scan?: { readonly allowLaunchNavigation: (url: string) => void },
): Promise<void> => {
  const url = fake.launchUrl(WRAPPER_PAGE);
  scan?.allowLaunchNavigation(url);
  await page.goto(url);
};

/** The heading of the bar's status line (W-57). */
export const statusHeading = (page: Page): ReturnType<Page["locator"]> =>
  page.locator(".se-status h1");

/**
 * The shown result's payout, which its heading's description names: in the
 * default bar's pills, the win field under the balance (W-57).
 */
export const resultPayout = (page: Page): ReturnType<Page["locator"]> =>
  page.locator("#se-result-payout");

/** The heading of the stage's cover, when one shows (W-57). */
export const coverHeading = (page: Page): ReturnType<Page["locator"]> =>
  page.locator('.se-overlay[data-form="cover"] h1');

/**
 * The game's frame while it takes input (W-58): mounted, shown, and not
 * `inert`. The single screen's readiness signal, with the status "Your round is
 * in play": the frame shows from its mount, so being visible says nothing.
 */
export const playableFrame = (page: Page): ReturnType<Page["locator"]> =>
  page.locator("iframe:not([inert])");

/** Whether the round is shown playable: the status and the frame (W-57). */
export const isPlayable = async (page: Page): Promise<boolean> =>
  (await playableFrame(page).isVisible()) &&
  (await statusHeading(page).textContent())?.trim() === TEXT.active;

/** The `role="alert"` panel. */
export const alertPanel = (page: Page): ReturnType<Page["locator"]> =>
  page.locator('[role="alert"]');

/** The polite live region. */
export const liveRegion = (page: Page): ReturnType<Page["locator"]> =>
  page.locator('[aria-live="polite"]');

/** The calls the fake served for `id`. */
export const servedFor = (
  fake: FakePlayApi,
  id: string,
): readonly FakePlayApi["served"][number][] =>
  fake.served.filter(entry => entry.operationId === id);

/** Launches the Wrapper, waits for the bet selector, and starts the round. */
export const launchAndStart = async (
  page: Page,
  fake: FakePlayApi,
  scan?: { readonly allowLaunchNavigation: (url: string) => void },
): Promise<void> => {
  await launch(page, fake, scan);
  await page.getByRole("button", { name: TEXT.placeBet }).click();
};
