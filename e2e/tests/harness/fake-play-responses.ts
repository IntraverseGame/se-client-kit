// How the fake Play API writes a response: JSON or problem+json, always
// `Cache-Control: no-store`, and `Date` from the fake's server time; and what it
// holds of the launch-code redeem: how many redeems are left, the session it
// answers instead of the seeded one, the earlier round it names (W-40a), and
// the HUD grant (`controls: {}`, W-104), the two members it writes from outside
// the vendored document.

import type { Route } from "@playwright/test";

import type { PreviousRoundAnswer, RedeemSession } from "./fake-play-types.ts";
import { opaque, type ProblemBody } from "./fake-play-wire.ts";
import type { PlaySuccessBody } from "./play-api-document.ts";

export type Responder = {
  readonly json: (route: Route, status: number, body: unknown) => Promise<void>;
  /** A problem, sent with the status its body carries. */
  readonly problem: (
    route: Route,
    body: ProblemBody | Readonly<Record<string, unknown>>,
  ) => Promise<void>;
};

export const responder = (now: () => Date): Responder => {
  const headers = (contentType: string): Record<string, string> => ({
    "content-type": contentType,
    "cache-control": "no-store",
    date: now().toUTCString(),
  });
  return {
    json: (route, status, body) =>
      route.fulfill({
        status,
        headers: headers("application/json"),
        body: JSON.stringify(body),
      }),
    problem: (route, body) =>
      route.fulfill({
        status: Number(body["status"]),
        headers: headers("application/problem+json"),
        body: JSON.stringify(body),
      }),
  };
};

export type Redeems = {
  /** Takes the redeem that is left; `false` when the code is spent. */
  readonly take: () => boolean;
  readonly session: () => RedeemSession | undefined;
  /**
   * The redeem answer, with `previousRound` when a test named one and
   * `controls: {}` when a test granted the HUD.
   */
  readonly answer: <Body extends object>(body: Body) => Body;
  readonly controls: {
    readonly redeemAgain: () => void;
    readonly redeemAs: (session: RedeemSession) => void;
    readonly redeemNaming: (round: PreviousRoundAnswer | undefined) => void;
    readonly redeemGranting: (granted: boolean) => void;
  };
};

export const createRedeems = (): Redeems => {
  // The real API redeems a code once; `redeemAgain` adds one for T-17.
  let left = 1;
  let session: RedeemSession | undefined;
  let named: PreviousRoundAnswer | undefined;
  // Every game is ungranted unless a test grants the HUD.
  let granted = false;
  return {
    take: () => {
      if (left === 0) return false;
      left -= 1;
      return true;
    },
    session: () => session,
    answer: body => ({
      ...body,
      ...(session?.mode === undefined ? {} : { mode: session.mode }),
      ...(named === undefined ? {} : { previousRound: named }),
      ...(granted ? { controls: {} } : {}),
    }),
    controls: {
      redeemAgain: () => {
        left += 1;
      },
      redeemAs: next => {
        session = next;
      },
      redeemNaming: round => {
        named = round;
      },
      redeemGranting: next => {
        granted = next;
      },
    },
  };
};

/**
 * The play tokens the fake issues and what it does to them: a refresh revokes
 * the older ones, and the close (W-103) ends the session, so every token of it
 * answers \`SESSION_REVOKED\` from then on, as the backend's do. A round in
 * flight is not touched by it.
 */
export type FakeTokens = {
  /** Every token issued, in order. */
  readonly issued: string[];
  readonly isValid: (token: string | undefined) => boolean;
  /** What a token that is not valid answers with. */
  readonly refusal: (
    token: string | undefined,
  ) => "SESSION_REVOKED" | "UNAUTHENTICATED";
  readonly issue: () => string;
  readonly refresh: (route: Route, presented: string) => Promise<void>;
  readonly close: (route: Route) => Promise<void>;
};

export const createFakeTokens = (
  seed: string,
  responses: Responder,
  tokenExpiresAt: () => string,
): FakeTokens => {
  const issued: string[] = [];
  const valid = new Set<string>();
  // How many tokens were issued when the session closed: only those are revoked.
  let closedAt: number | undefined;
  const issue = (): string => {
    const token = opaque("pt_", seed, `play-token-${issued.length}`);
    issued.push(token);
    valid.add(token);
    return token;
  };
  return {
    issued,
    isValid: token => token !== undefined && valid.has(token),
    refusal: token =>
      closedAt !== undefined &&
      token !== undefined &&
      issued.indexOf(token) !== -1 &&
      issued.indexOf(token) < closedAt
        ? "SESSION_REVOKED"
        : "UNAUTHENTICATED",
    issue,
    refresh: async (route, presented) => {
      // Every token older than the presented one is revoked; it keeps its own.
      for (const token of issued.slice(0, issued.indexOf(presented))) {
        valid.delete(token);
      }
      const response: PlaySuccessBody<"refreshPlayToken"> = {
        playToken: issue(),
        tokenExpiresAt: tokenExpiresAt(),
      };
      await responses.json(route, 200, response);
    },
    close: async route => {
      closedAt = issued.length;
      valid.clear();
      const response: PlaySuccessBody<"closeSession"> = { status: "closed" };
      await responses.json(route, 200, response);
    },
  };
};
