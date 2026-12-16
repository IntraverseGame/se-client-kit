// How the fake Play API writes a response: JSON or problem+json, always
// `Cache-Control: no-store`, and `Date` from the fake's server time; and what it
// holds of the launch-code redeem: how many redeems are left, the session it
// answers instead of the seeded one, and the earlier round it names (W-40a), the
// one member it writes from outside the vendored document.

import type { Route } from "@playwright/test";

import type { PreviousRoundAnswer, RedeemSession } from "./fake-play-types.ts";
import type { ProblemBody } from "./fake-play-wire.ts";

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
  /** The redeem answer, with `previousRound` when a test named one. */
  readonly answer: <Body extends object>(body: Body) => Body;
  readonly controls: {
    readonly redeemAgain: () => void;
    readonly redeemAs: (session: RedeemSession) => void;
    readonly redeemNaming: (round: PreviousRoundAnswer | undefined) => void;
  };
};

export const createRedeems = (): Redeems => {
  // The real API redeems a code once; `redeemAgain` adds one for T-17.
  let left = 1;
  let session: RedeemSession | undefined;
  let named: PreviousRoundAnswer | undefined;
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
    },
  };
};
