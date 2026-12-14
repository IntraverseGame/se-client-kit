// The evidence store (W-85, ADR-015 decision 2): the player-seed rule set's one
// exception to "secrets in memory only". A round's evidence is W-85's closed
// list (`signing`'s `Evidence`: the seed parts, the commitment, the signed
// start, the receipt, the round id, and `s` once the engine revealed it) and
// nothing else: never the session token, the action key, or the launch code,
// and no type here has a member that could hold one. The shell owns the keys,
// the order of writing, and the size cap; the Wrapper injects the storage (the
// tab's `sessionStorage`) behind `EvidenceStorage`, or the shell falls back to
// `createMemoryStorage`. The shell touches no global storage itself.
//
// Keys: one per round, `se.evidence.v1.` and the round id, and one index key,
// `se.evidence.index.v1`, a JSON list of the ids, oldest first. A record whose
// round id is not yet known (the seed is stored before the bet leaves, W-83) is
// kept under `se.evidence.v1.pending-` and the hash of its seed, and moves to
// the round's key once the answer names the round.
//
// The cap: at most `MAX_EVIDENCE_ROUNDS` records and `MAX_EVIDENCE_BYTES`
// characters of storage, and each record is reserved `RESERVED_ROUND_BYTES`
// when it is made, so a later write of that record cannot pass the cap. The
// open rounds (every round in flight, RFC-011 section H) and any record with a
// start that has no receipt, or a seed with no round yet, are never evicted;
// the other records leave oldest first. When
// nothing may leave, `reserve` refuses (`"full"`), and so does a storage that
// refuses the write: the caller refuses the bet.

import {
  type Bytes32,
  type Evidence,
  hashPlayerSeed,
  mixPlayerSeed,
  typedSeedHex,
} from "@intraverse/se-client-signing";

/** The part of `Storage` the store uses (`sessionStorage` satisfies it). */
export type EvidenceStorage = {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
};

/** A round's stored evidence; `roundId` is absent until the bet is answered. */
export type StoredEvidence = Omit<Evidence, "roundId"> & {
  readonly roundId?: string;
  /** The game kind, so a book start is told from a config start by name (W-89). */
  readonly kind?: "book" | "config";
};

/** The fields a write may add; each is W-85's list, in its order of writing. */
export type EvidencePatch = Partial<
  Pick<Evidence, "commitment" | "start" | "receipt" | "secret">
> & { readonly kind?: "book" | "config" };

export const EVIDENCE_KEY_PREFIX: string = "se.evidence.v1.";
export const EVIDENCE_INDEX_KEY: string = "se.evidence.index.v1";
const PENDING = "pending-";

/** OQ-19, provisional: both a count and a byte cap (option C). */
export const MAX_EVIDENCE_ROUNDS = 20;
export const MAX_EVIDENCE_BYTES: number = 120 * 1024;
/** What one record may grow to; reserved when it is made. */
export const RESERVED_ROUND_BYTES: number = 6 * 1024;

/** An in-memory `EvidenceStorage`: the fallback when storage is blocked. */
export const createMemoryStorage = (): EvidenceStorage => {
  const items = new Map<string, string>();
  return Object.freeze({
    getItem: (key: string): string | null => items.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      items.set(key, value);
    },
    removeItem: (key: string): void => {
      items.delete(key);
    },
  });
};

export type EvidenceStoreOptions = {
  readonly maxRounds?: number;
  readonly maxBytes?: number;
};

/** A record's handle: its key's id. */
export type EvidenceId = string;

export type EvidenceStore = {
  /**
   * Stores the seed parts of a bet that has not left yet (W-83), making room by
   * evicting finished rounds oldest first. `"full"` when no room can be made or
   * the storage refuses the write: the bet is refused and nothing is sent.
   */
  readonly reserve: (seed: {
    readonly fresh: Bytes32;
    readonly typed: string;
  }) => EvidenceId | "full";
  /** The answer named the round: the record moves to the round's key. */
  readonly bind: (id: EvidenceId, roundId: string) => EvidenceId | "full";
  /**
   * Adds fields to a record, in W-85's order of writing. `false` when the
   * record is gone or the storage refuses the write.
   */
  readonly update: (id: EvidenceId, patch: EvidencePatch) => boolean;
  /** Removes a record (the seed of a bet the engine did not take, W-84). */
  readonly drop: (id: EvidenceId) => void;
  readonly get: (id: EvidenceId) => StoredEvidence | undefined;
  /** The kept records' ids, oldest first. */
  readonly list: () => readonly EvidenceId[];
  /** The round whose record is never evicted (the session's open round). */
  readonly setOpen: (id: EvidenceId | undefined) => void;
  /**
   * The rounds whose records are never evicted: every round in flight, with
   * overlapping book rounds (RFC-011 section H). Replaces the earlier set, and
   * what `setOpen` named. Optional, so a store of the embedder's own that has
   * only `setOpen` keeps working: the shell then names the latest round alone.
   */
  readonly setOpenRounds?: (ids: ReadonlySet<EvidenceId>) => void;
  /** Removes every record (W-90: a new launch deletes the old evidence). */
  readonly clear: () => void;
};

const isStored = (value: unknown): value is StoredEvidence => {
  if (typeof value !== "object" || value === null) return false;
  const { fresh, typed } = value as Record<string, unknown>;
  return typeof fresh === "string" && typeof typed === "string";
};

/** A record that cannot be dropped for room: W-85's "never evicted". */
const keeps = (
  record: StoredEvidence,
  id: EvidenceId,
  open: ReadonlySet<EvidenceId>,
): boolean =>
  open.has(id) ||
  record.roundId === undefined ||
  (record.start !== undefined && record.receipt === undefined);

/** The seed hash a pending record is keyed by. */
const pendingId = (seed: {
  readonly fresh: Bytes32;
  readonly typed: string;
}): EvidenceId =>
  `${PENDING}${hashPlayerSeed(mixPlayerSeed(seed.fresh, typedSeedHex(seed.typed))).slice(2)}`;

export const createEvidenceStore = (
  storage: EvidenceStorage,
  options: EvidenceStoreOptions = {},
): EvidenceStore => {
  const maxRounds = options.maxRounds ?? MAX_EVIDENCE_ROUNDS;
  const maxBytes = options.maxBytes ?? MAX_EVIDENCE_BYTES;
  let open: ReadonlySet<EvidenceId> = new Set();

  const keyOf = (id: EvidenceId): string => `${EVIDENCE_KEY_PREFIX}${id}`;

  const readIndex = (): EvidenceId[] => {
    try {
      const value: unknown = JSON.parse(
        storage.getItem(EVIDENCE_INDEX_KEY) ?? "[]",
      );
      return Array.isArray(value)
        ? value.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  };

  const get = (id: EvidenceId): StoredEvidence | undefined => {
    try {
      const value: unknown = JSON.parse(storage.getItem(keyOf(id)) ?? "null");
      return isStored(value) ? value : undefined;
    } catch {
      return undefined;
    }
  };

  const put = (key: string, value: string): boolean => {
    try {
      storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  };

  const writeIndex = (ids: readonly EvidenceId[]): boolean =>
    put(EVIDENCE_INDEX_KEY, JSON.stringify(ids));

  const remove = (id: EvidenceId): void => {
    storage.removeItem(keyOf(id));
    writeIndex(readIndex().filter(other => other !== id));
  };

  const used = (ids: readonly EvidenceId[]): number =>
    ids.reduce(
      (sum, id) =>
        sum +
        Math.max(storage.getItem(keyOf(id))?.length ?? 0, RESERVED_ROUND_BYTES),
      0,
    );

  const evictable = (id: EvidenceId): boolean => {
    const record = get(id);
    return record === undefined || !keeps(record, id, open);
  };

  // Makes room for one more record by evicting finished ones, oldest first.
  const makeRoom = (): boolean => {
    let ids = readIndex();
    for (;;) {
      if (
        ids.length < maxRounds &&
        used(ids) + RESERVED_ROUND_BYTES <= maxBytes
      ) {
        return true;
      }
      const victim = ids.find(id => evictable(id));
      if (victim === undefined) return false;
      remove(victim);
      ids = ids.filter(id => id !== victim);
    }
  };

  const write = (id: EvidenceId, record: StoredEvidence): boolean => {
    const text = JSON.stringify(record);
    return text.length <= RESERVED_ROUND_BYTES && put(keyOf(id), text);
  };

  const reserve: EvidenceStore["reserve"] = seed => {
    const id = pendingId(seed);
    if (!makeRoom()) return "full";
    const record: StoredEvidence = { fresh: seed.fresh, typed: seed.typed };
    if (!write(id, record)) return "full";
    if (!writeIndex([...readIndex().filter(other => other !== id), id])) {
      storage.removeItem(keyOf(id));
      return "full";
    }
    return id;
  };

  const bind: EvidenceStore["bind"] = (id, roundId) => {
    const record = get(id);
    if (record === undefined) return "full";
    const next = roundId;
    // The same position in the index: the round keeps its place in the order.
    const moved = readIndex().map(other => (other === id ? next : other));
    if (!write(next, { ...record, roundId })) return "full";
    if (!writeIndex(moved)) {
      // The record is in no index, so `clear` would never delete it.
      if (next !== id) storage.removeItem(keyOf(next));
      return "full";
    }
    if (next !== id) storage.removeItem(keyOf(id));
    if (open.has(id)) {
      open = new Set([...open].map(other => (other === id ? next : other)));
    }
    return next;
  };

  const update: EvidenceStore["update"] = (id, patch) => {
    const record = get(id);
    return record !== undefined && write(id, { ...record, ...patch });
  };

  const clear = (): void => {
    for (const id of readIndex()) storage.removeItem(keyOf(id));
    storage.removeItem(EVIDENCE_INDEX_KEY);
    open = new Set();
  };

  return Object.freeze({
    reserve,
    bind,
    update,
    drop: remove,
    get,
    list: readIndex,
    setOpen: (id: EvidenceId | undefined): void => {
      open = new Set(id === undefined ? [] : [id]);
    },
    setOpenRounds: (ids: ReadonlySet<EvidenceId>): void => {
      open = new Set(ids);
    },
    clear,
  });
};

/** What a record needs to be shown as W-85's `Evidence`: its round is known. */
export const evidenceOf = (record: StoredEvidence): Evidence | undefined => {
  if (record.roundId === undefined) return undefined;
  // `kind` is the shell's own bookkeeping, not part of the fragment's list.
  const { kind: _kind, ...rest } = record;
  return { ...rest, roundId: record.roundId } as Evidence;
};
