// V-14, V-25, V-26, and VT-22 (specs/verify-page.md): the verify page's
// stylesheet holds both schemes' tokens, the two face stacks, a 3 px focus ring,
// reduced motion, rem sizes, control sizes and borders, and the print rule. The
// real zoom, contrast, and print scans run in the browser suite.

import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { readText } from "./workspace.ts";

const css = readText(
  join(import.meta.dirname, ".."),
  "apps/verify/src/styles.css",
);

const TOKENS: readonly (readonly [string, string, string])[] = [
  ["bg", "#f3f5f7", "#101318"],
  ["card", "#ffffff", "#161a20"],
  ["fg", "#14181e", "#f5f7fa"],
  ["muted", "#4b5563", "#98a3b3"],
  ["line", "#d5dae1", "#2f3742"],
  ["chip", "#eef1f4", "#222831"],
  ["proof", "#0b6e55", "#7fe6c7"],
  ["proof-bg", "#e6f4ef", "#0f2a24"],
  ["warn", "#8a5a12", "#f5c77f"],
  ["warn-bg", "#fbf1e1", "#2b2418"],
  ["warn-line", "#e3b971", "#5a4320"],
  ["act", "#14181e", "#f5f7fa"],
  ["on-act", "#ffffff", "#101318"],
  ["focus", "#14181e", "#f5f7fa"],
];

/** The declarations of the first rule whose selector list is `selector`. */
const rule = (selector: string): string => {
  const escaped = selector
    .replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&")
    .replaceAll(", ", ",\\s*");
  const found = new RegExp(`(?:^|[};/])\\s*${escaped}\\s*\\{([^}]*)\\}`, "u");
  return found.exec(css)?.[1] ?? "";
};

const [light = "", dark = ""] = css.split("prefers-color-scheme: dark");

describe("the verify page's stylesheet (V-14, V-25, V-26)", () => {
  it.each(TOKENS)("has --vp-%s in both schemes", (name, day, night) => {
    expect(light).toContain(`--vp-${name}: ${day};`);
    expect(dark).toContain(`--vp-${name}: ${night};`);
  });

  it("follows the system's scheme", () => {
    expect(css).toContain("color-scheme: light dark;");
    expect(css).toContain("@media screen and (prefers-color-scheme: dark)");
  });

  it("keeps the dark tokens off paper", () => {
    expect(css.match(/@media[^{]*prefers-color-scheme[^{]*/gu)).toEqual([
      "@media screen and (prefers-color-scheme: dark) ",
    ]);
  });

  it("uses installed faces only", () => {
    expect(css).toContain(
      '--ds-font: "Bahnschrift", "DIN Alternate", system-ui, sans-serif;',
    );
    expect(css).toContain(
      '--ds-mono: ui-monospace, "SF Mono", menlo, consolas, monospace;',
    );
    expect(css).not.toMatch(/--vp-(?:font|mono)/u);
    expect(css).not.toContain("@font-face");
  });

  it("stops every animation but the busy spinner under reduced motion", () => {
    const [moving = "", reduced = ""] = css.split(
      "@media (prefers-reduced-motion: reduce)",
    );
    expect(reduced).toMatch(
      /^\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{\s*animation: none;\s*transition: none;/u,
    );
    // Only the spinner animates; its class outranks the * rule, so it keeps turning.
    expect(
      [...moving.matchAll(/([^{}]+)\{[^{}]*\banimation:/gu)].map(
        ([, selector]) => selector?.trim(),
      ),
    ).toEqual([".vp-mark .vp-icon--progress"]);
    expect(reduced).not.toContain("vp-icon--progress");
  });

  it("shows a 3 px focus ring at a 2 px offset, and removes no outline", () => {
    expect(rule(":focus-visible")).toContain(
      "outline: 0.1875rem solid var(--vp-focus);",
    );
    expect(rule(":focus-visible")).toContain("outline-offset: 0.125rem;");
    expect(css).not.toMatch(/outline: (?:none|0);/u);
  });

  it("sizes in rem, apart from the visually-hidden helper", () => {
    const rules = css
      .split("}")
      .filter(block => !block.includes("vp-visually-hidden"));
    expect(rules.filter(block => /\d+px/u.test(block))).toEqual([]);
  });

  // --ds-control-h is 2.75rem (the shared block's own test pins it).
  it.each([
    [".vp-button", "var(--ds-control-h)"],
    [".vp-input", "var(--ds-control-h)"],
    [".vp-check__row", "3rem"],
    [".vp-copy", "1.5rem"],
  ])("makes %s at least %s tall", (selector, size) => {
    expect(rule(selector)).toContain(`min-height: ${size};`);
  });

  it.each([
    [".vp-button", "var(--ds-control-h)"],
    [".vp-copy", "1.5rem"],
  ])("makes %s at least %s wide", (selector, size) => {
    expect(rule(selector)).toContain(`min-width: ${size};`);
  });

  it("makes Copy a hairline-bordered button that never wraps into the value", () => {
    const copy = rule(".vp-copy");
    expect(copy).toContain("border: var(--ds-hairline) solid var(--vp-line);");
    expect(copy).toContain("border-radius: var(--ds-radius-sm);");
    expect(copy).toContain("white-space: nowrap;");
    expect(copy).not.toContain("underline");
    expect(rule(".vp-value")).toContain(
      "grid-template-columns: minmax(0, 1fr) auto;",
    );
  });

  it("borders the input and the secondary button with muted", () => {
    expect(rule(".vp-input")).toContain("solid var(--vp-muted);");
    expect(rule(".vp-button")).toContain("solid var(--vp-muted);");
  });

  it("shows every check's panel in print", () => {
    expect(css).toMatch(
      /@media print\s*\{\s*\.vp-panel\[hidden\]\s*\{\s*display: block;/u,
    );
  });

  it("gives every row of an opened check one label column", () => {
    expect(rule(".vp-panel .vp-row")).toContain(
      "grid-template-columns: 7.5rem minmax(0, 1fr);",
    );
    expect(css).not.toContain(".vp-comparison .vp-row");
  });

  it("draws a qualified match neutral, and only a failure in amber (V-28)", () => {
    const card = rule(".vp-verdict--qualified.vp-card");
    expect(card).toContain("border: var(--ds-hairline) solid var(--vp-line);");
    expect(css).not.toMatch(/vp-verdict--qualified[^{]*\{[^}]*--vp-warn/u);
    expect(css).not.toMatch(/vp-verdict--qualified[^{]*\.vp-icon/u);
    const bad = rule(".vp-verdict.vp-verdict--bad");
    expect(bad).toContain("border: 0.125rem solid var(--vp-warn);");
    expect(bad).toContain("background: var(--vp-warn-bg);");
  });

  it("loads nothing", () => {
    expect(css).not.toMatch(/url\(|data:|@import/u);
  });
});
