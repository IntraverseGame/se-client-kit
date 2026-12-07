// The evidence store's storage (W-85): the tab's `sessionStorage`, or memory
// when the platform blocks it. Only the store's named keys are ever written
// through it (`se.evidence.v1.*` and `se.evidence.index.v1`); no other storage
// (`localStorage`, IndexedDB, cookies) is touched.

import {
  createMemoryStorage,
  EVIDENCE_INDEX_KEY,
  type EvidenceStorage,
} from "@intraverse/se-client-shell";

/** `read()`'s storage when it can be used, else a store in memory. */
export const evidenceStorageOf = (
  read: () => EvidenceStorage,
): EvidenceStorage => {
  try {
    const storage = read();
    storage.getItem(EVIDENCE_INDEX_KEY);
    return storage;
  } catch {
    return createMemoryStorage();
  }
};
