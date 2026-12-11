// T-91, the stylesheet (specs/wrapper/the-consent-look.md, W-91 to W-96): the
// consent dialog's and the menu's wallet entry's colours and contrast, the
// notice's whitespace and case, the arrival's two animations, and their still
// form under reduced motion.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { contrast, rgbOf, tokensOf } from "./fixtures/contrast.ts";

const stylesheet = readFileSync(`${import.meta.dirname}/styles.css`, "utf8");
const [moving = "", reduced = ""] = stylesheet.split(
  "@media (prefers-reduced-motion: reduce)",
);

/** The declarations of the one rule whose selector is exactly `selector`. */
const rule = (selector: string): string => {
  const escaped = selector.replaceAll(/[.[\]()*]/gu, String.raw`\$&`);
  const match = new RegExp(
    String.raw`(?<!,\n)^${escaped} \{([^}]*)\}`,
    "mu",
  ).exec(moving);
  if (match === null) throw new Error(`no rule ${selector}`);
  return match[1] ?? "";
};

const tokens = tokensOf(stylesheet);
const token = (name: string): string => tokens.get(name) ?? "";

const SURFACE = token("--se-dialog");
const PENDING = token("--se-pending");
const PAPER_HOVER = token("--se-paper-hover");

const ratio = (text: string, ground: string): number =>
  contrast(rgbOf(text), rgbOf(ground));

describe("the consent dialog's colours (W-91, W-92)", () => {
  it("is a solid surface of its own, with no blur, over its own backdrop", () => {
    expect(rule(".se-dialog")).toContain("background: var(--se-dialog);");
    expect(rule(".se-dialog")).toContain("color: var(--se-fg);");
    expect(rule(".se-dialog")).toContain(
      "box-shadow: 0 1.875rem 3.75rem var(--se-dialog-shadow);",
    );
    expect(stylesheet).toContain("--se-dialog-shadow: #00000080;");
    expect(rule(".se-dialog::backdrop")).toContain(
      "background: var(--se-dialog-scrim);",
    );
    expect(stylesheet).toContain("--se-dialog-scrim: #080a0db8;");
    expect(rule(".se-dialog")).not.toContain("backdrop-filter");
    expect(rule(".se-dialog::backdrop")).not.toContain("backdrop-filter");
  });

  it.each(["--se-fg", "--se-muted"])(
    "keeps %s at 4.5:1 on the surface",
    name => {
      expect(ratio(token(name), SURFACE)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("keeps the pending mark at 4.5:1", () => {
    expect(rule(".se-dialog__pending")).toContain("color: var(--se-pending);");
    expect(rule(".se-dialog__pending")).toContain(
      "background: var(--se-error-bg);",
    );
    expect(ratio(PENDING, token("--se-error-bg"))).toBeGreaterThanOrEqual(4.5);
  });

  it("makes the confirm paper, at 4.5:1 at rest and under the pointer (OQ-C2)", () => {
    expect(rule(".se-dialog .se-button--primary")).toContain(
      "background: var(--se-fg);",
    );
    expect(rule(".se-dialog .se-button--primary")).toContain(
      "color: var(--se-page);",
    );
    expect(rule(".se-dialog .se-button--primary:hover")).toContain(
      "background: var(--se-paper-hover);",
    );
    expect(ratio(token("--se-page"), token("--se-fg"))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(ratio(token("--se-page"), PAPER_HOVER)).toBeGreaterThanOrEqual(4.5);
  });

  it('edges "Not now" in the muted colour, at 3:1 on the surface (OQ-S2)', () => {
    expect(rule(".se-dialog button")).toContain(
      "border-color: var(--se-muted);",
    );
    expect(ratio(token("--se-muted"), SURFACE)).toBeGreaterThanOrEqual(3);
  });
});

describe("the consent dialog's type (W-92, W-93)", () => {
  it("keeps the three facts in the main text colour", () => {
    expect(rule(".se-dialog__fact")).not.toContain("color:");
    expect(rule(".se-dialog__fact::before")).not.toContain("color:");
  });

  it("sets the notice the wallet signs at 14px", () => {
    expect(rule(".se-dialog__notice")).toContain(
      "font-size: var(--ds-text-md);",
    );
  });
});

describe("the notice and the decorations (W-92 to W-94)", () => {
  it("keeps the notice's whitespace and case on the page colour", () => {
    expect(rule(".se-dialog__notice")).toContain("background: var(--se-page);");
    expect(rule(".se-dialog__notice")).toContain("white-space: pre-wrap;");
    expect(rule(".se-dialog__notice")).toContain("max-height: 12rem;");
    expect(stylesheet).not.toMatch(
      /\.se-dialog[^{]*\{[^}]*(?:text-transform|hyphens|line-clamp)/u,
    );
  });

  it("keeps the bullets and the chevron out of every name", () => {
    expect(rule(".se-dialog__fact::before")).toContain(
      'content: "\\2022" / "";',
    );
    expect(rule(".se-wallet-link::after")).toContain('content: "\\203A" / "";');
  });
});

describe("the dialog's motion (W-95)", () => {
  it("moves only the arrival, by opacity and transform", () => {
    expect(rule(".se-dialog[open]")).toMatch(
      /animation:\s*se-fade 0\.2s,\s*se-grow 0\.24s cubic-bezier\(0\.2, 0\.8, 0\.2, 1\);/u,
    );
    expect(rule(".se-dialog::backdrop")).toContain("animation: se-fade 0.2s;");
    expect(stylesheet).toMatch(
      /@keyframes se-fade \{\s*from \{\s*opacity: 0;\s*\}\s*\}/u,
    );
    expect(stylesheet).toMatch(
      /@keyframes se-grow \{\s*from \{\s*transform: scale\(0\.98\);\s*\}\s*\}/u,
    );
  });

  it("names the dialog and its backdrop under reduced motion", () => {
    expect(reduced).toMatch(
      /\.se-dialog\[open\],\s*\.se-dialog::backdrop \{\s*animation: none;/u,
    );
  });
});
