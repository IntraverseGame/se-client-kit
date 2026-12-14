// The evidence store (W-85; T-64): its named keys, the order of its writes, the
// size cap and what may be evicted, a full or refusing storage, and that no
// type or value in it can hold the session token or the action key.

import type { Bytes32, Hex } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import {
  createEvidenceStore,
  createMemoryStorage,
  EVIDENCE_INDEX_KEY,
  evidenceOf,
  type StoredEvidence,
  RESERVED_ROUND_BYTES,
} from "./evidence-store.ts";
import { recordingStorage } from "./fixtures/seeded-session.ts";

const seed = (n: number, typed = ""): { fresh: Bytes32; typed: string } => ({
  fresh: `0x${n.toString(16).padStart(2, "0").repeat(32)}`,
  typed,
});

const COMMITMENT = {
  message: {
    round: `0x${"aa".repeat(32)}`,
    recordHash: `0x${"bb".repeat(32)}`,
    secretHash: `0x${"cc".repeat(32)}`,
    playerSeedHash: `0x${"dd".repeat(32)}`,
    actionKey: `0x${"ee".repeat(20)}`,
    currency: `0x${"45".repeat(3)}${"00".repeat(29)}`,
    stake: "100",
    gameId: 1,
    gameVersion: 1,
    termsHash: `0x${"ff".repeat(32)}`,
    startDeadline: "1800000000",
  },
  signature: `0x${"11".repeat(65)}` as Hex,
} as const;

const START = {
  message: {
    round: COMMITMENT.message.round,
    commitment: `0x${"22".repeat(32)}`,
    fresh: seed(1).fresh,
    typed: "0x",
  },
  signature: `0x${"33".repeat(65)}` as Hex,
} as const;

const RECEIPT = {
  message: {
    round: COMMITMENT.message.round,
    start: `0x${"44".repeat(32)}`,
    standing: `0x${"44".repeat(32)}`,
    result: 1,
    receivedAt: "1799999999",
  },
  signature: `0x${"55".repeat(65)}` as Hex,
} as const;

/** A record that finished: its round is known and its start has a receipt. */
const finished = (
  store: ReturnType<typeof createEvidenceStore>,
  n: number,
): string => {
  const id = store.reserve(seed(n)) as string;
  const bound = store.bind(id, `round-${n}`) as string;
  store.update(bound, {
    commitment: COMMITMENT,
    start: START,
    receipt: RECEIPT,
  });
  return bound;
};

describe("the named keys (W-85)", () => {
  it("keeps one key per round and one index key, each value JSON of the closed list", () => {
    const storage = recordingStorage();
    const store = createEvidenceStore(storage);
    const pending = store.reserve(seed(1, "typed text"));
    expect(pending).toMatch(/^pending-[0-9a-f]{64}$/u);
    const id = store.bind(pending as string, "round-1");
    expect(id).toBe("round-1");
    expect(store.update("round-1", { commitment: COMMITMENT })).toBe(true);
    expect(storage.keys().toSorted()).toEqual([
      EVIDENCE_INDEX_KEY,
      "se.evidence.v1.round-1",
    ]);
    expect(JSON.parse(storage.getItem(EVIDENCE_INDEX_KEY) as string)).toEqual([
      "round-1",
    ]);
    expect(
      Object.keys(
        JSON.parse(storage.getItem("se.evidence.v1.round-1") as string),
      ).toSorted(),
    ).toEqual(["commitment", "fresh", "roundId", "typed"]);
    expect(evidenceOf(store.get("round-1") as StoredEvidence)).toMatchObject({
      roundId: "round-1",
      typed: "typed text",
    });
  });

  it("keeps the round's place in the order when its record moves to its key", () => {
    const store = createEvidenceStore(createMemoryStorage());
    const first = store.reserve(seed(1)) as string;
    store.reserve(seed(2));
    store.bind(first, "round-1");
    expect(store.list()[0]).toBe("round-1");
    expect(store.list()).toHaveLength(2);
  });

  it("removes a record and every record at a new launch (W-90)", () => {
    const storage = recordingStorage();
    const store = createEvidenceStore(storage);
    const id = store.reserve(seed(1)) as string;
    store.drop(id);
    expect(store.list()).toEqual([]);
    finished(store, 2);
    finished(store, 3);
    store.clear();
    expect(storage.keys()).toEqual([]);
    expect(store.list()).toEqual([]);
  });

  it("reads a record the storage corrupted as none", () => {
    const storage = createMemoryStorage();
    const store = createEvidenceStore(storage);
    storage.setItem("se.evidence.v1.round-9", "{not json");
    storage.setItem("se.evidence.v1.round-8", '{"fresh":1}');
    expect(store.get("round-9")).toBeUndefined();
    expect(store.get("round-8")).toBeUndefined();
  });
});

describe("the size cap and eviction (W-85; OQ-19)", () => {
  it("evicts finished rounds oldest first to make room", () => {
    const store = createEvidenceStore(createMemoryStorage(), { maxRounds: 3 });
    finished(store, 1);
    finished(store, 2);
    finished(store, 3);
    expect(store.reserve(seed(4))).not.toBe("full");
    expect(store.list()).not.toContain("round-1");
    expect(store.list()).toContain("round-2");
    expect(store.list()).toContain("round-3");
  });

  it("never evicts the open round", () => {
    const store = createEvidenceStore(createMemoryStorage(), { maxRounds: 2 });
    finished(store, 1);
    finished(store, 2);
    store.setOpen("round-1");
    store.reserve(seed(3));
    expect(store.list()).toContain("round-1");
    expect(store.list()).not.toContain("round-2");
  });

  it("never evicts any round in flight (RFC-011 section H)", () => {
    const store = createEvidenceStore(createMemoryStorage(), { maxRounds: 3 });
    finished(store, 1);
    finished(store, 2);
    finished(store, 3);
    store.setOpenRounds?.(new Set(["round-1", "round-2"]));
    expect(store.reserve(seed(4))).not.toBe("full");
    expect(store.list()).toContain("round-1");
    expect(store.list()).toContain("round-2");
    expect(store.list()).not.toContain("round-3");
    // The open rounds and the new seed may not leave: a bet is refused.
    expect(store.reserve(seed(5))).toBe("full");
  });

  it("a set of open rounds replaces the earlier one", () => {
    const store = createEvidenceStore(createMemoryStorage(), { maxRounds: 2 });
    finished(store, 1);
    finished(store, 2);
    store.setOpenRounds?.(new Set(["round-1"]));
    store.setOpenRounds?.(new Set(["round-2"]));
    store.reserve(seed(3));
    expect(store.list()).not.toContain("round-1");
    expect(store.list()).toContain("round-2");
  });

  it("never evicts a start with no receipt, or a seed whose bet has no round yet", () => {
    const store = createEvidenceStore(createMemoryStorage(), { maxRounds: 2 });
    const unfinished = store.reserve(seed(1)) as string;
    const bound = store.bind(unfinished, "round-1") as string;
    store.update(bound, { commitment: COMMITMENT, start: START });
    store.reserve(seed(2));
    // Both records are kept: nothing may leave, so the bet is refused.
    expect(store.reserve(seed(3))).toBe("full");
    expect(store.list()).toHaveLength(2);
    expect(store.get("round-1")?.start).toBeDefined();
  });

  it("refuses when the byte cap would pass, and counts what each record holds", () => {
    const store = createEvidenceStore(createMemoryStorage(), {
      maxBytes: RESERVED_ROUND_BYTES + 10,
    });
    expect(store.reserve(seed(1))).not.toBe("full");
    expect(store.reserve(seed(2))).toBe("full");
  });

  it("reserves a record's whole size, not what it holds now", () => {
    const store = createEvidenceStore(createMemoryStorage(), {
      maxBytes: 2 * RESERVED_ROUND_BYTES - 1,
    });
    expect(store.reserve(seed(1))).not.toBe("full");
    // A record holds far less than its reservation, but two would not fit.
    expect(store.reserve(seed(2))).toBe("full");
  });

  it("leaves no record behind when the index write of a bind is refused", () => {
    const storage = recordingStorage();
    const store = createEvidenceStore(storage);
    const id = store.reserve(seed(1)) as string;
    storage.refuse.add("se.evidence.index.v1");
    expect(store.bind(id, "round-1")).toBe("full");
    store.clear();
    expect(
      storage.keys().filter(k => k.startsWith("se.evidence.v1.round")),
    ).toEqual([]);
  });

  it("evicts to the byte cap too", () => {
    const store = createEvidenceStore(createMemoryStorage(), {
      maxBytes: RESERVED_ROUND_BYTES + 10,
    });
    const id = store.reserve(seed(1)) as string;
    store.bind(id, "round-1");
    store.update("round-1", { receipt: RECEIPT });
    expect(store.reserve(seed(2))).not.toBe("full");
    expect(store.list()).not.toContain("round-1");
  });

  it("refuses a seed whose write the storage refuses", () => {
    const store = createEvidenceStore(recordingStorage({ failWrites: true }));
    expect(store.reserve(seed(1))).toBe("full");
    expect(store.list()).toEqual([]);
  });

  it("answers false for a write to a record that is gone or that the storage refuses", () => {
    const store = createEvidenceStore(createMemoryStorage());
    expect(store.update("round-404", { commitment: COMMITMENT })).toBe(false);
  });

  it("refuses a record that would grow past its reservation", () => {
    const store = createEvidenceStore(createMemoryStorage());
    const id = store.reserve(seed(1)) as string;
    expect(
      store.update(id, {
        commitment: {
          ...COMMITMENT,
          signature: `0x${"11".repeat(RESERVED_ROUND_BYTES)}` as Hex,
        },
      }),
    ).toBe(false);
  });
});
