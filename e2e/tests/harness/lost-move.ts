// The helpers of the lost-move specs (t15-resend-lost.spec.ts): a move that must
// be the first attempt's, a send that must not happen, and the offline play that
// loses the first move.

import { isDeepStrictEqual } from "node:util";

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./accessibility.ts";
import type { BodyCheck } from "./fake-play-wire.ts";
import { type NetworkControl, OFFLINE_ROUTED } from "./network.ts";
import { expect } from "./player-seed-play.ts";
import { actionCheck, toPlay } from "./player-seed-ui.ts";
import { advanceUntil, callTails, shows } from "./round-play.ts";
import { alertPanel, servedFor, statusHeading, TEXT } from "./wrapper-page.ts";

type FakePlayApi = Parameters<typeof toPlay>[1];
type SeedCase = Parameters<typeof actionCheck>[0];

/** A move whose body is `first`'s, field for field, or a refusal. */
export const sameMoveAs =
  (first: unknown): BodyCheck =>
  body =>
    isDeepStrictEqual(body, first)
      ? undefined
      : "a move after the read that is not the first attempt's signed move";

/** Refuses every move: none may be sent. */
export const noMove =
  (why: string): BodyCheck =>
  () =>
    why;

/** `body`'s `idempotencyKey`. */
export const keyOf = (body: unknown): unknown =>
  typeof body === "object" && body !== null
    ? Reflect.get(body, "idempotencyKey")
    : undefined;

/** Whether the page has sent at least `count` moves (for `advanceUntil`). */
export const movesSent =
  (network: NetworkControl, count: number) => (): Promise<boolean> =>
    Promise.resolve(network.sent("continueRound").length >= count);

/** The operations the fake was asked for from `from` on, in order. */
export const servedSince = (
  fake: FakePlayApi,
  from: number,
): readonly (string | undefined)[] =>
  fake.served.slice(from).map(entry => entry.operationId);

/** How many moves the fake's route saw: the offline ones per project. */
export const routedMoves = (
  browserName: keyof typeof OFFLINE_ROUTED,
  offline: number,
  online: number,
): number => (OFFLINE_ROUTED[browserName] ? offline : 0) + online;

/**
 * Plays the round to the move with the browser offline, until every attempt
 * failed and the connection problem shows, and returns the attempts: each the
 * one signed move.
 */
export const loseMoveOffline = async (
  page: Page,
  fake: FakePlayApi,
  round: SeedCase,
  network: NetworkControl,
  browserName: keyof typeof OFFLINE_ROUTED,
): Promise<readonly unknown[]> => {
  await toPlay(page, fake);
  await network.goOffline();
  await callTails(page);
  // The transport's attempts fail offline, one backoff after another.
  await advanceUntil(page, shows(alertPanel(page), TEXT.connection));
  await expect(alertPanel(page)).toContainText(TEXT.offline);
  await expect(statusHeading(page)).toHaveText(TEXT.active);
  await expect
    .poll(() => network.sent("continueRound").length)
    .toBeGreaterThan(0);
  const attempts = network.sent("continueRound");
  expect(actionCheck(round)(attempts[0])).toBeUndefined();
  for (const attempt of attempts) expect(attempt).toEqual(attempts[0]);
  // Where the fake's route sees an offline request, it records it after the
  // page saw it fail (its record waits on a round trip): wait for the record,
  // so every later read of it starts from a settled count.
  await expect
    .poll(() => servedFor(fake, "continueRound").length)
    .toBe(routedMoves(browserName, attempts.length, 0));
  expect(await auditAccessibility(page)).toEqual([]);
  return attempts;
};
