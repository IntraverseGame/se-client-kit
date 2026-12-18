// The balance line (W-34, W-47, W-57): the latest figure read, beating slowly
// while a round is in play, and told as updating beside a result whose read is
// pending. The figure is the same text in every look; only a class, a data
// attribute, and a word for assistive technology differ.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { balanceField, elementBuilder } from "./dom.ts";
import { messagesFor } from "./messages.ts";

/** A balance as the Snapshot serves it: its `formatted` carries the sign. */
const BALANCE = {
  value: "9800",
  decimals: 2,
  unit: "EUR",
  formatted: "€98.00",
} as const;

const m = messagesFor("en").messages;
const el = elementBuilder(document);
// Read with line feeds, as a checkout with CRLF endings has them.
const stylesheet = readFileSync(
  `${import.meta.dirname}/styles.css`,
  "utf8",
).replaceAll("\r\n", "\n");

const beatRule = /\.se-beat\s*\{[^}]*\}/u.exec(stylesheet)?.[0] ?? "";
const keyframes =
  /@keyframes se-heartbeat\s*\{([\s\S]*?)\n\}/u.exec(stylesheet)?.[1] ?? "";

describe("the balance line (W-34)", () => {
  it("shows a plain balance: its label and its figure, nothing else", () => {
    const line = balanceField(el, m, BALANCE, "plain");
    expect(line.textContent).toBe(`${m["label.balance"]} 98.00 EUR`);
    expect(line.querySelector(".se-beat")).toBeNull();
    expect(line.querySelector(".se-visually-hidden")).toBeNull();
    expect(Object.hasOwn(line.dataset, "updating")).toBe(false);
  });

  it("is told as updating while still: the figure kept, no beat, never the word 'Updating…'", () => {
    const line = balanceField(el, m, BALANCE, "updating");
    expect(line.querySelector(".se-field__value")?.textContent).toBe(
      "98.00 EUR",
    );
    expect(line.querySelector(".se-beat")).toBeNull();
    expect(line.dataset["updating"]).toBe("true");
    expect(line.textContent).not.toContain("Updating…");
  });

  it("beats the figure while a round is in play, told as updating too", () => {
    const line = balanceField(el, m, BALANCE, "beating");
    expect(line.querySelector(".se-field__value")?.textContent).toBe(
      "98.00 EUR",
    );
    expect(line.querySelector(".se-beat")).toBe(
      line.querySelector(".se-field__value"),
    );
    expect(line.dataset["updating"]).toBe("true");
  });

  it.each(["updating", "beating"] as const)(
    "tells assistive technology it is updating (%s), in text only it reads",
    look => {
      const line = balanceField(el, m, BALANCE, look);
      const hidden = line.querySelector(".se-visually-hidden");
      expect(hidden?.textContent?.trim()).toBe(m["label.balanceUpdating"]);
      // Not inside the figure: the figure's text is the amount alone.
      expect(hidden?.closest(".se-field__value")).toBeNull();
    },
  );
});

describe("the heartbeat's motion (W-47, W-57)", () => {
  it("beats slowly: a cycle of three seconds or more, repeating", () => {
    const seconds = Number(
      /animation: se-heartbeat ([\d.]+)s/u.exec(beatRule)?.[1],
    );
    expect(seconds).toBeGreaterThanOrEqual(3);
    expect(beatRule).toContain("infinite");
  });

  it("moves only the colour, so the line never changes size or shape", () => {
    const properties = new Set(
      [...keyframes.matchAll(/^\s+([a-z-]+):/gmu)].map(match => match[1]),
    );
    expect([...properties]).toEqual(["color"]);
  });

  it("dips from the figure's own tone to the bar's muted tone, whose contrast the bar already holds", () => {
    const tones = new Set(
      [...keyframes.matchAll(/color: (var\(--se-[a-z-]+\))/gu)].map(
        match => match[1],
      ),
    );
    expect([...tones].toSorted()).toEqual([
      "var(--se-muted)",
      "var(--se-strong)",
    ]);
  });

  it("starts and rests as the figure always is, so a short call shows no flash and reduced motion leaves it plain", () => {
    // The beat sets no colour of its own; its first and last steps are the
    // figure's tone, `.se-field__value`'s.
    expect(beatRule).not.toMatch(/\bcolor:/u);
    expect(stylesheet).toMatch(
      /\.se-field__value \{[^}]*color: var\(--se-strong\)/u,
    );
    expect(keyframes).toMatch(/^\s+0%,[^{]*\{\s*color: var\(--se-strong\)/mu);
  });
});
