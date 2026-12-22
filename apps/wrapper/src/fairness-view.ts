// The round receipt (W-59, W-39, RFC-005):
// one compact chip in a slot of its own (in the default bar's pills, under the
// menu, in the second ledger pill), with a 44 px hit area and a chevron, whose popover lists
// what the shell checked (fairness.ts decides which) and, once the round has
// ended, the full round id, its copy control, and the verify link. Its label
// is short ("Fairness", "Checking…", "Checked", or "Not verified"), shown
// beside its mark except in the pills, where the mark alone shows (W-57); its
// accessible name says it in full, with Q1's words ("Checked before play",
// ...), and the return to player the chip shows. The popover opens in the
// top layer (popover.ts), is not a dialog, and traps no focus; Escape closes
// it and returns the focus to the chip. The chip's text change is not
// announced (the status line is, W-46). Colour never carries its meaning
// alone (W-47): its words do.

import type { BarMessageKey } from "./bar-messages.ts";
import type { Builder, Child } from "./dom.ts";
import type { ChipKind, ChipPlan } from "./fairness.ts";
import { glyph, type GlyphName } from "./icons.ts";
import type { Messages } from "./messages.ts";
import { type Popover, popover } from "./popover.ts";
import { receiptFoot } from "./round-id-view.ts";
import { failureData } from "./seeded-failure.ts";
import { seedDetails, seededChecks } from "./start-details.ts";
import type { ViewOptions } from "./view-options.ts";

type ChipWords = {
  /** Q1's words: the accessible name's and the popover heading's. */
  readonly text: BarMessageKey;
  /** The short visible label. */
  readonly label: BarMessageKey;
  readonly glyph: GlyphName;
};

const CHIP: Readonly<Record<ChipKind, ChipWords>> = {
  how: {
    text: "chip.how",
    label: "receipt.fairness",
    glyph: "shield",
  },
  checking: {
    text: "chip.checking",
    label: "receipt.checking",
    glyph: "shield",
  },
  checked: {
    text: "chip.checked",
    label: "receipt.checked",
    glyph: "shield-ok",
  },
  "not-verified": {
    text: "chip.notVerified",
    label: "chip.notVerified",
    glyph: "warning",
  },
};

/** The chip's visible label: short words without the round id. */
export const receiptLabel = (m: Messages, plan: ChipPlan): string =>
  m[CHIP[plan.kind].label];

/**
 * The chip's accessible name: the full meaning (Q1's words), led by the visible
 * label when the meaning does not already start with it, so the name holds the
 * words a player sees (WCAG 2.5.3, axe's label-content-name-mismatch).
 */
export const receiptName = (m: Messages, plan: ChipPlan): string => {
  const words = m[CHIP[plan.kind].text];
  const meaning =
    plan.endedRoundId === undefined
      ? `${words}: ${m["chip.openLabel"]}`
      : `${words}, ${m["receipt.round"]} ${plan.endedRoundId}: ${m["receipt.openEnded"]}`;
  const label = receiptLabel(m, plan);
  // A trailing ellipsis ("Checking…") is not a word of the label.
  const named = meaning.startsWith(label.replace(/…$/u, ""))
    ? meaning
    : `${label}. ${meaning}`;
  // The return to player the chip shows (the pills, the vertical controller)
  // is in its name too, so what a player sees can be said (WCAG 2.5.3).
  return plan.rtp === undefined
    ? named
    : `${named}. ${m["label.rtpShort"]} ${plan.rtp}%`;
};

/** The player label of a failure's machine code (W-48). */
export const failureText = (m: Messages, plan: ChipPlan): readonly string[] =>
  plan.seededFailure === undefined
    ? [m["fail.unknown"]]
    : [m["fail.player-seed"], failureData(plan.seededFailure)];

export type ChipContext = {
  readonly el: Builder;
  readonly doc: Document;
  readonly m: Messages;
  readonly options: ViewOptions;
  readonly announce: (text: string) => void;
};

const list = (el: Builder, items: readonly string[]): HTMLElement =>
  el(
    "ul",
    { class: "se-checks" },
    items.map(item => el("li", {}, [item])),
  );

/** The popover's content for a plan. */
export const chipContent = (
  context: ChipContext,
  plan: ChipPlan,
): readonly Child[] => {
  const { el, m, options, announce } = context;
  const foot = [
    ...seedDetails(el, m, plan.seeded),
    plan.endedRoundId !== undefined &&
      receiptFoot(el, m, plan.endedRoundId, options, announce),
  ];
  const title = (key: BarMessageKey): HTMLElement =>
    el("h2", { class: "se-popover__title" }, [m[key]]);
  const para = (key: BarMessageKey): HTMLElement => el("p", {}, [m[key]]);
  switch (plan.kind) {
    case "how": {
      return [
        title("pop.how"),
        para("pop.howSeeded"),
        para("pop.howKey"),
        ...foot,
      ];
    }
    case "checking":
    case "checked": {
      const done = plan.kind === "checked";
      return [
        title(done ? "pop.checked" : "pop.checking"),
        ...(plan.seeded === undefined
          ? []
          : [seededChecks(el, m, plan.seeded)]),
        ...foot,
      ];
    }
    default: {
      return [
        title("pop.failed"),
        el("h3", { class: "se-popover__title" }, [m["pop.failedBy"]]),
        list(el, failureText(m, plan)),
        ...foot,
      ];
    }
  }
};

export type ChipView = {
  readonly element: HTMLElement;
  /** Shows the plan; the chip is hidden when there is none. */
  readonly show: (plan: ChipPlan | undefined, context: ChipContext) => void;
};

/** The chip, built once and kept, so an open popover survives an update. */
export const createChipView = (el: Builder, doc: Document): ChipView => {
  let shown: { plan: ChipPlan; context: ChipContext } | undefined;
  let signature = "";
  const button = el("button", {
    type: "button",
    class: "se-chip se-receipt",
    "data-focus-key": "chip",
  });
  const pop: Popover = popover(el, doc, {
    className: "se-chip-anchor",
    // In the pills the receipt is under the menu: its panel opens above the
    // whole ledger, never over the menu (W-57).
    clearOf: ".se-ledger",
    button,
    content: () =>
      shown === undefined ? [] : chipContent(shown.context, shown.plan),
  });
  return Object.freeze({
    element: pop.element,
    show: (plan, context): void => {
      pop.element.hidden = plan === undefined;
      if (plan === undefined) {
        // Nothing of the round stays in the page (a final state, W-44).
        shown = undefined;
        signature = "";
        pop.close();
        pop.refresh();
        return;
      }
      shown = { plan, context };
      const { rtp } = plan;
      const next = JSON.stringify(plan);
      if (next === signature) return;
      signature = next;
      const { m } = context;
      const chip = CHIP[plan.kind];
      button.dataset["kind"] = plan.kind;
      button.setAttribute("aria-label", receiptName(m, plan));
      button.replaceChildren(
        glyph(doc, chip.glyph),
        el("span", { class: "se-receipt__label" }, [receiptLabel(m, plan)]),
        // The return to player beside the label, where the stylesheet shows it
        // (the default bar's pills, W-57, after its short name; the vertical
        // controller, W-104); the round line says it in words. Drawn by the
        // stylesheet from these attributes; the name says it too
        // (`receiptName`).
        rtp === undefined
          ? ""
          : el("span", {
              class: "se-receipt__rtp",
              "aria-hidden": "true",
              "data-rtp": `${rtp}%`,
              "data-key": m["label.rtpShort"],
            }),
        glyph(doc, "chevron"),
      );
      pop.refresh();
    },
  });
};
