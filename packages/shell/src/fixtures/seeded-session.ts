// Test-only: a session of the player-seed rule set over the scripted engine
// (seeded-engine.ts): a recording evidence storage, a seeded `fresh` source, the
// pinned configuration, and the fixture clock.

import type { Bytes32, Signer } from "@intraverse/se-client-signing";

import {
  createEvidenceStore,
  createMemoryStorage,
  type EvidenceStorage,
  type EvidenceStore,
} from "../evidence-store.ts";
import type { PlaySession } from "../session-types.ts";
import {
  type Opened,
  open,
  type Overrides,
  sessionOf,
} from "./play-session.ts";
import { hexOf } from "./seeded-engine-base.ts";
import type { Engine, EngineOptions } from "./seeded-engine-types.ts";
import { createEngine } from "./seeded-engine.ts";
import { recordingRandom } from "./seeded.ts";
import { BET, signedStartConfig } from "./signed-start.ts";

export { BET };

/** The seeded source's first draw: the first bet's `fresh`. */
export const FRESH: Bytes32 = hexOf(recordingRandom(11)(32));
/** Its second draw: the second bet's. */
export const SECOND_FRESH: Bytes32 = (() => {
  const random = recordingRandom(11);
  random(32);
  return hexOf(random(32));
})();

export type RecordingStorage = EvidenceStorage & {
  /** Every write, in order: `set <key>` and `remove <key>`. */
  readonly log: string[];
  /** Every key now held. */
  readonly keys: () => string[];
  readonly values: () => string[];
  /** Keys whose writes are refused from now on. */
  readonly refuse: Set<string>;
};

/** A memory storage that records its writes. `failWrites` refuses every write. */
export const recordingStorage = (
  options: { readonly failWrites?: boolean } = {},
): RecordingStorage => {
  const memory = createMemoryStorage();
  const held = new Set<string>();
  const log: string[] = [];
  const refuse = new Set<string>();
  return {
    log,
    refuse,
    getItem: key => memory.getItem(key),
    setItem: (key, value) => {
      if (options.failWrites === true || refuse.has(key)) {
        throw new Error("quota");
      }
      log.push(`set ${key}`);
      held.add(key);
      memory.setItem(key, value);
    },
    removeItem: key => {
      log.push(`remove ${key}`);
      held.delete(key);
      memory.removeItem(key);
    },
    keys: () => [...held],
    values: () => [...held].map(key => memory.getItem(key) ?? ""),
  };
};

export type SeededSession = {
  readonly opened: Opened;
  readonly session: PlaySession;
  readonly engine: Engine;
  readonly storage: RecordingStorage;
  readonly store: EvidenceStore;
  readonly failed: unknown[];
};

export type SeededOptions = {
  readonly engine?: Partial<EngineOptions>;
  readonly kind?: "book" | "config";
  readonly storage?: RecordingStorage;
  readonly store?: EvidenceStore;
  readonly session?: Overrides;
  /** The session is given no game to check the commitment against. */
  readonly unpinned?: boolean;
  /** Makes the action key the one of this signer's, by its first draw. */
};

/** Opens a session on the pinned configuration with the evidence store injected. */
export const seededSession = async (
  options: SeededOptions = {},
): Promise<SeededSession> => {
  const kind = options.kind ?? "book";
  const engine = createEngine({ kind, ...options.engine });
  const storage = options.storage ?? recordingStorage();
  const store = options.store ?? createEvidenceStore(storage);
  const opened = await open({
    config: signedStartConfig(),
    seedRandom: recordingRandom(11),
    evidence: store,
    // The operators turned config autoplay on; a test turns it off.
    stepsAutoplay: true,
    ...(options.unpinned === true
      ? {}
      : {
          expectedGame:
            kind === "book"
              ? { gameId: 3, gameVersion: 1 }
              : { gameId: 2, gameVersion: 1 },
        }),
    ...options.session,
  });
  const session = sessionOf(opened);
  const failed: unknown[] = [];
  session.onRoundFailed(event => {
    failed.push(event);
  });
  return { opened, session, engine, storage, store, failed };
};

export type { Signer };
