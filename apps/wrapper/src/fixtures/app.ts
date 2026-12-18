// Test-only: the Wrapper's UI mounted in jsdom with a manual clock, a scripted
// Snapshot read port, a recording clipboard, and a switchable online state.
// Every query helper reads the DOM as a player or assistive technology would.

import { watchBalance } from "../balance-refresh.ts";
import { validateEnvironmentConfig } from "../environment-config.ts";
import type { LinkRules } from "../operator-links.ts";
import { amountText } from "../round-amounts.ts";
import type { ShownAmount, SnapshotRead } from "../round-input.ts";
import { createWrapperApp, type WrapperApp } from "../wrapper-app.ts";
import { environmentDocument, SE_ORIGIN } from "./environment.ts";
import { flush, stepTimers } from "./flush.ts";
import { type ManualTimers, manualTimers } from "./manual-timers.ts";

export type Mounted = {
  readonly app: WrapperApp;
  readonly host: HTMLElement;
  readonly timers: ManualTimers;
  /** What the next reads answer, in order (the last one repeats). */
  readonly answers: SnapshotRead[];
  /** How many reads the port served. */
  readonly reads: () => number;
  readonly copied: string[];
  /** The clipboard refuses every write from now on. */
  readonly refuseCopy: () => void;
  /** Connects the session's Snapshot read port, which answers from `answers`. */
  readonly connect: () => void;
  readonly setOnline: (online: boolean) => void;
  /** The page is visible again (RFC-001 Q16). */
  readonly pageReturns: () => void;
  /** Moves the clock and lets the reads it starts settle. */
  readonly step: (ms: number) => Promise<void>;
  readonly settle: () => Promise<void>;
};

/** The origin of the vectors' `context.links` (the lobby and the deposit). */
export const VECTOR_OPERATOR = "https://luckybet.example.com";

/** A standalone page that lists the vectors' operator (W-49e). */
export const STANDALONE: LinkRules = Object.freeze({
  framed: false,
  operatorOrigins: Object.freeze([VECTOR_OPERATOR]),
});

/**
 * The UI, configured with `document` (a valid production one by default) as
 * validated for a Wrapper at `ownOrigin`, its gate open with `links`
 * (standalone, the vectors' operator listed).
 */
export const mount = (
  document: Readonly<Record<string, unknown>> = environmentDocument(),
  links: LinkRules = STANDALONE,
  ownOrigin: string = SE_ORIGIN,
): Mounted => {
  globalThis.document.body.replaceChildren();
  const host = globalThis.document.createElement("div");
  globalThis.document.body.append(host);
  const timers = manualTimers();
  const answers: SnapshotRead[] = [];
  const copied: string[] = [];
  let reads = 0;
  let online = true;
  let copyRefused = false;
  const listeners = new Set<() => void>();
  const returners = new Set<() => void>();
  const app = createWrapperApp({
    doc: globalThis.document,
    host,
    timers,
    connectivity: {
      onLine: () => online,
      subscribe: onChange => {
        listeners.add(onChange);
        return () => listeners.delete(onChange);
      },
    },
    copyText: text => {
      if (copyRefused) return Promise.reject(new Error("clipboard refused"));
      copied.push(text);
      return Promise.resolve();
    },
  });
  const stopWatching = watchBalance({
    timers,
    subscribe: onReturn => {
      returners.add(onReturn);
      return () => returners.delete(onReturn);
    },
    state: app.state,
    calling: app.calling,
    read: app.readQuiet,
  });
  const result = validateEnvironmentConfig(document, ownOrigin);
  if (!result.ok) {
    throw new Error("fixture document refused");
  }
  app.configure(result.config);
  app.allowLinks(links);
  return {
    app: {
      ...app,
      dispose: () => {
        stopWatching();
        app.dispose();
      },
    },
    host,
    timers,
    answers,
    reads: () => reads,
    copied,
    refuseCopy: () => {
      copyRefused = true;
    },
    setOnline: value => {
      online = value;
      for (const listener of listeners) listener();
    },
    pageReturns: () => {
      for (const returner of returners) returner();
    },
    step: ms => stepTimers(timers, ms),
    settle: () => flush(),
    connect: (): void => {
      app.connect({
        readSnapshot: () => {
          reads += 1;
          return Promise.resolve(
            answers.length > 1
              ? (answers.shift() ?? { kind: "network" })
              : (answers[0] ?? { kind: "network" }),
          );
        },
      });
    },
  };
};

const text = (element: Element | null): string =>
  (element?.textContent ?? "").replaceAll(/\s+/gu, " ").trim();

/** The heading of the bar's status line (W-57). */
export const statusHeading = (host: HTMLElement): string =>
  text(host.querySelector(".se-status h1"));

/** The heading of the stage's cover, when one shows (W-57). */
export const coverHeading = (host: HTMLElement): string =>
  text(host.querySelector('.se-overlay[data-form="cover"] h1'));

/** The text of the `role="alert"` panel. */
export const alertText = (host: HTMLElement): string =>
  text(host.querySelector('[role="alert"]'));

/** The text of the polite live region. */
export const liveText = (host: HTMLElement): string =>
  text(host.querySelector('[aria-live="polite"]'));

/**
 * A button's label: its text without a display value beside it (the cash-out
 * control's multiplier, W-57).
 */
const labelOf = (button: HTMLButtonElement): string => {
  const copy = button.cloneNode(true) as HTMLElement;
  for (const value of copy.querySelectorAll(".se-button__value")) {
    value.remove();
  }
  return text(copy);
};

/** A button by its visible label. */
export const buttonNamed = (
  host: HTMLElement,
  name: string,
): HTMLButtonElement | undefined =>
  [...host.querySelectorAll("button")].find(button => labelOf(button) === name);

/** A link whose text starts with `name`. */
export const linkNamed = (
  host: HTMLElement,
  name: string,
): HTMLAnchorElement | undefined =>
  [...host.querySelectorAll("a")].find(link => text(link).startsWith(name));

export const allText = (host: HTMLElement): string => text(host);

/**
 * Opens the round receipt's popover (W-59, W-39), when it is closed, as a
 * player's click does; answers its panel. The round id, its copy control, and
 * the verify link are in it once the round has ended.
 */
export const openReceipt = (host: HTMLElement): HTMLElement | null => {
  const chip = host.querySelector<HTMLButtonElement>(".se-receipt");
  if (chip?.getAttribute("aria-expanded") === "false") chip.click();
  return host.querySelector<HTMLElement>(".se-chip-anchor .se-popover");
};

/** The full round id the receipt names, opening it (`undefined`: none). */
export const receiptRoundId = (host: HTMLElement): string | undefined => {
  openReceipt(host);
  return (
    host.querySelector(".se-chip-anchor .se-receipt__id")?.textContent ??
    undefined
  );
};

/**
 * An amount as the bar shows it ("10.00 EUR", W-34), led by `lead`; none for
 * none, so a test needs no conditional of its own.
 */
export const amountShown = (
  amount: Pick<ShownAmount, "formatted" | "unit"> | undefined,
  lead = "",
): string | undefined =>
  amount === undefined ? undefined : amountText(amount, lead);
