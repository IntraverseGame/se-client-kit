// The pointer and the press feedback are universal (W-47): one rule for every
// control the player presses, not a list of classes, so a new control has them
// with no line of its own. At the stylesheet level, as reduced-motion.test.ts.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// Read with line feeds, as a checkout with CRLF endings has them.
const stylesheet = readFileSync(
  `${import.meta.dirname}/styles.css`,
  "utf8",
).replaceAll("\r\n", "\n");

/** The declarations of the first rule whose selector contains `selector`. */
const declarationsOf = (selector: string): string => {
  const at = stylesheet.indexOf(selector);
  if (at < 0) return "";
  const open = stylesheet.indexOf("{", at);
  return stylesheet.slice(open + 1, stylesheet.indexOf("}", open));
};

const CONTROLS = "button, a.se-link, summary";

describe("the pointer, for every control (W-47)", () => {
  it("shows the pointer over a button, a link styled as a control, and a summary", () => {
    expect(declarationsOf(`:where(${CONTROLS}) {`)).toContain(
      "cursor: pointer;",
    );
  });

  it("shows not-allowed over one that cannot act, disabled or aria-disabled", () => {
    const rule = `:where(${CONTROLS}):where(:disabled, [aria-disabled="true"])`;
    expect(stylesheet).toContain(rule);
    expect(declarationsOf(rule)).toContain("cursor: not-allowed;");
  });
});

describe("the press feedback, for every control (W-47)", () => {
  it("sinks a control while it is held, but never one that cannot act", () => {
    const rule = `:is(${CONTROLS}):active:not(:disabled, [aria-disabled="true"])`;
    expect(stylesheet).toContain(rule);
    expect(declarationsOf(rule)).toMatch(
      /transform: scale\(var\(--se-press, 0\.9\d*\)\);/u,
    );
  });

  it("is a small change, never below 0.9 of the control's size", () => {
    const sizes = [...stylesheet.matchAll(/--se-press: ([\d.]+);/gu)].map(
      match => Number(match[1]),
    );
    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.9);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1);
  });

  it("eases back over a short time", () => {
    expect(declarationsOf(`:where(${CONTROLS}, .se-start-group) {`)).toMatch(
      /transition: transform \d{2,3}ms ease-out;/u,
    );
  });

  it("sinks the start control with its group, and only when the start control itself is held and can act", () => {
    // However the formatter lays the selector out.
    expect(stylesheet).toMatch(
      /\.se-start-group:has\(\.se-start:active:not\(:disabled, \[aria-disabled="true"\]\)\) \{\s*transform: scale\(0\.97\);/u,
    );
    expect(declarationsOf(".se-start-group > .se-start")).toContain(
      "--se-press: 1;",
    );
  });

  it("leaves the autoplay segment, and the controls of its popover, a control of their own: they sink alone, never with the group, so a busy start control keeps its size while the stop is held", () => {
    // No rule sinks the group for the segment, and none resets its press.
    expect(stylesheet).not.toContain(":is(.se-start, .se-autoplay):active");
    expect(stylesheet).not.toMatch(
      /\.se-autoplay:active:not[^{]*\{\s*transform/u,
    );
    expect(stylesheet).not.toContain(".se-start-group > * {");
    expect(stylesheet).not.toMatch(/\.se-autoplay[^{}]*\{[^}]*--se-press: 1;/u);
  });

  it("drops the ease under reduced motion: the universal rule comes after it", () => {
    const rule = stylesheet.indexOf(`:where(${CONTROLS}, .se-start-group) {`);
    const reduced = stylesheet.indexOf(
      "@media (prefers-reduced-motion: reduce)",
    );
    expect(rule).toBeGreaterThan(-1);
    expect(reduced).toBeGreaterThan(rule);
    expect(stylesheet.slice(reduced)).toMatch(/\*,[\s\S]*?transition: none;/u);
  });
});
