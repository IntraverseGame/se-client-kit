import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { GROUPS } from "./contracts-groups.ts";
import { readLock, verifyLock } from "./contracts-lock.ts";

const committedPackage = join(
  import.meta.dirname,
  "..",
  "packages",
  "contracts",
);

describe("the committed package", () => {
  it("matches its lock file", () => {
    expect(verifyLock(committedPackage)).toEqual([]);
  });

  it("has lock entries for every group the sync manages", () => {
    const { entries } = readLock(committedPackage);
    const missing = GROUPS.filter(
      group =>
        // A file is its own destination; a directory holds the entry below it.
        !entries.some(entry =>
          `${entry.path}/`.startsWith(`${group.destination}/`),
        ),
    ).map(group => group.id);
    expect(missing).toEqual([]);
  });
});
