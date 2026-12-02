// A signed-start book round's fields of the verify API's body (V-24): the
// `signedStart` the seed is derived from, the `receivedStarts` the engine
// published once the round was closed, and the `startRefusal`, each a closed
// object of the vendored document read by the readers of `verify-readers.ts`.
// Amounts, slots, and chain ids stay base-10 text, never a `number`. Carried in
// the evidence; checks 5 to 7 and 11 read `signedStart` (V-24). Pure;
// `verify-body.ts` reads the rest.

import type {
  ReceivedStartEvidence,
  SignedStartEvidence,
} from "./round-evidence-start.ts";
import {
  int,
  list,
  nested,
  optional,
  PATTERN,
  type Read,
  shape,
  text,
} from "./verify-readers.ts";

/** `PlayerStart`'s fields, each with its reader (held to the document). */
export const PLAYER_START_FIELDS = {
  round: (v: unknown) => text(v, PATTERN.hex32),
  session: (v: unknown) => text(v, PATTERN.hex32),
  currency: (v: unknown) => text(v, PATTERN.hex32),
  stake: (v: unknown) => text(v, PATTERN.stake),
  secretHash: (v: unknown) => text(v, PATTERN.hex32),
  clientSeed: (v: unknown) => text(v, PATTERN.hex32),
  cluster: (v: unknown) => text(v, PATTERN.hex32),
  slot: (v: unknown) => text(v, PATTERN.slot),
  blockhash: (v: unknown) => text(v, PATTERN.hex32),
  slotSource: (v: unknown) => int(v, 0, 255),
};
const playerStart = nested(s => shape(s, PLAYER_START_FIELDS));

/** `SignedPlayerStart`'s fields, each with its reader (held to the document). */
export const SIGNED_PLAYER_START_FIELDS = {
  playerStart,
  signature: (v: unknown) => text(v, PATTERN.signature),
};
export const signedStart = nested((s): Read<SignedStartEvidence> =>
  shape(s, SIGNED_PLAYER_START_FIELDS),
);

/** `ReceivedStart`'s fields, each with its reader (held to the document). */
export const RECEIVED_START_FIELDS = {
  ...SIGNED_PLAYER_START_FIELDS,
  code: (v: unknown) => optional(v, x => text(x)),
};
const receivedStart = nested((s): Read<ReceivedStartEvidence> =>
  shape(s, RECEIVED_START_FIELDS),
);
export const receivedStarts = list(receivedStart);

/** `DrawRegistryDomain`'s fields, each with its reader (held to the document). */
export const DRAW_REGISTRY_DOMAIN_FIELDS = {
  chainId: (v: unknown) => text(v, PATTERN.registryChainId),
  verifyingContract: (v: unknown) => text(v, PATTERN.address),
};
export const drawRegistryDomain = nested(s =>
  shape(s, DRAW_REGISTRY_DOMAIN_FIELDS),
);
