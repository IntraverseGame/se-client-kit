// The Wrapper's dialogs over a granted game's frame: the confirm of a raised
// stake (W-106) and the autoplay dialog a game's request opens (W-111). Both
// start on Cancel, take the going-on press only after a 1 s pause, and close
// as a cancel on Escape or a press outside them.

import { beforeEach, describe, expect, it } from "vitest";

import type {
  AutoplayAnswer,
  AutoplayLimits,
  StrategyShape,
} from "./autoplay-view.ts";
import { installDialog } from "./fixtures/fake-delegation.ts";
import { type ManualTimers, manualTimers } from "./fixtures/manual-timers.ts";
import { createAutoplayDialog } from "./hud-autoplay-dialog.ts";
import {
  CONFIRM_TIMEOUT_MS,
  createRaiseConfirm,
  PRESS_GUARD_MS,
} from "./hud-dialogs.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

let timers: ManualTimers;

beforeEach(() => {
  installDialog();
  globalThis.document.body.replaceChildren();
  timers = manualTimers();
});

const buttonNamed = (root: Element, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll("button")].find(
    button => button.textContent === name,
  );
  if (found === undefined) throw new Error(`no button ${name}`);
  return found;
};

/** A press on `button` after `wait` ms: its `pointerdown`, then its click. */
const press = (button: HTMLElement, wait: number): void => {
  timers.advance(wait);
  button.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  button.click();
};

/** The texts of a select's options. */
const optionTexts = (field: HTMLSelectElement | null): string[] => {
  if (field === null) throw new Error("no select");
  return [...field.options].map(option => option.text);
};

/** Picks `value` in a select, as a player would. */
const choose = (field: HTMLSelectElement | null, value: string): void => {
  if (field === null) throw new Error("no select");
  field.value = value;
};

const settled = <T>(promise: Promise<T>): Promise<T | "open"> =>
  Promise.race([promise, Promise.resolve("open" as const)]);

const openConfirm = () => {
  const confirm = createRaiseConfirm(globalThis.document, timers);
  globalThis.document.body.append(confirm.element);
  const answer = confirm.ask(m, "en", { kind: "raise", stake: "5.00 USD" });
  return { confirm, answer, dialog: confirm.element };
};

const openAutoplay = (
  answers: AutoplayAnswer[] = ["begun"],
  strategy?: StrategyShape,
  requireLossLimit = false,
) => {
  const dialog = createAutoplayDialog(globalThis.document, timers);
  globalThis.document.body.append(dialog.element);
  const begun: [number, AutoplayLimits][] = [];
  const answer = dialog.ask(
    m,
    "en",
    {
      counts: [10, 25, 50],
      rounds: 25,
      requireLossLimit,
      stake: { formatted: "1.00 USD", decimals: 2 },
      lossLimit: "500",
      stopOnWin: true,
      ...(strategy === undefined ? {} : { strategy }),
    },
    (count, limits) => {
      begun.push([count, limits]);
      return answers.shift() ?? "begun";
    },
  );
  return { answer, begun, element: dialog.element };
};

describe("the confirm of a raised stake (W-106)", () => {
  const open = openConfirm;

  it("shows Bet and the stake, with the focus on Cancel", () => {
    const { dialog } = open();
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector("h2")?.textContent).toBe(
      `${m["hud.confirmHeading"]} 5.00 USD`,
    );
    expect(globalThis.document.activeElement?.textContent).toBe(
      m["hud.cancel"],
    );
  });

  it("ignores Confirm pressed within 1 s of the open or the last press", async () => {
    const { answer, dialog } = open();
    press(buttonNamed(dialog, m["hud.confirm"]), PRESS_GUARD_MS - 1);
    expect(await settled(answer)).toBe("open");
    press(buttonNamed(dialog, m["hud.confirm"]), PRESS_GUARD_MS - 1);
    expect(await settled(answer)).toBe("open");
    press(buttonNamed(dialog, m["hud.confirm"]), PRESS_GUARD_MS);
    expect(await answer).toBe(true);
    expect(dialog.open).toBe(false);
  });

  it("takes a lone click after 1 s, as a screen reader sends it with no pointerdown", async () => {
    const { answer, dialog } = open();
    timers.advance(PRESS_GUARD_MS - 1);
    buttonNamed(dialog, m["hud.confirm"]).click();
    expect(await settled(answer)).toBe("open");
    timers.advance(PRESS_GUARD_MS);
    buttonNamed(dialog, m["hud.confirm"]).click();
    expect(await answer).toBe(true);
  });

  it("answers Cancel at once", async () => {
    const { answer, dialog } = open();
    press(buttonNamed(dialog, m["hud.cancel"]), 0);
    expect(await answer).toBe(false);
  });

  it("closes as a cancel after 30 s with no answer", async () => {
    const { answer } = open();
    timers.advance(CONFIRM_TIMEOUT_MS - 1);
    expect(await settled(answer)).toBe("open");
    timers.advance(1);
    expect(await answer).toBe(false);
  });

  it("closes as a cancel on Escape", async () => {
    const { answer, dialog } = open();
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(await answer).toBe(false);
  });

  it("closes as a cancel on a press outside it (its backdrop)", async () => {
    const { answer, dialog } = open();
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(await answer).toBe(false);
  });

  it("closes as a cancel when the frame turns inert for another reason", async () => {
    const { answer, confirm } = open();
    confirm.close();
    expect(await answer).toBe(false);
    expect(confirm.isOpen()).toBe(false);
  });
});

describe("the autoplay dialog a game's request opens (W-111)", () => {
  const open = openAutoplay;

  it("is prefilled with the request: the rounds, the stake, the loss limit, and the stop on a win", () => {
    const { element } = open();
    const checked = element.querySelector<HTMLInputElement>(
      'input[type="radio"]:checked',
    );
    expect(checked?.value).toBe("25");
    expect(element.textContent).toContain("1.00 USD");
    expect(
      element.querySelector<HTMLInputElement>("#se-hud-autoplay-loss")?.value,
    ).toBe("5");
    expect(
      element.querySelector<HTMLInputElement>("#se-hud-autoplay-win-stop")
        ?.checked,
    ).toBe(true);
    expect(globalThis.document.activeElement?.textContent).toBe(
      m["hud.cancel"],
    );
  });

  it("leaves a required loss limit empty, as the bar's own popover does, whatever the game suggests", () => {
    const { element } = open(["begun"], undefined, true);
    const loss = element.querySelector<HTMLInputElement>(
      "#se-hud-autoplay-loss",
    );
    expect(loss?.value).toBe("");
    expect(loss?.getAttribute("aria-required")).toBe("true");
  });

  it("starts the run only from Start after a 1 s pause, with the player's choices", async () => {
    const { answer, begun, element } = open();
    const start = buttonNamed(element, m["hud.autoplayStart"]);
    press(start, 10);
    expect(begun).toEqual([]);
    element.querySelector<HTMLInputElement>('input[value="50"]')?.click();
    press(start, PRESS_GUARD_MS);
    expect(begun).toEqual([[50, { lossLimit: "500", stopOnWin: true }]]);
    expect(await answer).toBe("started");
  });

  it("keeps the dialog open and marks the loss limit when the run refuses it", async () => {
    const { answer, element } = open(["loss-limit-below-bet"]);
    press(buttonNamed(element, m["hud.autoplayStart"]), PRESS_GUARD_MS);
    expect(await settled(answer)).toBe("open");
    expect(
      element
        .querySelector("#se-hud-autoplay-loss")
        ?.getAttribute("aria-invalid"),
    ).not.toBeNull();
    expect(element.textContent).toContain(m["autoplay.lossBelowBet"]);
  });

  it("takes a config round's strategy from the player's picker (RFC-010 D)", async () => {
    const { answer, begun, element } = open(["begun"], {
      options: 2,
      steps: 3,
    });
    const cashOut = element.querySelector<HTMLSelectElement>(
      "#se-hud-autoplay-cash-out",
    );
    expect(optionTexts(cashOut)).toEqual([
      "After step 1",
      "After step 2",
      m["autoplay.cashOutNever"],
    ]);
    choose(cashOut, "3");
    press(buttonNamed(element, m["hud.autoplayStart"]), PRESS_GUARD_MS);
    expect(begun[0]?.[1].strategy).toEqual({
      option: { kind: "random" },
      cashOutStep: 3,
    });
    expect(await answer).toBe("started");
  });

  it("answers cancelled on Cancel, and begins nothing", async () => {
    const { answer, begun, element } = open();
    press(buttonNamed(element, m["hud.cancel"]), 0);
    expect(await answer).toBe("cancelled");
    expect(begun).toEqual([]);
  });
});
