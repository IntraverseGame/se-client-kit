// T-27 and T-70, the stylesheet half (W-57, RFC-010): from 40rem to 50rem the
// busy start control keeps room for its spinner, with autoplay or without, and
// the autoplay chip is as wide as its count. From 50rem to 62rem the segment
// narrows beside the Turbo switch, so the row fits a floating bar at 50rem
// beside a 15 px scroll bar gutter. The browser rows (T-27, T-70) check the
// layout.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const stylesheet = readFileSync(`${import.meta.dirname}/styles.css`, "utf8");
const band = stylesheet.indexOf("@media (40rem <= width < 50rem) {");
// The band's block alone, so each rule below is read from it.
const block = stylesheet.slice(band, stylesheet.indexOf("\n}\n", band));

/** `text` as a literal in a regular expression. */
const literal = (text: string): string =>
  text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);

/** The declarations of the band's rule for `selector` in the bar. */
const declarations = (selector: string): string => {
  const pattern = new RegExp(
    String.raw`\.se-bar\s+${literal(selector)} \{([^}]*)\}`,
    "u",
  );
  const found = pattern.exec(block);
  expect(found).not.toBeNull();
  return String(found?.[1]);
};

describe("the start slot with autoplay from 40rem to 50rem (W-57, RFC-010)", () => {
  it("has the band in the stylesheet", () => {
    expect(band).toBeGreaterThan(-1);
  });

  it("keeps 1.5rem for the spinner while busy, with autoplay or without, the spinner 0.5rem from the end", () => {
    expect(declarations('.se-start-slot .se-start[aria-busy="true"]')).toMatch(
      /padding-inline-end: var\(--ds-space-6\);/u,
    );
    expect(declarations(".se-spinner")).toMatch(/right: var\(--ds-space-2\);/u);
  });

  it("sets no width on the autoplay chip, so a count of three digits fits", () => {
    expect(block).not.toContain(".se-autoplay");
  });
});

describe("the start slot with autoplay from 50rem to 62rem (W-57, RFC-010)", () => {
  const wide = stylesheet.indexOf("@media (50rem <= width < 62rem) {");
  const wideBlock = stylesheet.slice(wide, stylesheet.indexOf("\n}\n", wide));

  it("narrows the autoplay segment to 2.75rem beside the Turbo switch, in the slot's width and the segment's alike", () => {
    expect(wide).toBeGreaterThan(-1);
    expect(wideBlock).toMatch(
      /\.se-bar \.se-start-slot:has\(\.se-turbo\) \{\s*--se-autoplay-w: 2\.75rem;/u,
    );
  });
});
