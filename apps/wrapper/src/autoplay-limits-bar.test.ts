// T-31's Wrapper half for the run limits and the operator's rule (W-61): the
// autoplay popover's "Stop if down by" and "Stop if up by" fields, labelled,
// read in display units and sent in base units, refused unrounded with a note
// and the focus on the field to fix; the loss limit required where the rule
// says so; the limit that stopped a run shown and announced; and the rule of
// the session's operator, wholesale, or none for an operator set to `false`.
// The stops themselves are the shell's (packages/shell/src/autoplay-limits.test.ts).

import { describe, expect, it } from "vitest";

import { autoplayContent } from "./autoplay-popover.ts";
import { createBetModel } from "./bet-stepper.ts";
import { elementBuilder } from "./dom.ts";
import { liveText } from "./fixtures/app.ts";
import { environmentDocument } from "./fixtures/environment.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;
const OPERATOR = "https://operator.example";
const OTHER = "https://lobby.operator.example";
const TOP = { counts: [10, 25], minIntervalMs: 2500 };

const atBook = (
  autoplay: Readonly<Record<string, unknown>> = TOP,
  operator?: string,
): Promise<Wired> =>
  wired(
    fake => {
      fake.reads.push(snapshotRead("book-lifecycle-idle"));
    },
    {
      document: environmentDocument({
        operatorOrigins: [OPERATOR, OTHER],
        autoplay,
      }),
      ...(operator === undefined ? {} : { operator }),
    },
  );

const segment = (ui: Wired): HTMLButtonElement | null =>
  ui.host.querySelector<HTMLButtonElement>(".se-autoplay");

const field = (ui: Wired, id: string): HTMLInputElement => {
  const input = ui.host.querySelector<HTMLInputElement>(`#${id}`);
  if (input === null) throw new Error(`no field ${id}`);
  return input;
};
const loss = (ui: Wired): HTMLInputElement => field(ui, "se-autoplay-loss");
const win = (ui: Wired): HTMLInputElement => field(ui, "se-autoplay-win");

const type = (input: HTMLInputElement, text: string): void => {
  input.value = text;
  input.dispatchEvent(new Event("input"));
};

const counts = (ui: Wired): HTMLButtonElement[] => [
  ...ui.host.querySelectorAll<HTMLButtonElement>(".se-count"),
];

const note = (ui: Wired): string =>
  ui.host.querySelector("#se-autoplay-limits-note")?.textContent ?? "";

const popoverOpen = (ui: Wired): boolean =>
  segment(ui)?.getAttribute("aria-expanded") === "true";

describe("the run limits in the autoplay popover (W-61)", () => {
  it("labels both fields, says the unit, and sends no limit when they are empty", async () => {
    const ui = await atBook();
    segment(ui)?.click();
    for (const [input, label] of [
      [loss(ui), m["autoplay.lossLabel"]],
      [win(ui), m["autoplay.winLabel"]],
    ] as const) {
      expect(
        ui.host.querySelector(`label[for="${input.id}"]`)?.textContent,
      ).toBe(label);
      expect(input.getAttribute("inputmode")).toBe("decimal");
      expect(input.hasAttribute("aria-required")).toBe(false);
      expect(input.getAttribute("aria-describedby")).toBe(
        "se-autoplay-limits-hint se-autoplay-limits-note",
      );
    }
    expect(ui.host.querySelector("#se-autoplay-limits-hint")?.textContent).toBe(
      `${m["autoplay.limitsUnit"].replace("{unit}", "EUR")} ${m["autoplay.limitsHint"]}`,
    );
    counts(ui)[0]?.click();
    const [request] = ui.fake.autoplays;
    expect(request).not.toHaveProperty("lossLimit");
    expect(request).not.toHaveProperty("winLimit");
    expect(popoverOpen(ui)).toBe(false);
  });

  it("sends the limits in base units, from display units", async () => {
    const ui = await atBook();
    segment(ui)?.click();
    type(loss(ui), "2.50");
    type(win(ui), "10");
    counts(ui)[1]?.click();
    expect(ui.fake.autoplays).toEqual([
      expect.objectContaining({
        count: 25,
        lossLimit: "250",
        winLimit: "1000",
      }),
    ]);
  });

  it.each([
    ["zero", "0", m["autoplay.limitInvalid"]],
    ["a negative amount", "-5", m["autoplay.limitInvalid"]],
    ["text", "ten", m["autoplay.limitInvalid"]],
    [
      "three decimals",
      "1.005",
      m["autoplay.limitPrecision"].replace("{n}", "2"),
    ],
  ])(
    "refuses %s, sending nothing, with a note and the focus on the field",
    async (_, text, words) => {
      const ui = await atBook();
      segment(ui)?.click();
      type(win(ui), text);
      counts(ui)[0]?.click();
      expect(ui.fake.autoplays).toEqual([]);
      expect(popoverOpen(ui)).toBe(true);
      expect(win(ui).getAttribute("aria-invalid")).toBe("true");
      expect(loss(ui).hasAttribute("aria-invalid")).toBe(false);
      expect(note(ui)).toBe(`${m["autoplay.winLabel"]}: ${words}`);
      expect(
        ui.host.querySelector("#se-autoplay-limits-note")?.getAttribute("role"),
      ).toBe("status");
      expect(document.activeElement).toBe(win(ui));
    },
  );

  it("shows the shell's refusal of a loss limit below the bet, and stays open", async () => {
    const ui = await atBook();
    ui.fake.answerAutoplay({ ok: false, refusal: "loss-limit" });
    segment(ui)?.click();
    type(loss(ui), "0.50");
    counts(ui)[0]?.click();
    expect(ui.fake.autoplays).toHaveLength(1);
    expect(note(ui)).toBe(
      `${m["autoplay.lossLabel"]}: ${m["autoplay.lossBelowBet"]}`,
    );
    expect(loss(ui).getAttribute("aria-invalid")).toBe("true");
    expect(popoverOpen(ui)).toBe(true);
    // Not the generic error: the alert line stays empty.
    expect(ui.host.querySelector(".se-alert")?.textContent).toBe("");
  });

  it("keeps the fields' text between openings", async () => {
    const ui = await atBook();
    segment(ui)?.click();
    type(loss(ui), "5");
    segment(ui)?.click();
    expect(popoverOpen(ui)).toBe(false);
    segment(ui)?.click();
    expect(loss(ui).value).toBe("5");
  });
});

describe("a required loss limit (W-61)", () => {
  const REQUIRED = { ...TOP, requireLossLimit: true };

  it("begins no run without a loss limit", async () => {
    const ui = await atBook(REQUIRED);
    segment(ui)?.click();
    expect(loss(ui).getAttribute("aria-required")).toBe("true");
    expect(win(ui).hasAttribute("aria-required")).toBe(false);
    expect(ui.host.querySelector("#se-autoplay-limits-hint")?.textContent).toBe(
      `${m["autoplay.limitsUnit"].replace("{unit}", "EUR")} ${m["autoplay.limitsHintRequired"]}`,
    );
    type(win(ui), "10");
    counts(ui)[0]?.click();
    expect(ui.fake.autoplays).toEqual([]);
    expect(note(ui)).toBe(
      `${m["autoplay.lossLabel"]}: ${m["autoplay.lossRequired"]}`,
    );
    expect(document.activeElement).toBe(loss(ui));
  });

  it("begins the run with one", async () => {
    const ui = await atBook(REQUIRED);
    segment(ui)?.click();
    type(loss(ui), "20");
    counts(ui)[0]?.click();
    expect(ui.fake.autoplays).toEqual([
      expect.objectContaining({ count: 10, lossLimit: "2000" }),
    ]);
  });
});

describe("the limit that stopped a run (W-61)", () => {
  it.each([
    ["loss-limit", m["autoplay.stoppedLoss"]],
    ["win-limit", m["autoplay.stoppedWin"]],
  ] as const)(
    "names the %s in the status line and the announcement",
    async (reason, words) => {
      const ui = await atBook();
      ui.fake.runState({ kind: "running", count: 10, left: 7 });
      ui.fake.runState({ kind: "stopped", reason, started: 3 });
      expect(liveText(ui.host)).toBe(words);
      expect(ui.host.querySelector(".se-status")?.textContent).toContain(words);
      // The next run clears it.
      ui.fake.runState({ kind: "running", count: 10, left: 9 });
      expect(ui.host.querySelector(".se-status")?.textContent).not.toContain(
        words,
      );
    },
  );

  it("says only that the run stopped for any other reason", async () => {
    const ui = await atBook();
    ui.fake.runState({ kind: "running", count: 10, left: 7 });
    ui.fake.runState({ kind: "stopped", reason: "player", started: 3 });
    expect(liveText(ui.host)).toBe(m["autoplay.stopped"]);
  });
});

/** Opens the popover: the counts it offers. */
const offered = (ui: Wired): string[] => {
  segment(ui)?.click();
  return counts(ui).map(count => count.textContent ?? "");
};

describe("the session operator's rule (W-61)", () => {
  const PER_OPERATOR = {
    ...TOP,
    operators: {
      [OPERATOR]: { counts: [5], minIntervalMs: 4000, requireLossLimit: true },
      [OTHER]: false,
    },
  };

  it("offers a listed operator's own rule, wholesale", async () => {
    const ui = await atBook(PER_OPERATOR, OPERATOR);
    expect(offered(ui)).toEqual(["5"]);
    expect(loss(ui).getAttribute("aria-required")).toBe("true");
    type(loss(ui), "3");
    counts(ui)[0]?.click();
    expect(ui.fake.autoplays).toEqual([
      expect.objectContaining({ count: 5, minIntervalMs: 4000 }),
    ]);
  });

  it("offers no autoplay to an operator set to false", async () => {
    expect(segment(await atBook(PER_OPERATOR, OTHER))).toBeNull();
  });

  it("offers the top-level rule on a page with no operator", async () => {
    const ui = await atBook(PER_OPERATOR);
    expect(offered(ui)).toEqual(["10", "25"]);
    expect(loss(ui).hasAttribute("aria-required")).toBe(false);
  });

  it("offers the top-level rule to an unlisted operator", async () => {
    const ui = await atBook(
      { ...TOP, operators: { [OTHER]: false } },
      OPERATOR,
    );
    expect(offered(ui)).toEqual(["10", "25"]);
  });
});

describe("the limits' hint with no bet chosen (W-61)", () => {
  it("leaves the unit out rather than naming none", () => {
    const view = {
      counts: [10],
      requireLossLimit: false,
      draft: () => ({ loss: "", win: "" }),
      keepDraft: () => {},
    };
    const parts = autoplayContent(
      {
        el: elementBuilder(document),
        m,
        model: createBetModel(),
        begin: () => "begun",
      },
      view,
      () => {},
    );
    const hint = parts
      .map(part => part.querySelector("#se-autoplay-limits-hint"))
      .find(found => found !== null);
    expect(hint?.textContent).toBe(m["autoplay.limitsHint"]);
  });
});
