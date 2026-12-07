// The contracts the kit vendors, and where each lands in packages/contracts.
// The layout is pinned by specs/client-kit/the-contracts-package.md ("Source
// layout"); the public names by
// specs/client-kit/how-the-kit-gets-its-contracts.md.

import { SEEDED_START_GROUPS } from "./contracts-groups-seeded.ts";

export type Group = {
  readonly id: string;
  readonly kind: "file" | "directory";
  /** Where it lands, relative to `packages/contracts`. */
  readonly destination: string;
  /**
   * The public name the lock records, never a path inside a private repository.
   * A directory's files are recorded as `<sourceName>/<file>`.
   */
  readonly sourceName: string;
  /** Vector files are append-only. */
  readonly vectors: boolean;
  /**
   * A key-delegation notices list: not a vector, but its entries are
   * append-only by their own rule (`checkNoticesChange`), which no flag lifts.
   */
  readonly notices?: true;
};

export const GROUPS: readonly Group[] = [
  {
    id: "play-api-document",
    kind: "file",
    destination: "src/schemas/play.v1.openapi.yaml",
    sourceName: "play/v1 OpenAPI document",
    vectors: false,
  },
  {
    id: "verify-api-document",
    kind: "file",
    destination: "src/schemas/verify.v1.openapi.yaml",
    sourceName: "verify/v1 OpenAPI document",
    vectors: false,
  },
  {
    id: "snapshot-schema",
    kind: "file",
    destination: "src/schemas/se.snapshot.v1.schema.json",
    sourceName: "se.snapshot/1 schema",
    vectors: false,
  },
  {
    id: "snapshot-vectors-valid",
    kind: "directory",
    destination: "src/vectors/snapshot/valid",
    sourceName: "se.snapshot/1 vectors/valid",
    vectors: true,
  },
  {
    id: "snapshot-vectors-invalid",
    kind: "directory",
    destination: "src/vectors/snapshot/invalid",
    sourceName: "se.snapshot/1 vectors/invalid",
    vectors: true,
  },
  {
    id: "snapshot-vectors-signature",
    kind: "directory",
    destination: "src/vectors/snapshot/signature",
    sourceName: "se.snapshot/1 vectors/signature",
    vectors: true,
  },
  {
    id: "snapshot-vectors-typed-data",
    kind: "directory",
    destination: "src/vectors/snapshot/typed-data",
    sourceName: "se.snapshot/1 vectors/typed-data",
    vectors: true,
  },
  {
    id: "snapshot-vectors-signed-action",
    kind: "directory",
    destination: "src/vectors/snapshot/signed-action",
    sourceName: "se.snapshot/1 vectors/signed-action",
    vectors: true,
  },
  {
    id: "signing-vectors",
    kind: "file",
    destination: "src/vectors/signing.json",
    sourceName: "test/vectors/signing.json",
    vectors: true,
  },
  // The SuperEngine fairness kernel, kernelVersion 1: its public vector sets,
  // each recorded under its set id (the file's own `set` field).
  {
    id: "kernel-vectors-seed",
    kind: "file",
    destination: "src/vectors/kernel/v1/seed.json",
    sourceName: "kernel/public/v1/seed",
    vectors: true,
  },
  {
    id: "kernel-vectors-steps-derive",
    kind: "file",
    destination: "src/vectors/kernel/v1/steps-derive.json",
    sourceName: "kernel/public/v1/steps-derive",
    vectors: true,
  },
  {
    id: "kernel-vectors-derive",
    kind: "file",
    destination: "src/vectors/kernel/v1/derive.json",
    sourceName: "kernel/public/v1/derive",
    vectors: true,
  },
  {
    id: "kernel-vectors-shuffle-draw",
    kind: "file",
    destination: "src/vectors/kernel/v1/shuffle-draw.json",
    sourceName: "kernel/public/v1/shuffle-draw",
    vectors: true,
  },
  {
    id: "kernel-vectors-round-secret-hash",
    kind: "file",
    destination: "src/vectors/kernel/v1/round-secret-hash.json",
    sourceName: "kernel/public/v1/round-secret-hash",
    vectors: true,
  },
  {
    id: "kernel-vectors-coin-flip-payout",
    kind: "file",
    destination: "src/vectors/kernel/v1/coin-flip-payout.json",
    sourceName: "kernel/public/v1/coin-flip-payout",
    vectors: true,
  },
  {
    id: "kernel-vectors-weighted-draw",
    kind: "file",
    destination: "src/vectors/kernel/v1/weighted-draw.json",
    sourceName: "kernel/public/v1/weighted-draw",
    vectors: true,
  },
  {
    id: "kernel-vectors-book-draw",
    kind: "file",
    destination: "src/vectors/kernel/v1/book-draw.json",
    sourceName: "kernel/public/v1/book-draw",
    vectors: true,
  },
  {
    id: "kernel-vectors-book-table-commitment",
    kind: "file",
    destination: "src/vectors/kernel/v1/book-table-commitment.json",
    sourceName: "kernel/public/v1/book-table-commitment",
    vectors: true,
  },
  {
    id: "kernel-vectors-book-seed",
    kind: "file",
    destination: "src/vectors/kernel/v1/book-seed.json",
    sourceName: "kernel/public/v1/book-seed",
    vectors: true,
  },
  {
    id: "kernel-vectors-steps-payout",
    kind: "file",
    destination: "src/vectors/kernel/v1/steps-payout.json",
    sourceName: "kernel/public/v1/steps-payout",
    vectors: true,
  },
  // The recorded verify bodies `verify/v1/<case>`: one file per case, each
  // recorded under its manifest name, test-only like a vector.
  {
    id: "verify-body-steps-cancel",
    kind: "file",
    destination: "src/vectors/verify/v1/steps-cancel.json",
    sourceName: "verify/v1/steps-cancel",
    vectors: true,
  },
  {
    id: "verify-body-steps-cash-out",
    kind: "file",
    destination: "src/vectors/verify/v1/steps-cash-out.json",
    sourceName: "verify/v1/steps-cash-out",
    vectors: true,
  },
  {
    id: "verify-body-steps-expired",
    kind: "file",
    destination: "src/vectors/verify/v1/steps-expired.json",
    sourceName: "verify/v1/steps-expired",
    vectors: true,
  },
  {
    id: "verify-body-steps-full-depth-win",
    kind: "file",
    destination: "src/vectors/verify/v1/steps-full-depth-win.json",
    sourceName: "verify/v1/steps-full-depth-win",
    vectors: true,
  },
  {
    id: "verify-body-steps-loss",
    kind: "file",
    destination: "src/vectors/verify/v1/steps-loss.json",
    sourceName: "verify/v1/steps-loss",
    vectors: true,
  },
  // The Solana entropy reads `entropy/v1/solana`: one file per case, each
  // recorded under its manifest name.
  {
    id: "entropy-vectors-solana-produced-slot",
    kind: "file",
    destination: "src/vectors/entropy/v1/solana/produced-slot.json",
    sourceName: "entropy/v1/solana/produced-slot",
    vectors: true,
  },
  {
    id: "entropy-vectors-solana-skipped-slot",
    kind: "file",
    destination: "src/vectors/entropy/v1/solana/skipped-slot.json",
    sourceName: "entropy/v1/solana/skipped-slot",
    vectors: true,
  },
  {
    id: "entropy-vectors-solana-skipped-slots-long-term-storage",
    kind: "file",
    destination:
      "src/vectors/entropy/v1/solana/skipped-slots-long-term-storage.json",
    sourceName: "entropy/v1/solana/skipped-slots-long-term-storage",
    vectors: true,
  },
  {
    id: "entropy-vectors-solana-skipped-slot-ledger-gap",
    kind: "file",
    destination: "src/vectors/entropy/v1/solana/skipped-slot-ledger-gap.json",
    sourceName: "entropy/v1/solana/skipped-slot-ledger-gap",
    vectors: true,
  },
  // The key-delegation contract `key-delegation/v1`: its notices (a runtime
  // file, read through `contracts`' runtime entry) and their vectors.
  {
    id: "key-delegation-notices",
    kind: "file",
    destination: "src/schemas/key-delegation/v1/notices.json",
    sourceName: "key-delegation/v1 notices",
    vectors: false,
    notices: true,
  },
  {
    id: "key-delegation-vectors",
    kind: "file",
    destination: "src/vectors/key-delegation/v1/vectors.json",
    sourceName: "key-delegation/v1 vectors",
    vectors: true,
  },
  // The signed start `player-start/v1`: the `PlayerStart` vectors and the
  // engine's `StartIssued` and `StartReceived` receipt vectors.
  {
    id: "player-start-vectors",
    kind: "file",
    destination: "src/vectors/player-start/v1/vectors.json",
    sourceName: "player-start/v1 vectors",
    vectors: true,
  },
  {
    id: "player-start-receipt-vectors",
    kind: "file",
    destination: "src/vectors/player-start/v1/start-receipts.json",
    sourceName: "player-start/v1 receipt vectors",
    vectors: true,
  },
  ...SEEDED_START_GROUPS,
];
