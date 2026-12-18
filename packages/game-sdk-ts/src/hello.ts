// The `hello`s of the fallback in tiers (RFC-013 decisions 48, 89; ADR-024):
// (1) the full `hello`; (2) the same minus `controls` and every capability a
// released Wrapper older than `controls` does not know; (3) a plain `hello`.
// A tier identical to the one before it is skipped. `controls` brings `reveal`
// with it, and `statuses` defaults to all of them.

import packageJson from "../package.json" with { type: "json" };
import type { ConnectOptions } from "./client-types.ts";
import type { HelloMessage, SdkIdentity } from "./game-messages.ts";
import {
  CONTROLLER_SCHEMA,
  type Every,
  type GameCapability,
  ROUND_STATUSES,
} from "./vocabulary.ts";

/** This SDK's name and version, as its `hello` names it (decision 48). */
export const SDK_IDENTITY: SdkIdentity = Object.freeze({
  name: packageJson.name,
  version: packageJson.version,
});

/** The protocol's order of the capabilities (W-38): every one of them. */
const ORDER_LIST = [
  "inset",
  "turbo",
  "overlap",
  "reveal",
  "sound",
  "controls",
] as const satisfies readonly GameCapability[];
const ORDER: readonly Every<GameCapability, typeof ORDER_LIST>[] = ORDER_LIST;

/** What a released Wrapper older than `controls` knows. */
const LEGACY: ReadonlySet<GameCapability> = new Set([
  "inset",
  "turbo",
  "overlap",
  "reveal",
]);

const helloOf = (
  options: ConnectOptions,
  capabilities: readonly GameCapability[],
): HelloMessage => ({
  schema: CONTROLLER_SCHEMA,
  type: "hello",
  presentations: [...new Set(options.presentations)],
  statuses: [...new Set(options.statuses ?? ROUND_STATUSES)],
  ...(capabilities.length === 0 ? {} : { capabilities }),
  ...(capabilities.includes("controls")
    ? { controls: { toasts: options.toasts ?? "wrapper", sdk: SDK_IDENTITY } }
    : {}),
});

/** The tiers' `hello`s, in order, none repeating the one before it. */
export const helloTiers = (
  options: ConnectOptions,
): readonly HelloMessage[] => {
  const asked = new Set(options.capabilities);
  if (asked.has("controls")) asked.add("reveal");
  const declared = ORDER.filter(each => asked.has(each));
  const tiers = [
    helloOf(options, declared),
    helloOf(
      options,
      declared.filter(each => LEGACY.has(each)),
    ),
    helloOf(options, []),
  ];
  return tiers.filter(
    (tier, index) =>
      index === 0 || JSON.stringify(tier) !== JSON.stringify(tiers[index - 1]),
  );
};
