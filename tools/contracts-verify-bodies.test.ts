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
import {
  VERIFY_BODY_CASES,
  VERIFY_BODY_PATHS,
  verifyBodyPath,
} from "./fixtures/contracts-verify-bodies.ts";

let packageDir: string;

beforeEach(() => {
  packageDir = mkdtempSync(join(tmpdir(), "contracts-verify-bodies-"));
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

describe("the recorded verify bodies in the sync", () => {
  it("records each file under its manifest name, one group each", () => {
    syncInto(memorySource());
    const entries = readLock(packageDir).entries.filter(e =>
      e.path.startsWith("src/vectors/verify/"),
    );
    expect(entries.map(e => [e.path, e.sourceName])).toEqual(
      VERIFY_BODY_CASES.map(name => [
        verifyBodyPath(name),
        `verify/v1/${name}`,
      ]),
    );
    expect(entries.map(e => e.path)).toEqual(VERIFY_BODY_PATHS);
    expect(verifyLock(packageDir)).toEqual([]);
  });

  it("refuses to change one, as a vector", () => {
    syncInto(memorySource());
    const changed = memorySource();
    changed.files.set("b/steps-loss.json", '{"b":99}\n');
    expect(() => {
      syncInto(changed);
    }).toThrow(/steps-loss\.json: vector files are append-only/u);
  });
});
