// A registry domain and the signer that signs under it, as one pair (V-3b): the
// current pair and the earlier ones of the configuration document, how a
// document's pins and `earlierPins` are read, and which pair a round's answer
// selects for check 3. The answer only selects among the pairs the document
// holds; it never adds one. A pair may also pin the draw registry's domain
// (W-75), part of what makes two pairs the same; check 11 reads the current
// one (V-24).

import type { Detail } from "./check-result.ts";
import {
  type Fields,
  hasExactly,
  isCount,
  isRecord,
  own,
  readAddress,
} from "./config-fields.ts";
import { MESSAGES as M } from "./messages.ts";
import type { CreateRoundAuthEvidence } from "./round-evidence.ts";

export type Domain = {
  readonly chainId: bigint;
  readonly verifyingContract: `0x${string}`;
};

export type PinPair = {
  /** The address that signs `CreateRoundAuth` (lowercase). */
  readonly runtimeSigner: `0x${string}`;
  readonly registryDomain: Domain;
  /** The draw registry's domain (W-75), when pinned. */
  readonly drawRegistryDomain?: Domain;
};

/** An issue of the pins, naming a field or an entry, never a value. */
export type PinIssue = {
  readonly code: "invalid-signer" | "invalid-domain" | "invalid-earlier-pins";
  readonly field: string;
};

/** A domain; `exact` also refuses a field beyond its two (an earlier pin's). */
const readDomain = (value: unknown, exact = false): Domain | undefined => {
  if (
    !isRecord(value) ||
    (exact && !hasExactly(value, ["chainId", "verifyingContract"]))
  ) {
    return undefined;
  }
  const chainId = own(value, "chainId");
  const verifyingContract = readAddress(own(value, "verifyingContract"));
  return isCount(chainId, 1) && verifyingContract !== undefined
    ? Object.freeze({ chainId: BigInt(chainId), verifyingContract })
    : undefined;
};

/** The optional `drawRegistryDomain` of `fields` (W-75): `null` when absent. */
const readDraw = (fields: Fields, exact: boolean) =>
  Object.hasOwn(fields, "drawRegistryDomain")
    ? readDomain(own(fields, "drawRegistryDomain"), exact)
    : null;

const makePair = (
  registryDomain: Domain,
  runtimeSigner: `0x${string}`,
  draw: Domain | null,
): PinPair =>
  Object.freeze({
    registryDomain,
    runtimeSigner,
    ...(draw && { drawRegistryDomain: draw }),
  });

/**
 * One `earlierPins` entry: exactly a domain and a signer, each valid, and
 * optionally a draw domain (W-75).
 */
const readPair = (value: unknown): PinPair | undefined => {
  if (!isRecord(value)) return undefined;
  const draw = readDraw(value, true);
  const names = ["registryDomain", "runtimeSigner"];
  if (
    !hasExactly(value, draw === null ? names : [...names, "drawRegistryDomain"])
  ) {
    return undefined;
  }
  const registryDomain = readDomain(own(value, "registryDomain"), true);
  const runtimeSigner = readAddress(own(value, "runtimeSigner"));
  return registryDomain !== undefined &&
    runtimeSigner !== undefined &&
    draw !== undefined
    ? makePair(registryDomain, runtimeSigner, draw)
    : undefined;
};

const pairKey = ({
  registryDomain: d,
  runtimeSigner,
  drawRegistryDomain: w,
}: PinPair): string =>
  `${String(d.chainId)} ${d.verifyingContract} ${runtimeSigner} ${w === undefined ? "-" : `${String(w.chainId)} ${w.verifyingContract}`}`;

/**
 * `earlierPins`: absent is an empty list. Each entry is a pair, and none is the
 * current pair or repeats another. `refused` names the field, or an entry by
 * its index, never a value.
 */
const readEarlierPins = (
  value: unknown,
  current: PinPair | undefined,
): {
  readonly pairs: readonly PinPair[];
  readonly refused: readonly string[];
} => {
  if (value === undefined) return { pairs: Object.freeze([]), refused: [] };
  if (!Array.isArray(value)) {
    return { pairs: Object.freeze([]), refused: ["earlierPins"] };
  }
  const seen = new Set(current === undefined ? [] : [pairKey(current)]);
  const pairs: PinPair[] = [];
  const refused: string[] = [];
  for (const [index, entry] of (value as readonly unknown[]).entries()) {
    const pair = readPair(entry);
    if (pair === undefined || seen.has(pairKey(pair))) {
      refused.push(`earlierPins.${String(index)}`);
    } else {
      seen.add(pairKey(pair));
      pairs.push(pair);
    }
  }
  return { pairs: Object.freeze(pairs), refused };
};

/**
 * The document's pins (V-3, V-3b, W-75): `runtimeSigner`, `registryDomain`, the
 * optional `drawRegistryDomain` under `registryDomain`'s rule, and
 * `earlierPins`. `current` is `undefined` when one of the three is malformed.
 */
export const readPins = (
  fields: Fields,
): {
  readonly current: PinPair | undefined;
  /** The optional `demoSigner` (ADR-021); `undefined` when absent or malformed. */
  readonly demoSigner: `0x${string}` | undefined;
  readonly earlierPins: readonly PinPair[];
  readonly issues: readonly PinIssue[];
} => {
  const issues: PinIssue[] = [];
  const runtimeSigner = readAddress(own(fields, "runtimeSigner"));
  const registryDomain = readDomain(own(fields, "registryDomain"));
  const draw = readDraw(fields, false);
  if (runtimeSigner === undefined) {
    issues.push({ code: "invalid-signer", field: "runtimeSigner" });
  }
  const demoSigner = readAddress(own(fields, "demoSigner"));
  if (Object.hasOwn(fields, "demoSigner") && demoSigner === undefined) {
    issues.push({ code: "invalid-signer", field: "demoSigner" });
  }
  if (registryDomain === undefined) {
    issues.push({ code: "invalid-domain", field: "registryDomain" });
  }
  if (draw === undefined) {
    issues.push({ code: "invalid-domain", field: "drawRegistryDomain" });
  }
  const current =
    runtimeSigner === undefined ||
    registryDomain === undefined ||
    draw === undefined
      ? undefined
      : makePair(registryDomain, runtimeSigner, draw);
  const earlier = readEarlierPins(own(fields, "earlierPins"), current);
  issues.push(
    ...earlier.refused.map(field => ({
      code: "invalid-earlier-pins" as const,
      field,
    })),
  );
  return { current, demoSigner, earlierPins: earlier.pairs, issues };
};

/** The zero address: pins built on it match no commitment. */
const NO_SIGNER = `0x${"0".repeat(40)}` as const;

/** The demo domain's chain id: ASCII "DEMO" (ADR-076), no real network's. */
export const DEMO_CHAIN_ID = 0x44454d4fn;

/**
 * The pins a demo round is read under (ADR-021): the demo signer, and the demo
 * domain (the demo chain id, the demo signer as the contract) for the config
 * and the draw registry alike. No earlier pair: a demo key is never rotated in.
 * With no `demoSigner` the pair is built on the zero address, which no key
 * signs as, so a round marked demo is refused and never read under the real
 * pins.
 */
export const demoPins = (demoSigner?: `0x${string}`): PinPair => {
  const signer = demoSigner ?? NO_SIGNER;
  const domain: Domain = Object.freeze({
    chainId: DEMO_CHAIN_ID,
    verifyingContract: signer,
  });
  return makePair(domain, signer, domain);
};

/** Whether the round's domain and signer, together, are the pair `pins`. */
const namesPair = (auth: CreateRoundAuthEvidence, pins: PinPair): boolean =>
  String(auth.domain.chainId) === pins.registryDomain.chainId.toString() &&
  auth.domain.verifyingContract.toLowerCase() ===
    pins.registryDomain.verifyingContract &&
  auth.signer.toLowerCase() === pins.runtimeSigner;

/** The earlier pair the round names, unless it names the current pair. */
export const earlierPairOf = (
  auth: CreateRoundAuthEvidence,
  config: PinPair & { readonly earlierPins: readonly PinPair[] },
): PinPair | undefined =>
  namesPair(auth, config)
    ? undefined
    : config.earlierPins.find(pair => namesPair(auth, pair));

/** What check 3 names of an earlier pair: its chain id, address, and signer. */
export const earlierDetails = (pair: PinPair): readonly Detail[] => [
  {
    label: M["check.earlierChainId"],
    value: pair.registryDomain.chainId.toString(),
  },
  {
    label: M["check.earlierContract"],
    value: pair.registryDomain.verifyingContract,
  },
  { label: M["check.earlierSigner"], value: pair.runtimeSigner },
];
