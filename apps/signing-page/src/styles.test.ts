// @vitest-environment node
// T-90, the stylesheet (specs/signing-page/the-look.md, SP-16 to SP-23).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const stylesheet = readFileSync(
  join(import.meta.dirname, "styles.css"),
  "utf8",
).replaceAll(/\/\*[\s\S]*?\*\//gu, "");

const REDUCED = "@media (prefers-reduced-motion: reduce)";
const [moving = "", reduced = ""] = stylesheet.split(REDUCED);

type Rule = { readonly selectors: readonly string[]; readonly body: string };

const rulesOf = (css: string): readonly Rule[] =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].map(match => ({
    selectors: (match[1] ?? "").split(",").map(selector => selector.trim()),
    body: match[2] ?? "",
  }));

const declarationsFor = (selector: string): string =>
  rulesOf(moving)
    .filter(rule => rule.selectors.includes(selector))
    .map(rule => rule.body)
    .join("\n");

const TOKENS = {
  "--sp-page": "#0c0f13",
  "--sp-raised": "#1c2128",
  "--sp-chip": "#252c35",
  "--sp-line": "#2f3742",
  "--sp-fg": "#f5f7fa",
  "--sp-muted": "#98a3b3",
  "--sp-amber": "#f5c77f",
  "--sp-amber-bg": "#2b2418",
  "--sp-amber-line": "#5a4320",
} as const;

type Token = keyof typeof TOKENS;

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(at => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.039_28
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: Token, b: Token): number => {
  const [high = 0, low = 0] = [
    luminance(TOKENS[a]),
    luminance(TOKENS[b]),
  ].toSorted((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

describe("the theme (SP-16)", () => {
  it("is one dark theme with exactly the section's tokens", () => {
    expect(stylesheet).toContain("color-scheme: dark;");
    expect(stylesheet).not.toContain("prefers-color-scheme");
    const declared = Object.fromEntries(
      [...stylesheet.matchAll(/(--sp-[\w-]+):\s*(#[0-9a-f]{6});/gu)].map(
        match => [match[1], match[2]],
      ),
    );
    expect(declared).toEqual(TOKENS);
    expect(stylesheet).not.toContain("--sp-font");
  });

  it.each<[Token, Token]>([
    ["--sp-fg", "--sp-page"],
    ["--sp-fg", "--sp-raised"],
    ["--sp-fg", "--sp-chip"],
    ["--sp-muted", "--sp-page"],
    ["--sp-muted", "--sp-raised"],
    ["--sp-muted", "--sp-chip"],
    ["--sp-amber", "--sp-amber-bg"],
  ])("keeps %s on %s at 4.5:1", (text, ground) => {
    expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps a wallet row's muted edge at 3:1 on the page and the row", () => {
    expect(declarationsFor(".sp-wallet")).toContain(
      "border: var(--ds-hairline) solid var(--sp-muted);",
    );
    for (const ground of ["--sp-page", "--sp-raised"] as const) {
      expect(contrast("--sp-muted", ground)).toBeGreaterThanOrEqual(3);
    }
  });

  it("uses the Wrapper's installed faces and ships none", () => {
    expect(stylesheet).toContain(
      '--ds-font: "Bahnschrift", "DIN Alternate", system-ui, sans-serif;',
    );
    expect(declarationsFor("body")).toContain("font-family: var(--ds-font);");
    expect(stylesheet).not.toContain("@font-face");
  });

  it("sizes in rem", () => {
    expect(stylesheet).not.toMatch(/\d(?:px|pt)\b/u);
  });
});

describe("what the look may use (SP-23)", () => {
  it.each([
    "url(",
    "data:",
    "@import",
    "backdrop-filter",
    "transition",
    "text-transform",
    "hyphens",
    "line-clamp",
  ])("never uses %s", text => {
    expect(stylesheet).not.toContain(text);
  });
});

describe("the controls (SP-19)", () => {
  it("makes a wallet row at least 3rem tall", () => {
    expect(declarationsFor(".sp-wallet")).toContain("min-height: 3rem;");
  });

  it.each([".sp-wallet:focus-visible", ".sp-heading:focus-visible"])(
    "rings %s in fg, 3 px with a 2 px offset",
    selector => {
      expect(declarationsFor(selector)).toContain(
        "outline: 0.1875rem solid var(--sp-fg);",
      );
      expect(declarationsFor(selector)).toContain("outline-offset: 0.125rem;");
    },
  );

  it("never removes a focus ring", () => {
    expect(stylesheet).not.toMatch(/outline:\s*(?:none|0)\s*;/u);
  });

  it("keeps the notice's whitespace and the chevron out of every name", () => {
    expect(declarationsFor(".sp-notice")).toContain("white-space: pre-wrap;");
    // A quiet inset panel, never a side stripe (SP-19); fg on chip is held above.
    expect(declarationsFor(".sp-notice")).toContain(
      "background: var(--sp-chip);",
    );
    expect(declarationsFor(".sp-notice")).not.toMatch(
      /border-(?:left|inline)/u,
    );
    expect(declarationsFor(".sp-wallet::after")).toContain(
      'content: "\\203A" / "";',
    );
  });
});

describe("motion (SP-21)", () => {
  const animated = rulesOf(moving.replaceAll(/@keyframes[\s\S]*?\}\s*\}/gu, ""))
    .filter(rule => /\banimation:/u.test(rule.body))
    .flatMap(rule => rule.selectors);

  it("has two animations and no other: the state fade and the spinner", () => {
    expect(
      [...stylesheet.matchAll(/@keyframes ([\w-]+)/gu)].map(match => match[1]),
    ).toEqual(["sp-fade", "sp-spin"]);
    expect(animated).toEqual([".sp-page--enter", ".sp-spinner"]);
    expect(declarationsFor(".sp-page--enter")).toContain(
      "animation: sp-fade 0.2s ease-out;",
    );
    expect(declarationsFor(".sp-spinner")).toContain(
      "animation: sp-spin 0.8s linear infinite;",
    );
  });

  it("stops every animated selector but the busy spinner under reduced motion, with no bare * rule", () => {
    const [stop, ...rest] = rulesOf(reduced);
    expect(rest).toEqual([]);
    expect(stop?.selectors).toEqual(
      animated.filter(selector => selector !== ".sp-spinner"),
    );
    expect(stop?.body).toContain("animation: none;");
    expect(rulesOf(reduced).flatMap(rule => rule.selectors)).not.toContain("*");
  });
});

describe("the press feedback (W-47)", () => {
  it("sinks a wallet row a little while it is held, and has no transition to ease it", () => {
    expect(declarationsFor(".sp-wallet:active:not(:disabled)")).toContain(
      "transform: scale(0.985);",
    );
    expect(declarationsFor(".sp-wallet:active:not(:disabled)")).not.toContain(
      "transition",
    );
  });
});
