import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { installStub, requirePrivateDirectory } from "./fixtures/stub-bin.ts";

// The store of stubs (tools/fixtures/stub-bin.ts): one executable file per
// distinct body, kept across runs, that every test's directory links to, so
// the OS assesses a stub once (#192) and no test can change it.

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});
const directory = (): string => {
  const made = mkdtempSync(join(tmpdir(), "se-client-kit-stub-bin-"));
  directories.push(made);
  return made;
};

const ONE = "#!/bin/sh\necho one\n";
const OTHER = "#!/bin/sh\necho other\n";

describe("installStub", () => {
  it("links one read-only file for a body, under any name, and runs it from the link", () => {
    const [first, second] = [directory(), directory()];
    installStub(first, "gh", ONE);
    installStub(second, "git", ONE);
    const stat = statSync(join(first, "gh"));
    expect(statSync(join(second, "git")).ino).toBe(stat.ino);
    expect(stat.mode & 0o777).toBe(0o555);
    expect(execFileSync(join(first, "gh"), { encoding: "utf8" })).toBe("one\n");
  });

  it("makes another file for another body", () => {
    const [first, second] = [directory(), directory()];
    installStub(first, "gh", ONE);
    installStub(second, "gh", OTHER);
    expect(statSync(join(second, "gh")).ino).not.toBe(
      statSync(join(first, "gh")).ino,
    );
    expect(execFileSync(join(second, "gh"), { encoding: "utf8" })).toBe(
      "other\n",
    );
  });

  it("refuses a store directory open to group or others, and takes a private one", () => {
    const store = join(directory(), "store");
    requirePrivateDirectory(store);
    expect(statSync(store).mode & 0o777).toBe(0o700);
    for (const mode of [0o770, 0o707, 0o777, 0o750]) {
      chmodSync(store, mode);
      expect(() => {
        requirePrivateDirectory(store);
      }).toThrow("is open to group or others");
    }
    chmodSync(store, 0o700);
    expect(() => {
      requirePrivateDirectory(store);
    }).not.toThrow();
  });
});
