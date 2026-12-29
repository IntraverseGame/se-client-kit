// The in-memory sources of the player-seeded start's groups.

import type { GroupSource } from "../contracts-lock.ts";

export const SEEDED_SOURCES: Readonly<Record<string, GroupSource>> = {
  "snapshot-schema-v2": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "s/schema-v2.json",
  },
  "snapshot-v2-vectors-valid": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "s2/valid",
  },
  "snapshot-v2-vectors-invalid": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "s2/invalid",
  },
  "kernel-vectors-round-seed": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "k/round-seed.json",
  },
  "round-commitment-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/round-commitment.json",
  },
  "player-start-v2-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/vectors-v2.json",
  },
  "player-start-v2-receipt-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/start-receipts-v2.json",
  },
  "record-statement-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/record-statement.json",
  },
  "batch-head-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/batch-head.json",
  },
  "record-leaf-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/leaf.json",
  },
  "record-tree-vectors": {
    name: "backend",
    repo: "r",
    ref: "main",
    path: "t/batch.json",
  },
};

export const SEEDED_FILES: readonly (readonly [string, string])[] = [
  ["s/schema-v2.json", '{"type":"object","v":2}\n'],
  ["s2/valid/a.json", '{"a":31}\n'],
  ["s2/invalid/b.json", '{"b":32}\n'],
  ["k/round-seed.json", '{"k":33}\n'],
  ["t/round-commitment.json", '{"t":34}\n'],
  ["t/vectors-v2.json", '{"t":35}\n'],
  ["t/start-receipts-v2.json", '{"t":36}\n'],
  ["t/record-statement.json", '{"t":37}\n'],
  ["t/batch-head.json", '{"t":38}\n'],
  ["t/leaf.json", '{"t":39}\n'],
  ["t/batch.json", '{"t":40}\n'],
];
