import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { applySync, planSync, readLock, verifyLock } from "./contracts-lock.ts";
import { lockedFilesIn } from "./contracts-notices.ts";
import {
  type MemorySource,
  memorySource,
  SOURCES,
} from "./fixtures/contracts-memory-source.ts";

let packageDir: string;

beforeEach(() => {
  packageDir = mkdtempSync(join(tmpdir(), "contracts-player-start-"));
});

afterEach(() => {
  rmSync(packageDir, { recursive: true, force: true });
});

const syncInto = (source: MemorySource): void => {
  applySync(
    packageDir,
    planSync(
      SOURCES,
      readLock(packageDir).entries,
      source.reader,
      { allowVectorChange: false },
      lockedFilesIn(packageDir),
    ),
  );
};

describe("the player-start/v1 vectors in the sync", () => {
  it("records every file under the manifest's names", () => {
    syncInto(memorySource());
    expect(
      readLock(packageDir)
        .entries.filter(e => e.path.startsWith("src/vectors/player-start/"))
        .map(e => [e.path, e.sourceName]),
    ).toEqual([
      [
        "src/vectors/player-start/v1/start-receipts.json",
        "player-start/v1 receipt vectors",
      ],
      ["src/vectors/player-start/v1/vectors.json", "player-start/v1 vectors"],
      [
        "src/vectors/player-start/v2/start-receipts.json",
        "player-start/v2 receipt vectors",
      ],
      ["src/vectors/player-start/v2/vectors.json", "player-start/v2 vectors"],
    ]);
    expect(verifyLock(packageDir)).toEqual([]);
  });

  it.each(["t/vectors.json", "t/start-receipts.json"])(
    "refuses to change %s, as a vector",
    path => {
      syncInto(memorySource());
      const changed = memorySource();
      changed.files.set(path, '{"t":99}\n');
      expect(() => {
        syncInto(changed);
      }).toThrow(/vector files are append-only/u);
    },
  );
});
