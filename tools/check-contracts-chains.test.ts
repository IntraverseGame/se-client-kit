import { describe, expect, it } from "vitest";

import { findIllegalChains } from "./check-contracts-chains.ts";

const ENTRY = 'import { v } from "@intraverse/se-client-contracts/testing";\n';
const files = (entries: Record<string, string>): ReadonlyMap<string, string> =>
  new Map(Object.entries(entries));

describe("contracts test-only entry, transitive", () => {
  it("fails a production file that reaches the entry through a fixture", () => {
    expect(
      findIllegalChains(
        files({
          "apps/wrapper/src/main.ts": 'import { v } from "./fixtures/v.ts";\n',
          "apps/wrapper/src/fixtures/v.ts": ENTRY,
        }),
      ),
    ).toEqual([["apps/wrapper/src/main.ts", "apps/wrapper/src/fixtures/v.ts"]]);
  });

  it("follows a longer chain, a .js specifier, and a dynamic import", () => {
    expect(
      findIllegalChains(
        files({
          "apps/a/src/a.ts": 'export * from "./b.js";\n',
          "apps/a/src/b.ts": 'const m = await import("./c");\n',
          "apps/a/src/c.ts": 'import "../fixtures/v.ts";\n',
          "apps/a/fixtures/v.ts": ENTRY,
        }),
      ),
    ).toContainEqual([
      "apps/a/src/a.ts",
      "apps/a/src/b.ts",
      "apps/a/src/c.ts",
      "apps/a/fixtures/v.ts",
    ]);
  });

  it("passes the same chain from a test file or the dev page", () => {
    expect(
      findIllegalChains(
        files({
          "apps/wrapper/src/x.test.ts": 'import "./fixtures/v.ts";\n',
          "apps/wrapper/dev/gallery.ts": 'import "../src/fixtures/v.ts";\n',
          "apps/wrapper/src/fixtures/v.ts": ENTRY,
        }),
      ),
    ).toEqual([]);
  });

  it("terminates on a cycle", () => {
    expect(
      findIllegalChains(
        files({
          "apps/a/src/a.ts": 'import "./b.ts";\n',
          "apps/a/src/b.ts": 'import "./a.ts";\n',
        }),
      ),
    ).toEqual([]);
  });
});
