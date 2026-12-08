// The verify link's fragment for a kept round (W-98).

import { buildEvidenceFragment } from "@intraverse/se-client-signing";

import {
  type EvidenceId,
  type EvidenceStore,
  evidenceOf,
} from "./evidence-store.ts";

/**
 * The fragment for the round's evidence, or `undefined` when it has none to
 * show.
 */
export const evidenceFragmentOf = (
  store: EvidenceStore,
  id: EvidenceId,
): string | undefined => {
  const record = store.get(id);
  const evidence = record === undefined ? undefined : evidenceOf(record);
  if (evidence === undefined) return undefined;
  try {
    return buildEvidenceFragment(evidence);
  } catch {
    // Evidence the builder refuses (not of its types) has no link.
    return undefined;
  }
};
