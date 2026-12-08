// What the player-seed specs share (T-67, T-68, T-69): playing a round to the
// point a test looks at, and reading what the tab kept (W-85) and every URL the
// tab asked for.

import type { BrowserContext, Page } from "@playwright/test";

import type { FakePlayApi } from "./fake-play-types.ts";
import { advanceUntil } from "./round-play.ts";
import type { SecretScan } from "./secret-scan.ts";
import { isPlayable, launchAndStart, servedFor } from "./wrapper-page.ts";

type Json = Record<string, unknown>;

/** The calls of the sessionless start the fake served. */
export const startCalls = (
  fake: FakePlayApi,
): readonly FakePlayApi["served"][number][] =>
  servedFor(fake, "submitPlayerStart");

/** Launches, bets, and waits until the game takes the player's move. */
export const toPlay = async (
  page: Page,
  fake: FakePlayApi,
  scan?: SecretScan,
): Promise<void> => {
  await launchAndStart(page, fake, scan);
  await advanceUntil(page, () => isPlayable(page));
};

/** The sessionStorage keys, sorted. */
export const storageKeys = (page: Page): Promise<string[]> =>
  page.evaluate(() => Object.keys(sessionStorage).toSorted());

/** The evidence record of `roundId`, as the tab keeps it. */
export const evidenceOf = (page: Page, roundId: string): Promise<Json | null> =>
  page.evaluate(
    id => JSON.parse(sessionStorage.getItem(`se.evidence.v1.${id}`) ?? "null"),
    roundId,
  );

/** Every URL the context asks for, as the browser sends it (no fragment). */
export const collectUrls = (context: BrowserContext): readonly string[] => {
  const urls: string[] = [];
  context.on("request", request => {
    urls.push(request.url());
  });
  return urls;
};
