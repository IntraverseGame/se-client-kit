// The confirm's other questions and its visibility guard: the player's last
// bet beside a raised stake (S5), "Keep playing at X?" (S3), and the going-on
// button that counts only while seen uncovered (S9, IntersectionObserver v2).

import { beforeEach, describe, expect, it } from "vitest";

import { installDialog } from "./fixtures/fake-delegation.ts";
import { type ManualTimers, manualTimers } from "./fixtures/manual-timers.ts";
import { createAutoplayDialog } from "./hud-autoplay-dialog.ts";
import {
  CONFIRM_TIMEOUT_MS,
  type ConfirmQuestion,
  createRaiseConfirm,
  PRESS_GUARD_MS,
} from "./hud-dialogs.ts";
import { messagesFor } from "./messages.ts";
import { type VisibilityWatch, visibilityWatch } from "./visibility-watch.ts";

const m = messagesFor("en").messages;

let timers: ManualTimers;

beforeEach(() => {
  installDialog();
  globalThis.document.body.replaceChildren();
  timers = manualTimers();
});

const settled = <T>(promise: Promise<T>): Promise<T | "open"> =>
  Promise.race([promise, Promise.resolve("open" as const)]);

const buttonNamed = (root: Element, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll("button")].find(
    button => button.textContent === name,
  );
  if (found === undefined) throw new Error(`no button ${name}`);
  return found;
};

const press = (button: HTMLElement, wait: number): void => {
  timers.advance(wait);
  button.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  button.click();
};

/** A watch the test answers: `seen(visible)` for every watched button. */
const manualWatch = () => {
  const watched = new Map<Element, (visible: boolean) => void>();
  const watch: VisibilityWatch = (target, seen) => {
    watched.set(target, seen);
    return () => {
      watched.delete(target);
    };
  };
  return {
    watch,
    watched: () => watched.size,
    seen: (visible: boolean): void => {
      for (const seen of watched.values()) seen(visible);
    },
  };
};

const open = (question: ConfirmQuestion, watch?: VisibilityWatch) => {
  const confirm = createRaiseConfirm(globalThis.document, timers, watch);
  globalThis.document.body.append(confirm.element);
  const answer = confirm.ask(m, "en", question);
  return { answer, dialog: confirm.element };
};

/** The confirm's lines under its heading. */
const lines = (dialog: Element): (string | null)[] =>
  [...dialog.querySelectorAll(".se-raise__detail")].map(
    line => line.textContent,
  );

describe("the player's last bet in the confirm (S5)", () => {
  it("shows it under the raised stake", () => {
    const { dialog } = open({ kind: "raise", stake: "€10.00", last: "€1.00" });
    expect(lines(dialog)).toEqual([
      m["hud.confirmDetail"],
      `${m["hud.lastBet"]} €1.00`,
    ]);
  });

  it("shows no line before the player's first bet", () => {
    const { dialog } = open({ kind: "raise", stake: "€10.00" });
    expect(lines(dialog)).toEqual([m["hud.confirmDetail"]]);
  });
});

describe("Keep playing at X? (S3)", () => {
  it("asks at the stake, with the focus on Stop", () => {
    const { dialog } = open({ kind: "keep", stake: "€1.00" });
    expect(dialog.querySelector("h2")?.textContent).toBe(
      `${m["hud.keepHeading"]} €1.00?`,
    );
    expect(globalThis.document.activeElement?.textContent).toBe(
      m["hud.keepStop"],
    );
  });

  it("goes on only from Keep playing after a 1 s pause", async () => {
    const { answer, dialog } = open({ kind: "keep", stake: "€1.00" });
    press(buttonNamed(dialog, m["hud.keepGo"]), PRESS_GUARD_MS - 1);
    await expect(settled(answer)).resolves.toBe("open");
    press(buttonNamed(dialog, m["hud.keepGo"]), PRESS_GUARD_MS);
    await expect(answer).resolves.toBe(true);
  });

  it("answers no on Stop, and after 30 s with no answer", async () => {
    const stopped = open({ kind: "keep", stake: "€1.00" });
    buttonNamed(stopped.dialog, m["hud.keepStop"]).click();
    await expect(stopped.answer).resolves.toBe(false);
    const idle = open({ kind: "keep", stake: "€1.00" });
    timers.advance(CONFIRM_TIMEOUT_MS);
    await expect(idle.answer).resolves.toBe(false);
  });
});

describe("the going-on button seen uncovered (S9)", () => {
  it("refuses Confirm until the observer saw it, and while it is covered", async () => {
    const eye = manualWatch();
    const { answer, dialog } = open(
      { kind: "raise", stake: "€10.00" },
      eye.watch,
    );
    const confirm = buttonNamed(dialog, m["hud.confirm"]);
    press(confirm, PRESS_GUARD_MS);
    await expect(settled(answer)).resolves.toBe("open");
    eye.seen(true);
    eye.seen(false);
    press(confirm, PRESS_GUARD_MS);
    await expect(settled(answer)).resolves.toBe("open");
    eye.seen(true);
    press(confirm, PRESS_GUARD_MS);
    await expect(answer).resolves.toBe(true);
    expect(eye.watched()).toBe(0);
  });

  it("says the page covers the button when a press is refused for that alone", async () => {
    const eye = manualWatch();
    const { answer, dialog } = open(
      { kind: "keep", stake: "€1.00" },
      eye.watch,
    );
    const go = buttonNamed(dialog, m["hud.keepGo"]);
    // Refused for the pause: no line.
    press(go, PRESS_GUARD_MS - 1);
    expect(lines(dialog)).toEqual([m["hud.keepDetail"]]);
    press(go, PRESS_GUARD_MS);
    expect(lines(dialog)).toEqual([m["hud.keepDetail"], m["hud.covered"]]);
    expect(dialog.querySelector("[role=status]")?.nextElementSibling).toBe(
      go.parentElement,
    );
    eye.seen(true);
    press(go, PRESS_GUARD_MS);
    await expect(answer).resolves.toBe(true);
  });

  it("refuses the autoplay dialog's Start while it is covered", () => {
    const eye = manualWatch();
    const dialog = createAutoplayDialog(globalThis.document, timers, eye.watch);
    globalThis.document.body.append(dialog.element);
    const begun: number[] = [];
    void dialog.ask(
      m,
      "en",
      {
        counts: [10],
        rounds: 10,
        requireLossLimit: false,
        stake: { formatted: "€1.00", decimals: 2 },
        stopOnWin: false,
      },
      count => {
        begun.push(count);
        return "begun";
      },
    );
    const start = buttonNamed(dialog.element, m["hud.autoplayStart"]);
    eye.seen(false);
    press(start, PRESS_GUARD_MS);
    expect(begun).toEqual([]);
    expect(dialog.element.textContent).toContain(m["hud.covered"]);
    eye.seen(true);
    press(start, PRESS_GUARD_MS);
    expect(begun).toEqual([10]);
  });
});

/** The entry type of a browser before IntersectionObserver v2. */
const V1_ENTRY = { prototype: {} };

/** The entry type of a browser with v2: `isVisible` on its prototype. */
const V2_ENTRY = { prototype: { isVisible: true } };

/** An IntersectionObserver whose entries say `visible`, and what it took. */
const observerWindow = (visible: boolean, Entry: typeof V1_ENTRY) => {
  const taken: unknown[] = [];
  class Observer {
    constructor(
      callback: (entries: readonly { readonly isVisible: boolean }[]) => void,
      init: unknown,
    ) {
      taken.push(init);
      this.observe = () => {
        callback([{ isVisible: visible }]);
      };
    }
    observe: () => void;
    disconnect = (): void => {
      taken.push("disconnected");
    };
  }
  return {
    win: {
      IntersectionObserver: Observer as unknown as typeof IntersectionObserver,
      IntersectionObserverEntry:
        Entry as unknown as typeof IntersectionObserverEntry,
    },
    taken,
  };
};

describe("visibilityWatch (S9)", () => {
  it("is none where the browser has no IntersectionObserver v2, as today", () => {
    expect(visibilityWatch({})).toBeUndefined();
    expect(visibilityWatch(observerWindow(true, V1_ENTRY).win)).toBeUndefined();
  });

  it("tracks visibility with v2, answers each entry, and stops", () => {
    const { win, taken } = observerWindow(false, V2_ENTRY);
    const seen: boolean[] = [];
    const stop = visibilityWatch(win)?.(globalThis.document.body, visible => {
      seen.push(visible);
    });
    stop?.();
    expect(seen).toEqual([false]);
    expect(taken).toEqual([
      { trackVisibility: true, delay: 100 },
      "disconnected",
    ]);
  });
});
