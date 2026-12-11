// The design tokens (specs/client-kit/the-design-tokens.md): the Wrapper, the
// verify page, and the signing page hold one shared block of scale tokens,
// byte for byte, and every colour token they define is a palette colour.

import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { readText } from "./workspace.ts";

const ROOT = join(import.meta.dirname, "..");
const SHEETS = [
  "apps/wrapper/src/styles.css",
  "apps/verify/src/styles.css",
  "apps/signing-page/src/styles.css",
] as const;

const PALETTE = new Set([
  "#0c0f13",
  "#101318",
  "#14181e",
  "#161a20",
  "#1a1f26",
  "#1c2128",
  "#222831",
  "#252c35",
  "#2b333d",
  "#2f3742",
  "#4b5563",
  "#98a3b3",
  "#b4bfcc",
  "#d5dae1",
  "#eef1f4",
  "#f3f5f7",
  "#f5f7fa",
  "#ffffff",
  "#0f2a24",
  "#0b6e55",
  "#57d9b3",
  "#7fe6c7",
  "#e6f4ef",
  "#2b2418",
  "#5a4320",
  "#8a5a12",
  "#f0b35b",
  "#e3b971",
  "#f5c77f",
  "#fbf1e1",
  "#ff968e",
]);

const START = "/* ds:shared-tokens:start */";
const END = "/* ds:shared-tokens:end */";

const sheet = (path: string): string => readText(ROOT, path);

const sharedBlock = (css: string): string | undefined => {
  const start = css.indexOf(START);
  const end = css.indexOf(END);
  return start === -1 || end < start ? undefined : css.slice(start, end);
};

/** The `#rrggbb` values of the custom properties of every `:root` block. */
const rootColours = (css: string): string[] =>
  [...css.matchAll(/:root\s*\{([^}]*)\}/gu)].flatMap(([, body = ""]) =>
    [...body.matchAll(/--[\w-]+:\s*(#[0-9a-f]{6})\s*;/giu)].map(
      ([, hex = ""]) => hex.toLowerCase(),
    ),
  );

describe("the design tokens", () => {
  it("holds one shared block, the same in every app", () => {
    const blocks = SHEETS.map(path => sharedBlock(sheet(path)));
    expect(blocks).not.toContain(undefined);
    expect(new Set(blocks).size).toBe(1);
  });

  it("the shared block is the spec's", () => {
    const spec = sheet("specs/client-kit/the-design-tokens.md");
    expect(spec).toContain(sharedBlock(sheet(SHEETS[0])));
  });

  it("every app's colour tokens are palette colours", () => {
    for (const path of SHEETS) {
      const off = rootColours(sheet(path)).filter(hex => !PALETTE.has(hex));
      expect({ path, off }).toEqual({ path, off: [] });
    }
  });

  it("the palette is the spec's", () => {
    const spec = sheet("specs/client-kit/the-design-tokens.md");
    const listed = new Set(
      [...spec.matchAll(/\|\s*`(#[0-9a-f]{6})`\s*\|/gu)].map(
        ([, hex = ""]) => hex,
      ),
    );
    expect(listed).toEqual(PALETTE);
  });
});
