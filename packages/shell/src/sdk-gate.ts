// The SDK version gate (W-110, ADR-026), checked when the bridge accepts a
// `hello` whose `controls` carries `sdk`, before the grant. Two floors keyed by
// the SDK's name, the stricter winning: the protocol floor compiled here, the
// oldest SDK version this release speaks to, and the configuration's `gameSdk`
// entry (a `minimum`, and `blocked` and `deprecated` ranges), which the
// Wrapper validates at boot and passes in. A name with no entry gets `ok`. The
// gate is a compatibility and hygiene control, not security: the game declares
// its version (RFC-013 decision 67).

import type { SdkAnswer, SdkIdentity } from "@intraverse/se-client-game-sdk-ts";

import { compareSemver, parseSemver, type Semver } from "./semver.ts";

/**
 * The protocol floor compiled into this release, by SDK name (RFC-013 decision
 * 79): the oldest version its code can still speak to. Raising it is a forced
 * update (ADR-026, decisions 4 and 6).
 */
export const PROTOCOL_FLOORS: Readonly<Record<string, string>> = Object.freeze({
  "@intraverse/se-client-game-sdk-ts": "0.0.0",
});

/** A list of bounds, a union: `from` (inclusive, optional) to `below`. */
export type GameSdkRange = readonly {
  readonly from?: string;
  readonly below: string;
}[];

/** The configuration's gate for one SDK name (ADR-026's `gameSdk` entry). */
export type GameSdkEntry = {
  /** One version, or a floor per major (`{ "1": "1.4.3" }`). */
  readonly minimum?: string | Readonly<Record<string, string>>;
  readonly blocked?: readonly {
    readonly range: GameSdkRange;
    readonly advisory?: string;
  }[];
  readonly deprecated?: readonly {
    readonly range: GameSdkRange;
    /** A UTC date, `YYYY-MM-DD`: from it on, the version is blocked. */
    readonly requiredFrom: string;
    readonly advisory?: string;
  }[];
};

/** The configuration's `gameSdk`: the gate's policy per SDK name. */
export type GameSdkPolicy = Readonly<Record<string, GameSdkEntry>>;

/** What the bridge reads to run the gate. */
export type SdkGateOptions = {
  /** The accepted configuration's `gameSdk`, or none. */
  readonly policy?: GameSdkPolicy;
  /**
   * The current time, in milliseconds since the epoch, on the injected clock
   * corrected by the server's offset (W-6): `requiredFrom` is compared with its
   * UTC date (RFC-013 decision 112).
   */
  readonly now: () => number;
};

const ADVISORY =
  /^(?:GHSA(?:-[23456789cfghjmpqrvwx]{4}){3}|\/docs\/game-sdk\/[a-z0-9/-]{1,120})$/u;

const OK: SdkAnswer = Object.freeze({ status: "ok" });

const below = (version: Semver, floor: string | undefined): boolean => {
  const parsed = floor === undefined ? undefined : parseSemver(floor);
  return parsed !== undefined && compareSemver(version, parsed) < 0;
};

const inRange = (version: Semver, range: GameSdkRange): boolean =>
  range.some(
    bound => !below(version, bound.from) && below(version, bound.below),
  );

const withAdvisory = (
  status: SdkAnswer["status"],
  advisory?: string,
  requiredFrom?: string,
): SdkAnswer =>
  Object.freeze({
    status,
    ...(requiredFrom === undefined ? {} : { requiredFrom }),
    // A closed, bounded shape: anything else is never sent (ADR-026, 8).
    ...(advisory !== undefined && ADVISORY.test(advisory) ? { advisory } : {}),
  });

/** The floor the configured `minimum` sets for `version`'s major, if any. */
const minimumFor = (
  version: Semver,
  minimum: GameSdkEntry["minimum"],
): string | undefined =>
  typeof minimum === "string" ? minimum : minimum?.[version.core[0]];

/**
 * The gate's answer for the SDK a `hello` declared: `blocked` below a floor,
 * inside a `blocked` range, or inside a `deprecated` range whose date has been
 * reached; `deprecated` inside one whose date has not; else `ok`. Without
 * `sdk`, or for a name with no entry, `ok`.
 */
export const sdkGate = (
  sdk: SdkIdentity | undefined,
  options?: SdkGateOptions,
): SdkAnswer => {
  if (sdk === undefined) return OK;
  // The parser admits only a semver version (W-110, decision 95).
  const version = parseSemver(sdk.version);
  if (version === undefined) return OK;
  const entry = Object.hasOwn(options?.policy ?? {}, sdk.name)
    ? options?.policy?.[sdk.name]
    : undefined;
  const compiled = Object.hasOwn(PROTOCOL_FLOORS, sdk.name)
    ? PROTOCOL_FLOORS[sdk.name]
    : undefined;
  if (
    below(version, compiled) ||
    below(version, minimumFor(version, entry?.minimum))
  ) {
    return withAdvisory("blocked");
  }
  const blocked = entry?.blocked?.find(each => inRange(version, each.range));
  if (blocked !== undefined) return withAdvisory("blocked", blocked.advisory);
  const deprecated = entry?.deprecated?.find(each =>
    inRange(version, each.range),
  );
  if (deprecated === undefined) return OK;
  const today = new Date(options?.now() ?? 0).toISOString().slice(0, 10);
  return deprecated.requiredFrom <= today
    ? withAdvisory("blocked", deprecated.advisory)
    : withAdvisory("deprecated", deprecated.advisory, deprecated.requiredFrom);
};
