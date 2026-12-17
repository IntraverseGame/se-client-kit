import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { filesWithKeys, keysIn } from "./playground-keys.ts";

// The hosted playground's key guard (tools/playground-keys.ts): it finds a
// vector's private key in any spelling and names only the files that hold it.
// The key is a throwaway, made here, never a vector's.

const KEY = randomBytes(32).toString("hex");

describe("the hosted playground's key guard", () => {
  it("reads a private key at any depth, in either property spelling", () => {
    expect(
      keysIn({
        cases: [{ signer: { privateKey: `0x${KEY.toUpperCase()}` } }],
        private_key: KEY,
        address: "0x00",
      }),
    ).toEqual([KEY, KEY]);
  });

  it("names the files that hold a key, with or without 0x, in any case", () => {
    const files = new Map([
      ["assets/index.js", `const v={privateKey:"0x${KEY}"};`],
      ["assets/other.js", `x="${KEY.toUpperCase()}"`],
      ["playground/index.html", "<p>Test vectors, not real play.</p>"],
    ]);
    expect(filesWithKeys(new Set(keysIn({ privateKey: KEY })), files)).toEqual([
      "assets/index.js",
      "assets/other.js",
    ]);
  });

  it("passes a site with no key, and never returns the key", () => {
    const files = new Map([["assets/index.js", "const v={valid:{}};"]]);
    const leaks = filesWithKeys(new Set([KEY]), files);
    expect(leaks).toEqual([]);
    expect(
      JSON.stringify(filesWithKeys(new Set([KEY]), new Map([["a", KEY]]))),
    ).not.toContain(KEY);
  });
});
