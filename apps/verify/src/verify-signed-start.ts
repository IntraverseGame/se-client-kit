// A signed-start round's fields of the verify API's body: a book round's
// `signedStart`, `receivedStarts`, and `startRefusal` (V-24), and a
// `player-seed` round's `playerSeed` (V-38): the closed objects of the
// vendored document, each read by the readers of `verify-readers.ts`. Amounts,
// slots, and chain ids stay base-10 text, never a `number`. Carried in the
// evidence; checks 5 to 7 and 11 read `signedStart`, checks 12 to 20 `playerSeed`.
// The field objects are exported so `tools/verify-api-fields.test.ts` can hold
// them to the document. Pure; `verify-body.ts` reads the rest.

import type {
  PlayerSeedEvidence,
  SeedCommitmentEvidence,
  SeedReceiptEvidence,
  SeedStartEvidence,
  SeedStartWithReceipt,
} from "./round-evidence-seed.ts";
import type {
  ReceivedStartEvidence,
  SignedStartEvidence,
} from "./round-evidence-start.ts";
import { CREATE_ROUND_AUTH_FIELDS } from "./verify-new-round.ts";
import {
  Bad,
  int,
  list,
  nested,
  optional,
  PATTERN,
  type Read,
  shape,
  text,
} from "./verify-readers.ts";
import { recordIncident, records } from "./verify-records.ts";

export { recordIncident };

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

/** The most starts a body may list: each is verified with a signature recovery. */
export const MAX_SEED_STARTS = 64;
/** A seed part the player typed: at most 64 bytes (W-83). */
const MAX_TYPED_HEX = 2 + 2 * 64;
/** `abi.encode(NewDrawRound)` is the longer record: 16 words. */
const MAX_RECORD_HEX = 2 + 2 * 16 * 32;

const hexUpTo =
  (maxLength: number) =>
  (v: unknown): Read<string> => {
    const value = text(v, PATTERN.hexBytes);
    return value === Bad || value.length > maxLength ? Bad : value;
  };

/** `PlayerSeedCommitment`'s fields, each with its reader (held to the document). */
export const PLAYER_SEED_COMMITMENT_FIELDS = {
  round: (v: unknown) => text(v, PATTERN.hex32),
  recordHash: (v: unknown) => text(v, PATTERN.hex32),
  secretHash: (v: unknown) => text(v, PATTERN.hex32),
  playerSeedHash: (v: unknown) => text(v, PATTERN.hex32),
  actionKey: (v: unknown) => text(v, PATTERN.address),
  currency: (v: unknown) => text(v, PATTERN.hex32),
  stake: (v: unknown) => text(v, PATTERN.stake),
  gameId: (v: unknown) => int(v, 0),
  gameVersion: (v: unknown) => int(v, 0),
  termsHash: (v: unknown) => text(v, PATTERN.hex32),
  startDeadline: (v: unknown) => int(v, 0),
  digest: (v: unknown) => text(v, PATTERN.hex32),
  signature: (v: unknown) => text(v, PATTERN.signature),
  registryChainId: (v: unknown) => optional(v, x => int(x, 1)),
  registryAddress: (v: unknown) => optional(v, x => text(x, PATTERN.address)),
  signer: (v: unknown) => optional(v, x => text(x, PATTERN.address)),
};
const commitment = nested((s): Read<SeedCommitmentEvidence> =>
  shape(s, PLAYER_SEED_COMMITMENT_FIELDS),
);

/** `PlayerSeedStart`'s fields, each with its reader (held to the document). */
export const PLAYER_SEED_START_FIELDS = {
  round: (v: unknown) => text(v, PATTERN.hex32),
  commitment: (v: unknown) => text(v, PATTERN.hex32),
  fresh: (v: unknown) => text(v, PATTERN.hex32),
  typed: hexUpTo(MAX_TYPED_HEX),
  digest: (v: unknown) => text(v, PATTERN.hex32),
  signature: (v: unknown) => text(v, PATTERN.signature),
};
const seedStart = nested((s): Read<SeedStartEvidence> =>
  shape(s, PLAYER_SEED_START_FIELDS),
);

/**
 * `PlayerSeedStartReceipt`'s fields, each with its reader (held to the
 * document).
 */
export const PLAYER_SEED_START_RECEIPT_FIELDS = {
  round: (v: unknown) => text(v, PATTERN.hex32),
  start: (v: unknown) => text(v, PATTERN.hex32),
  standing: (v: unknown) => text(v, PATTERN.hex32),
  result: (v: unknown) => int(v, 1, 5),
  receivedAt: (v: unknown) => int(v, 0),
  signature: (v: unknown) => text(v, PATTERN.signature),
};
const seedReceipt = nested((s): Read<SeedReceiptEvidence> =>
  shape(s, PLAYER_SEED_START_RECEIPT_FIELDS),
);

/**
 * `PlayerSeedStartEvidence`'s fields, each with its reader (held to the
 * document).
 */
export const PLAYER_SEED_START_EVIDENCE_FIELDS = {
  start: seedStart,
  receipt: seedReceipt,
};
const startWithReceipt = nested((s): Read<SeedStartWithReceipt> =>
  shape(s, PLAYER_SEED_START_EVIDENCE_FIELDS),
);

/** `MarkReadyAuth`'s fields, each with its reader (held to the document). */
export const MARK_READY_AUTH_FIELDS = {
  seedHash: (v: unknown) => text(v, PATTERN.hex32),
  expiryUnix: (v: unknown) => int(v, 0),
  signature: (v: unknown) => text(v, PATTERN.signature),
};

/** `OpeningMessages`'s fields, each with its reader (held to the document). */
export const OPENING_MESSAGES_FIELDS = {
  createRoundAuth: nested(a => shape(a, CREATE_ROUND_AUTH_FIELDS)),
  markReadyAuth: nested(a => shape(a, MARK_READY_AUTH_FIELDS)),
};
const openingMessages = nested(s => shape(s, OPENING_MESSAGES_FIELDS));

/** `PlayerSeedEvidence`'s fields, each with its reader (held to the document). */
export const PLAYER_SEED_EVIDENCE_FIELDS = {
  commitment: (v: unknown) => optional(v, commitment),
  openingRecord: (v: unknown) => optional(v, hexUpTo(MAX_RECORD_HEX)),
  starts: (v: unknown) => optional(v, list(startWithReceipt, MAX_SEED_STARTS)),
  openingLandedAt: (v: unknown) => optional(v, x => text(x)),
  openingMessages: (v: unknown) => optional(v, openingMessages),
  records: (v: unknown) => optional(v, records),
};

/** The `player-seed` evidence the page keeps of `PlayerSeedEvidence`. */
export const playerSeed = nested((s): Read<PlayerSeedEvidence> => {
  const read = shape(s, PLAYER_SEED_EVIDENCE_FIELDS);
  if (read === Bad) return Bad;
  return {
    ...(read.commitment === undefined ? {} : { commitment: read.commitment }),
    ...(read.openingRecord === undefined
      ? {}
      : { openingRecord: read.openingRecord }),
    starts: read.starts ?? [],
    ...(read.openingMessages === undefined
      ? {}
      : { openedSeedHash: read.openingMessages.markReadyAuth.seedHash }),
    ...(read.records === undefined ? {} : { records: read.records }),
  };
});
