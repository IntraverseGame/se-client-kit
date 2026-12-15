// The verify page's press feedback (W-47): the same answer as the Wrapper's for
// every button the player presses: the pointer cursor while it can act, the
// not-allowed cursor while it cannot, and a small sink while it is held, none
// while it is disabled; reduced motion drops the ease.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// Read with line feeds, as a checkout with CRLF endings has them.
const stylesheet = readFileSync(
  `${import.meta.dirname}/styles.css`,
  "utf8",
).replaceAll("\r\n", "\n");

const PRESS =
  /button:active:not\(:disabled, \[aria-disabled="true"\]\) \{\s*transform: scale\(var\(--vp-press, (0\.\d+)\)\);/u;

describe("the press feedback of every button (W-47)", () => {
  it("shows the pointer, and the not-allowed cursor while a button cannot act", () => {
    expect(stylesheet).toMatch(/:where\(button\) \{\s*cursor: pointer;/u);
    expect(stylesheet).toMatch(
      /:where\(button\):where\(:disabled, \[aria-disabled="true"\]\) \{\s*cursor: not-allowed;/u,
    );
  });

  it("sinks a pressed button by one rule for all of them, not while it is disabled", () => {
    expect(Number(PRESS.exec(stylesheet)?.[1])).toBe(0.97);
    // A full-width check row sinks less.
    expect(stylesheet).toMatch(/\.vp-check__row \{\s*--vp-press: 0\.985;/u);
  });

  it("eases the sink over a short time, and drops the ease under reduced motion", () => {
    expect(stylesheet).toMatch(
      /:where\(button\) \{[^}]*transition: transform 90ms ease-out;/u,
    );
    const press = stylesheet.indexOf("transform: scale(var(--vp-press");
    const reduced = stylesheet.indexOf("@media (prefers-reduced-motion");
    expect(press).toBeGreaterThan(-1);
    expect(reduced).toBeGreaterThan(press);
  });
});
