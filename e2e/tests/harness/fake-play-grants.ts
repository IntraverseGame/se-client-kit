// The free-bet grants the fake Play API served (W-74), by id, and what a start
// with one of them may do: the document says the start's `bet` must equal the
// grant's `stake`, and a grant that cannot be used (stale: another tab used it,
// or it expired) voids the start with `FAILED_PRECONDITION`, never a Snapshot.

import {
  ownProblem,
  type PlayGrant,
  type ProblemBody,
} from "./fake-play-wire.ts";

/** A start the fake refuses, and, for a Wrapper bug, what to report. */
export type StartRefusal = {
  readonly problem: ProblemBody;
  /** Set when the refusal is not the document's answer but a wrong request. */
  readonly unexpected?: string;
};

export type FakeGrants = {
  /** Remembers the grants an answer served. */
  readonly serve: (grants: readonly PlayGrant[]) => void;
  /** Makes a served grant stale. */
  readonly makeStale: (grantId: string) => void;
  /** The refusal of a start's body, or `null` when it is not refused. */
  readonly refusal: (body: unknown) => StartRefusal | null;
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether a start's `bet` is the grant's stake: `value`, `unit`, `decimals`. */
const sameStake = (bet: unknown, stake: PlayGrant["stake"]): boolean =>
  isRecord(bet) &&
  bet["value"] === stake.value &&
  bet["unit"] === stake.unit &&
  (!Object.hasOwn(bet, "decimals") || bet["decimals"] === stake.decimals);

export const createFakeGrants = (): FakeGrants => {
  const stakes = new Map<string, PlayGrant["stake"]>();
  const stale = new Set<string>();
  return {
    serve: grants => {
      for (const grant of grants) stakes.set(grant.grantId, grant.stake);
    },
    makeStale: grantId => {
      stale.add(grantId);
    },
    refusal: body => {
      const grantId = isRecord(body) ? body["grantId"] : undefined;
      if (typeof grantId !== "string") return null;
      const stake = stakes.get(grantId);
      // A grant the fake never served is as unusable as a stale one.
      if (stake === undefined || stale.has(grantId)) {
        return { problem: ownProblem("FAILED_PRECONDITION", 422) };
      }
      return sameStake(
        (body as Readonly<Record<string, unknown>>)["bet"],
        stake,
      )
        ? null
        : {
            problem: ownProblem("INVALID_ARGUMENT", 400),
            unexpected: "startRound: the bet is not the grant's stake",
          };
    },
  };
};
