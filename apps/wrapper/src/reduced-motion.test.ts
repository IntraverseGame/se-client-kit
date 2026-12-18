// T-14a at the stylesheet level (W-47): under `prefers-reduced-motion` every
// animated class is stopped by name, since the universal rule loses to a
// class, except the busy indicators, which keep turning: their motion shows the
// work goes on (decided by the human, 2026-12-11).

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const stylesheet = readFileSync(`${import.meta.dirname}/styles.css`, "utf8");

/** The classes the stylesheet animates (`animation: se-...`). */
const animatedClasses = (): readonly string[] =>
  [...stylesheet.matchAll(/\.([\w-]+)\s*\{[^}]*animation: se-/gu)].map(
    match => match[1] ?? "",
  );

/** The busy indicators, which keep turning under reduced motion (W-47). */
const BUSY_INDICATORS: readonly string[] = [
  "se-icon--progress",
  "se-spinner",
  // The split controller's mark, turning in the spinner's place while a start
  // is in flight (W-104).
  "se-glyph--spin",
];

/** The stylesheet from its reduced-motion block on. */
const reducedBlock = (): string =>
  stylesheet.split("@media (prefers-reduced-motion: reduce)")[1] ?? "";

/** Whether the reduced-motion block names `name` with `animation: none`. */
const stoppedWhenReduced = (name: string): boolean =>
  new RegExp(String.raw`\.${name}\s*\{\s*animation: none;`, "u").test(
    reducedBlock(),
  );

/** Whether the reduced-motion block names `name` at all. */
const namedWhenReduced = (name: string): boolean =>
  new RegExp(String.raw`\.${name}\b`, "u").test(reducedBlock());

/** The animated classes reduced motion stops: all but the busy indicators. */
const stoppable = (): readonly string[] =>
  animatedClasses().filter(name => !BUSY_INDICATORS.includes(name));

describe("motion under prefers-reduced-motion (W-47)", () => {
  it("stops motion under prefers-reduced-motion", () => {
    expect(stylesheet).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\{[^}]*animation: none;/u,
    );
  });

  it("names every animated class but the busy indicators under prefers-reduced-motion, which the universal rule cannot override", () => {
    expect(stoppable().length).toBeGreaterThan(0);
    expect(stoppable().filter(name => !stoppedWhenReduced(name))).toEqual([]);
  });

  it("keeps the busy indicators turning under prefers-reduced-motion: their motion shows the work goes on", () => {
    expect(animatedClasses()).toEqual(
      expect.arrayContaining([...BUSY_INDICATORS]),
    );
    expect(BUSY_INDICATORS.filter(name => namedWhenReduced(name))).toEqual([]);
  });
});
