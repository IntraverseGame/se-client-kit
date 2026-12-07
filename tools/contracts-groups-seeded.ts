import type { Group } from "./contracts-groups.ts";

// The player-seeded start: the `se.snapshot/2` schema and vectors, the
// `round-commitment/v1` vectors, the `player-start/v2` vectors and their
// receipt vectors, and the kernel's `round-seed` set.
export const SEEDED_START_GROUPS: readonly Group[] = [
  {
    id: "snapshot-schema-v2",
    kind: "file",
    destination: "src/schemas/se.snapshot.v2.schema.json",
    sourceName: "se.snapshot/2 schema",
    vectors: false,
  },
  {
    id: "snapshot-v2-vectors-valid",
    kind: "directory",
    destination: "src/vectors/snapshot-v2/valid",
    sourceName: "se.snapshot/2 vectors/valid",
    vectors: true,
  },
  {
    id: "snapshot-v2-vectors-invalid",
    kind: "directory",
    destination: "src/vectors/snapshot-v2/invalid",
    sourceName: "se.snapshot/2 vectors/invalid",
    vectors: true,
  },
  {
    id: "kernel-vectors-round-seed",
    kind: "file",
    destination: "src/vectors/kernel/v1/round-seed.json",
    sourceName: "kernel/public/v1/round-seed",
    vectors: true,
  },
  {
    id: "round-commitment-vectors",
    kind: "file",
    destination: "src/vectors/round-commitment/v1/vectors.json",
    sourceName: "round-commitment/v1 vectors",
    vectors: true,
  },
  {
    id: "player-start-v2-vectors",
    kind: "file",
    destination: "src/vectors/player-start/v2/vectors.json",
    sourceName: "player-start/v2 vectors",
    vectors: true,
  },
  {
    id: "player-start-v2-receipt-vectors",
    kind: "file",
    destination: "src/vectors/player-start/v2/start-receipts.json",
    sourceName: "player-start/v2 receipt vectors",
    vectors: true,
  },
];
