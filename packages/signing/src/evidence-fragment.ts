// The verify link's evidence fragment (V-36, W-98): the one pure encode and
// decode pair the shell (that builds the link) and the verify page (that reads
// it) both use, so the two cannot drift.
//
// The fragment is `se.evidence.v1.` and the base64url (no padding) of the
// ASCII JSON (non-ASCII as `\\u` escapes) of a closed object. Reading is
// bounded (the whole fragment, before any decoding) and validated field by
// field: an unknown or missing field, a wrong length or type, or a round id
// other than the page's refuses the evidence as a whole. It carries the
// round's evidence only (W-85's closed list), never a session token, an action
// key, or a launch code.

import { utf8ToBytes } from "@noble/hashes/utils.js";

import { asciiJson, fromBase64url, toBase64url } from "./ascii-base64url.ts";
import { SigningError } from "./errors.ts";
import {
  BYTES32,
  hex,
  object,
  readCommitment,
  readReceipt,
  readStart,
  ROUND_ID,
  type Signed,
  signed,
} from "./evidence-fields.ts";
import type { Hex } from "./hex.ts";
import { MAX_TYPED_BYTES, typedSeedHex } from "./player-seed.ts";
import type {
  PlayerSeedStart,
  RoundCommitment,
  StartReceipt,
} from "./seeded-start.ts";

/** At most this many characters of fragment are read (PROVISIONAL, V-36). */
export const MAX_FRAGMENT_LENGTH: number = 16 * 1024;

const PREFIX = "se.evidence.v1.";

/** The round's evidence, W-85's closed list. */
export type Evidence = {
  readonly roundId: string;
  /** 32 bytes of hex. */
  readonly fresh: Hex;
  /** The typed text; empty when nothing was typed. */
  readonly typed: string;
  readonly commitment?: Signed<RoundCommitment>;
  readonly start?: Signed<PlayerSeedStart>;
  readonly receipt?: Signed<StartReceipt>;
  /** `s`, once the engine revealed it. */
  readonly secret?: Hex;
};

/** What a fragment held: nothing, something unreadable, or evidence. */
export type EvidenceFragment =
  | { readonly kind: "none" }
  | { readonly kind: "unreadable" }
  | { readonly kind: "evidence"; readonly evidence: Evidence };

const sameBytes = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase();

const readEvidence = (value: unknown): Evidence | undefined => {
  const o = object(
    value,
    ["roundId", "fresh", "typed"],
    ["commitment", "start", "receipt", "secret"],
  );
  if (!o) return undefined;
  const roundId = o["roundId"];
  const fresh = hex(o["fresh"], BYTES32);
  const typed = o["typed"];
  if (
    typeof roundId !== "string" ||
    !ROUND_ID.test(roundId) ||
    !fresh ||
    typeof typed !== "string" ||
    // At most 64 bytes of UTF-8; a lone surrogate cannot be UTF-8.
    /\p{Cs}/u.test(typed) ||
    utf8ToBytes(typed).length > MAX_TYPED_BYTES
  ) {
    return undefined;
  }
  const present = (key: string): boolean => Object.hasOwn(o, key);
  const commitment = present("commitment")
    ? signed(o["commitment"], readCommitment)
    : undefined;
  const start = present("start") ? signed(o["start"], readStart) : undefined;
  const receipt = present("receipt")
    ? signed(o["receipt"], readReceipt)
    : undefined;
  const secret = present("secret") ? hex(o["secret"], BYTES32) : undefined;
  if (
    (present("commitment") && !commitment) ||
    (present("start") && !start) ||
    (present("receipt") && !receipt) ||
    (present("secret") && !secret)
  ) {
    return undefined;
  }
  // The parts name one round and one seed.
  const rounds = [
    commitment?.message.round,
    start?.message.round,
    receipt?.message.round,
  ].filter(r => r !== undefined);
  if (
    rounds.some(r => !sameBytes(r, rounds[0] ?? "")) ||
    (start !== undefined &&
      (!sameBytes(start.message.fresh, fresh) ||
        !sameBytes(start.message.typed, typedSeedHex(typed))))
  ) {
    return undefined;
  }
  return {
    roundId,
    fresh,
    typed,
    ...(commitment && { commitment }),
    ...(start && { start }),
    ...(receipt && { receipt }),
    ...(secret && { secret }),
  };
};

/**
 * The fragment (without `#`) for `evidence`. A `bigint` field is written as a
 * decimal string. Evidence that fails the reading rules, or an encoding past
 * `MAX_FRAGMENT_LENGTH`, is refused with `invalid-input`.
 */
export const buildEvidenceFragment = (evidence: Evidence): string => {
  const json = JSON.stringify(evidence, (_, v: unknown) =>
    typeof v === "bigint" ? v.toString() : v,
  );
  const checked = readEvidence(JSON.parse(json));
  if (checked === undefined) throw new SigningError("invalid-input");
  const fragment = PREFIX + toBase64url(asciiJson(checked));
  if (fragment.length > MAX_FRAGMENT_LENGTH) {
    throw new SigningError("invalid-input");
  }
  return fragment;
};

/**
 * Read a link's fragment (a leading `#` is allowed) for the page's `roundId`.
 * An empty fragment is `none`; anything oversized, malformed, with a field
 * outside the closed list, or for another round is `unreadable`. Never throws.
 */
export const parseEvidenceFragment = (
  fragment: string,
  roundId: string,
): EvidenceFragment => {
  const text = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  if (text === "") return { kind: "none" };
  if (text.length > MAX_FRAGMENT_LENGTH || !text.startsWith(PREFIX)) {
    return { kind: "unreadable" };
  }
  try {
    const json = fromBase64url(text.slice(PREFIX.length));
    if (json === undefined) return { kind: "unreadable" };
    const evidence = readEvidence(JSON.parse(json));
    return evidence?.roundId === roundId
      ? { kind: "evidence", evidence }
      : { kind: "unreadable" };
  } catch {
    return { kind: "unreadable" };
  }
};
