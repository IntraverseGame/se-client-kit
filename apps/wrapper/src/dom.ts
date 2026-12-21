// DOM helpers of the Wrapper's UI. Elements are built with `createElement`,
// attributes with `setAttribute`, and text with text nodes only: no markup
// string and no inline style, so every value from the network is text and the
// Content Security Policy holds.

import { glyph, icon, type IconName } from "./icons.ts";
import type { MessageKey, Messages } from "./messages.ts";
import { amountNodes } from "./round-amounts.ts";
import type { ShownAmount } from "./round-input.ts";

/** A child of an element; `undefined` and `false` are left out. */
export type Child = Node | string | undefined | false;

export const STATUS_HEADING_ID = "se-status-heading";
export const ALERT_HEADING_ID = "se-alert-heading";
/** The note line above the bar (W-57): what the status heading says more of. */
export const NOTE_ID = "se-note";
/** The stage's cover heading (W-57), the alert's when the cover owns it. */
export const COVER_HEADING_ID = "se-cover-heading";

/**
 * What the control bar's slots hold (W-57, RFC-005): the status line, the note
 * line's words (each a line, shown in full above the bar), the bet stepper, the
 * start slot's control (the start control, the cash-out, "check again", or the
 * pick prompt), the vertical controller's Manual / Auto switch (`mode`, over
 * the bet) and run settings (`settings`, under it; W-104), and the round line.
 * The alert line, the balance, the chip, and the menu are bar-view.ts's own.
 */
export type BarParts = {
  readonly status: readonly Child[];
  readonly note: readonly string[];
  readonly bet: readonly Child[];
  readonly controls: readonly Child[];
  readonly mode?: readonly Child[];
  readonly settings?: readonly Child[];
  /** The split controller's autoplay control, beside Turbo rather than Play. */
  readonly autoplay?: HTMLElement;
  readonly round: readonly Child[];
};

export const EMPTY_BAR: BarParts = Object.freeze({
  status: Object.freeze([]),
  note: Object.freeze([]),
  bet: Object.freeze([]),
  controls: Object.freeze([]),
  round: Object.freeze([]),
});

/** An element factory bound to a document. */
export const elementBuilder = (doc: Document) => {
  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attributes: Readonly<Record<string, string>> = {},
    children: readonly Child[] = [],
  ): HTMLElementTagNameMap[K] => {
    const element = doc.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, value);
    }
    for (const child of children) {
      if (child !== undefined && child !== false) {
        element.append(child);
      }
    }
    return element;
  };
  return el;
};

export type Builder = ReturnType<typeof elementBuilder>;

/**
 * A link that opens in a new browsing context with no opener or referrer; an
 * arrow at its end shows it leaves the page (its text says so too). With
 * `short`, its words sit in a span beside a shorter form, hidden from assistive
 * technology, that a narrow layout may show instead; its name stays the full
 * words.
 */
export const externalLink = (
  el: Builder,
  m: Messages,
  href: string,
  key: MessageKey,
  focusKey: string,
  short?: MessageKey,
): HTMLAnchorElement => {
  const link = el(
    "a",
    {
      class: "se-link",
      href,
      target: "_blank",
      rel: "noopener noreferrer",
      "data-focus-key": focusKey,
    },
    [
      short === undefined
        ? m[key]
        : el("span", { class: "se-link__text" }, [m[key]]),
      short !== undefined &&
        el("span", { class: "se-link__short", "aria-hidden": "true" }, [
          m[short],
        ]),
      " ",
      el("span", { class: "se-visually-hidden" }, [m["notice.opensInNewTab"]]),
    ],
  );
  link.append(glyph(link.ownerDocument, "external"));
  return link;
};

export const heading = (
  el: Builder,
  doc: Document,
  level: "h1" | "h2",
  id: string,
  text: string,
  iconName: IconName | undefined,
  iconLabel: string,
): HTMLElement =>
  el(
    level,
    {
      ...(id === "" ? {} : { id }),
      class: "se-heading",
      tabindex: "-1",
    },
    [
      iconName === undefined ? undefined : icon(doc, iconName, iconLabel),
      el("span", {}, [text]),
    ],
  );

export const field = (el: Builder, label: string, value: string): HTMLElement =>
  el("p", { class: "se-field" }, [
    el("span", { class: "se-field__label" }, [label]),
    " ",
    el("span", { class: "se-field__value" }, [value]),
  ]);

/** How the balance line shows (W-34): plain, updating, or beating. */
export type BalanceLook = "plain" | "updating" | "beating";

/**
 * The bar's balance line (W-34, W-57): the latest balance the page has read,
 * `bet.balance` of its Snapshot shown by `amountNodes` (its `formatted` figure,
 * then its currency code), never one the Wrapper works out. While it is
 * `updating` (a round's result came from its start's answer, W-86, or a round
 * ended with no read to show it over, W-100) assistive technology is told
 * "updating", in text only it reads; the figure stays still. While it is
 * `beating` (a round is in play) it beats slowly, like a heartbeat, in colour
 * alone (`.se-beat`, styles.css), and is told the same. Under reduced motion
 * the beat stops. The figure is the same text in every look, so the line never
 * changes size.
 */
export const balanceField = (
  el: Builder,
  m: Messages,
  figure: Pick<ShownAmount, "formatted" | "unit"> | string,
  look: BalanceLook,
): HTMLElement =>
  el(
    "p",
    look === "plain"
      ? { class: "se-field" }
      : { class: "se-field", "data-updating": "true" },
    [
      el("span", { class: "se-field__label" }, [m["label.balance"]]),
      " ",
      el(
        "span",
        {
          class:
            look === "beating" ? "se-field__value se-beat" : "se-field__value",
        },
        amountNodes(el, figure),
      ),
      // A held balance's figure already says it is updating (W-101).
      look !== "plain" &&
        figure !== m["label.balanceUpdating"] &&
        el("span", { class: "se-visually-hidden" }, [
          ` ${m["label.balanceUpdating"]}`,
        ]),
    ],
  );

/** The badge that tells play money (W-102): visible text, never colour alone. */
export const demoBadge = (el: Builder, m: Messages): HTMLElement =>
  el("span", { class: "se-demo-badge" }, [m["demo.badge"]]);

/** How many characters of a round id the round line shows (W-57). */
const ROUND_ID_SHOWN = 8;

/**
 * A round id as the round line shows it (W-57): "…" and its last eight
 * characters (a UUIDv7's first ones are its timestamp, the same for rounds
 * close in time); an id that short or shorter is shown whole.
 */
export const shortRoundId = (roundId: string): string =>
  roundId.length <= ROUND_ID_SHOWN
    ? roundId
    : `…${roundId.slice(-ROUND_ID_SHOWN)}`;

/**
 * A round id, labelled, as text (W-39, W-41, W-57). The round line shows it
 * shortened (`shortRoundId`); the full id is its title and the text an
 * assistive technology reads (visually hidden), and the copy control copies the
 * full id (round-id-view.ts).
 */
export const roundIdField = (
  el: Builder,
  label: string,
  roundId: string,
): HTMLElement => {
  const shown = shortRoundId(roundId);
  return el("p", { class: "se-field" }, [
    el("span", { class: "se-field__label" }, [label]),
    " ",
    el("code", { class: "se-round-id", title: roundId }, [
      shown === roundId
        ? roundId
        : el("span", { "aria-hidden": "true" }, [shown]),
      shown !== roundId &&
        el("span", { class: "se-visually-hidden" }, [roundId]),
    ]),
  ]);
};

export const button = (
  el: Builder,
  label: string,
  focusKey: string,
  onClick: () => void,
  disabled = false,
): HTMLButtonElement => {
  const element = el(
    "button",
    { type: "button", class: "se-button", "data-focus-key": focusKey },
    [label],
  );
  element.disabled = disabled;
  element.addEventListener("click", onClick);
  return element;
};

/** The control of `section` with this focus key: compared, not selected. */
export const withFocusKey = (
  section: HTMLElement,
  key: string | undefined,
): HTMLElement | undefined =>
  key === undefined
    ? undefined
    : [...section.querySelectorAll<HTMLElement>("[data-focus-key]")].find(
        element => element.dataset["focusKey"] === key,
      );

/**
 * Replaces a section's content, keeping the focused control focused. A control
 * that may leave the content (a row of a list that scrolls on) names, in
 * `data-focus-fallback`, the key of one that stays; the focus goes there when
 * its own key is gone, instead of falling to the page.
 */
export const replace = (
  doc: Document,
  section: HTMLElement,
  children: readonly Child[],
): void => {
  const active = doc.activeElement;
  const held =
    active instanceof HTMLElement && section.contains(active)
      ? active.dataset
      : undefined;
  const [focusKey, fallbackKey] = [held?.["focusKey"], held?.["focusFallback"]];
  section.replaceChildren(
    ...children.filter(
      (child): child is Node | string => child !== undefined && child !== false,
    ),
  );
  (
    withFocusKey(section, focusKey) ?? withFocusKey(section, fallbackKey)
  )?.focus({ preventScroll: true });
};

/** Re-renders a section only when what it shows changed. */
export type Sections = (
  target: HTMLElement,
  signature: string,
  children: () => readonly Child[],
) => boolean;

/** The sections of one view, each re-rendered only when its signature moves. */
export const createSections = (doc: Document): Sections => {
  const signatures = new Map<HTMLElement, string>();
  return (target, signature, children) => {
    if (signatures.get(target) === signature) return false;
    signatures.set(target, signature);
    replace(doc, target, children());
    return true;
  };
};
