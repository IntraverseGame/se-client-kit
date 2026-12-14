// The game's version rule and its playback keyed by round (W-38, ADR-018
// decision 2). The game declares `overlap` in its `hello`, and holds to the
// capability's promises from then on, for the life of the page, whatever it
// says after (its fallback's plain `hello` too): it compares `version` only
// between copies of one round, never across rounds, so a copy of another round
// is taken whatever its version; it keys its playback by `roundId`, so a round
// it has played to its end (`won`, `lost`, or `canceled`) is never played
// again, whatever copy of it comes later. A copy with no round (`idle`) is
// ruled against the latest version of any copy, as W-38 has it.

/** The statuses that end a round: a round shown in one has been played. */
const OVER: ReadonlySet<string> = new Set(["won", "lost", "canceled"]);

export type Versions = {
  /**
   * Whether the copy of `roundId` at `version` in `status` is taken, and
   * whether it advanced past the last one taken of its round.
   */
  readonly admit: (
    roundId: string | undefined,
    version: number,
    status: string,
  ) => { readonly take: boolean; readonly advanced: boolean };
};

const REFUSED = Object.freeze({ take: false, advanced: false });

export const createVersions = (): Versions => {
  // The last version taken of each round.
  const last = new Map<string, number>();
  // The latest version of any copy taken: an `idle` copy's rule.
  let latest: number | undefined;
  // The rounds played to their end.
  const played = new Set<string>();
  return Object.freeze({
    admit: (roundId, version, status) => {
      if (roundId === undefined) {
        if (latest !== undefined && version < latest) return REFUSED;
        const advanced = latest === undefined || version > latest;
        latest = version;
        return { take: true, advanced };
      }
      if (played.has(roundId)) return REFUSED;
      const own = last.get(roundId);
      if (own !== undefined && version < own) return REFUSED;
      last.set(roundId, version);
      latest = Math.max(latest ?? version, version);
      if (OVER.has(status)) played.add(roundId);
      return { take: true, advanced: own === undefined || version > own };
    },
  });
};
