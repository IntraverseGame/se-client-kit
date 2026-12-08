// What the player-seed specs share (T-67, T-68, T-69): playing a round to the
// point a test looks at, and reading what the tab kept (W-85) and every URL the
// tab asked for.

import type { BrowserContext, Page } from "@playwright/test";

import type { FakePlayApi } from "./fake-play-types.ts";
import type { BodyCheck } from "./fake-play-wire.ts";
import type { SeededEngine } from "./player-seed-engine-types.ts";
import type { SeedCase } from "./player-seed-round.ts";
import { snapshotAt, type Stage } from "./player-seed-snapshot.ts";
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

/**
 * The round's Snapshot at `stage` and `version`, as the engine would show it
 * with the start's receipt, changed by `edit` (a test's own state: a move's
 * answer, a quote). The version must be above the engine's (W-29).
 */
export const seededDocument = (
  round: SeedCase,
  stage: Stage,
  version: number,
  edit?: (document: Json) => void,
): Json => {
  const { accepted } = round.receipts;
  const document = snapshotAt(round, stage, {
    version,
    receipts: accepted === undefined ? [] : [accepted],
  });
  edit?.(document);
  return document;
};

const SIGNATURE = /^0x[0-9a-f]{130}$/iu;

/**
 * A move or cash-out of the round: its id, a typed-data text, a 65-byte
 * signature, and an idempotency key. The signature is the session key's over
 * bytes no vector holds for this round, so it is not recovered here (the
 * shell's own tests prove it).
 */
export const actionCheck =
  (round: SeedCase): BodyCheck =>
  body => {
    const fields =
      typeof body === "object" && body !== null
        ? (body as Readonly<Record<string, unknown>>)
        : {};
    if (fields["roundId"] !== round.roundId) return "another round";
    if (typeof fields["typedData"] !== "string") return "no typedData";
    const signature = fields["signature"];
    if (typeof signature !== "string" || !SIGNATURE.test(signature)) {
      return "the signature is not 65 bytes";
    }
    return typeof fields["idempotencyKey"] === "string"
      ? undefined
      : "no idempotencyKey";
  };

/** Queues the engine's answer to the next move, after `actionCheck`. */
export const checkMove = (
  fake: FakePlayApi,
  engine: SeededEngine,
  round: SeedCase,
): void => {
  fake.answer("continueRound", {
    ...engine.continueRound,
    expect: actionCheck(round),
  });
};
