import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { catalogSource } from "./contracts-catalog.ts";

const withEntropy = (run: (packageDir: string) => void): void => {
  const packageDir = mkdtempSync(join(tmpdir(), "contracts-catalog-entropy-"));
  try {
    const vectors = join(packageDir, "src", "vectors");
    for (const [folder, file] of [
      ["snapshot/valid", "a.json"],
      ["snapshot/invalid", "b.json"],
      ["snapshot/signature", "c.json"],
      ["snapshot/typed-data", "d.json"],
      ["snapshot/signed-action", "e.json"],
      ["kernel/v1", "f.json"],
      ["entropy/v1/solana", "g-h.json"],
      ["verify/v1", "i-j.json"],
      ["player-start/v1", "k-l.json"],
      ["player-start/v2", "n-o.json"],
      ["snapshot-v2/valid", "p.json"],
      ["snapshot-v2/invalid", "q.json"],
      ["round-commitment/v1", "r.json"],
    ] as const) {
      mkdirSync(join(vectors, folder), { recursive: true });
      writeFileSync(join(vectors, folder, file), "{}\n");
    }
    writeFileSync(join(vectors, "signing.json"), "{}\n");
    mkdirSync(join(vectors, "key-delegation", "v1"), { recursive: true });
    writeFileSync(
      join(vectors, "key-delegation", "v1", "vectors.json"),
      "{}\n",
    );
    run(packageDir);
  } finally {
    rmSync(packageDir, { recursive: true, force: true });
  }
};

describe("catalogSource, the Solana entropy reads", () => {
  it("exports the entropy/v1/solana/ folder as entropyVectors.solana, apart from the other vectors", () => {
    withEntropy(packageDir => {
      const source = catalogSource(packageDir);
      expect(source).toContain(
        'import vector6 from "./entropy/v1/solana/g-h.json" with { type: "json" };',
      );
      expect(source).toContain(
        'export const entropyVectors: EntropyVectors = {\n  solana: {\n    "g-h": vector6,\n  },\n};',
      );
      expect(source).toContain("  readonly solana: VectorSet;");
      const kernel = /export const kernelVectors[^;]*;/u.exec(source)?.[0];
      expect(kernel).toBeDefined();
      expect(kernel).not.toContain("vector6");
    });
  });

  it("exports the verify/v1/ folder as verifyBodies.v1, apart from the other vectors", () => {
    withEntropy(packageDir => {
      const source = catalogSource(packageDir);
      expect(source).toContain(
        'import vector7 from "./verify/v1/i-j.json" with { type: "json" };',
      );
      expect(source).toContain(
        'export const verifyBodies: VerifyBodies = {\n  v1: {\n    "i-j": vector7,\n  },\n};',
      );
      expect(source).toContain("  readonly v1: VectorSet;");
    });
  });

  it("exports the player-start/v1/ folder as playerStartVectors.v1, apart from the other vectors", () => {
    withEntropy(packageDir => {
      const source = catalogSource(packageDir);
      expect(source).toContain(
        'import vector8 from "./player-start/v1/k-l.json" with { type: "json" };',
      );
      expect(source).toContain(
        'export const playerStartVectors: PlayerStartVectors = {\n  v1: {\n    "k-l": vector8,\n  },\n  v2: {\n    "n-o": vector9,\n  },\n};',
      );
      const verify = /export const verifyBodies[^;]*;/u.exec(source)?.[0];
      expect(verify).toBeDefined();
      expect(verify).not.toContain("vector8");
    });
  });
});

describe("catalogSource, the player-seeded start", () => {
  it("exports se.snapshot/2 and round-commitment/v1 apart from version 1", () => {
    withEntropy(packageDir => {
      const source = catalogSource(packageDir);
      expect(source).toContain(
        'export const snapshotV2Vectors: SnapshotV2Vectors = {\n  valid: {\n    "p": vector10,\n  },\n  invalid: {\n    "q": vector11,\n  },\n};',
      );
      expect(source).toContain(
        'export const roundCommitmentVectors: RoundCommitmentVectors = {\n  v1: {\n    "r": vector12,\n  },\n};',
      );
    });
  });
});

describe("catalogSource, the key-delegation vectors", () => {
  it("exports the key-delegation/v1 vectors file as keyDelegationVectors.v1, of unknown shape", () => {
    withEntropy(packageDir => {
      const source = catalogSource(packageDir);
      expect(source).toContain(
        'import keyDelegationV1 from "./key-delegation/v1/vectors.json" with { type: "json" };',
      );
      expect(source).toContain(
        "export const keyDelegationVectors: KeyDelegationVectors = { v1: keyDelegationV1 };",
      );
      expect(source).toContain(
        "export type KeyDelegationVectors = {\n  /** The key-delegation contract `key-delegation/v1`: its vectors file. */\n  readonly v1: unknown;\n};",
      );
    });
  });
});
