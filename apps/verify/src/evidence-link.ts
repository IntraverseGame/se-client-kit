// The link's evidence (V-36): read once from the address bar, validated by
// `signing`'s reader, removed from the address bar, and kept in memory only, so
// a retry or a back navigation to the same round still has it.

import {
  type EvidenceFragment,
  parseEvidenceFragment,
} from "@intraverse/se-client-signing";

/** A reader of the evidence for a round id; the fragment is read the first time. */
export const createLinkReader = (location: {
  readonly hash: () => string;
  readonly clearHash: () => void;
}): ((roundId: string) => EvidenceFragment) => {
  let held:
    | { readonly roundId: string; readonly link: EvidenceFragment }
    | undefined;
  return roundId => {
    const hash = location.hash();
    if (hash !== "") {
      held = { roundId, link: parseEvidenceFragment(hash, roundId) };
      location.clearHash();
    }
    return held?.roundId === roundId ? held.link : { kind: "none" };
  };
};
