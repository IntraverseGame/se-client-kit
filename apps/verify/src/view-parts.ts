// The building blocks of the page's view (V-14, V-31): the player's actions, a
// state's parts, the status badge, and values shown as text, a hash or an
// address in full, monospaced, with a copy control.

import type { CheckStatus, Detail } from "./check-result.ts";
import { visibleText } from "./display-text.ts";
import { type Builder, type Child, icon, type IconName } from "./dom.ts";
import { MESSAGES as M, type MessageKey } from "./messages.ts";

/** The actions the shared building blocks call. */
export type PartActions = {
  readonly retry: () => void;
  /** Writes `text` to the clipboard. */
  readonly copy: (text: string) => Promise<void>;
};

/** The player's actions, wired by the entry point to the controller. */
export type PageActions = PartActions & {
  readonly submit: (text: string) => void;
};

export const HEADING_ID = "vp-heading";
export const FIELD_ID = "vp-round-id";
export const HINT_ID = "vp-round-id-hint";
export const ERROR_ID = "vp-round-id-error";

export type VerdictIcon = Exclude<IconName, "not-checked" | "not-applicable">;

/** What one state shows. */
export type View = {
  readonly heading: string;
  /** A state with a verdict card; the form alone has none (V-28). */
  readonly icon?: VerdictIcon | undefined;
  /** The failure's text, in the `role="alert"` region. */
  readonly alert?: readonly Child[] | undefined;
  /** What the polite region announces (defaults to the heading). */
  readonly polite?: string | undefined;
  /** The state's text and its one control, in the verdict (V-28). */
  readonly lead?: readonly Child[] | undefined;
  /** The icon's name, where its own does not say what the state means. */
  readonly iconLabel?: string | undefined;
  /** What follows the verdict. */
  readonly body?: readonly Child[] | undefined;
};

// A hash, an address, or a signature: shown in full, monospaced, with a copy
// control (V-14).
export const HEX_VALUE = /^0x[0-9a-fA-F]{40,}$/u;

export const ICON_LABEL: Readonly<Record<IconName, MessageKey>> = {
  matches: "icon.matches",
  qualified: "icon.qualified",
  mismatch: "icon.mismatch",
  "not-checked": "icon.notChecked",
  "not-applicable": "icon.notApplicable",
  error: "icon.error",
  info: "icon.info",
  progress: "icon.progress",
};

export const STATUS_TEXT: Readonly<Record<CheckStatus, MessageKey>> = {
  matches: "check.matches",
  mismatch: "check.mismatch",
  "not-checked": "check.notChecked",
  "not-applicable": "check.notApplicable",
};

export type Parts = {
  readonly el: Builder;
  readonly actions: PartActions;
  readonly announce: (text: string) => void;
};

export const iconOf = (
  p: Parts,
  name: IconName,
  label: string = M[ICON_LABEL[name]],
): HTMLElement => icon(p.el, name, label);

/** A status as a pill: glyph, then word (V-31). */
export const badge = (
  p: Parts,
  status: CheckStatus,
  word: string = M[STATUS_TEXT[status]],
): HTMLElement =>
  p.el("span", { class: `vp-badge vp-badge--${status}` }, [
    iconOf(p, status),
    word,
  ]);

/** Text that is read and copied but takes no room. */
export const quiet = (p: Parts, text: string): HTMLElement =>
  p.el("span", { class: "vp-quiet" }, [text]);

/**
 * The copy control (V-14). Its own label says what happened, so the feedback is
 * where the player looks: "Copied", or "Not copied" when the clipboard refused;
 * the polite region says it too. Its name stays led by its label (WCAG 2.5.3).
 * The label stays until the view is rebuilt.
 */
const copyButton = (p: Parts, label: string, text: string): HTMLElement => {
  const copy = p.el(
    "button",
    {
      type: "button",
      class: "vp-copy",
      "aria-label": `${M["action.copy"]} ${label}`,
    },
    [M["action.copy"]],
  );
  const show = (
    copied: "yes" | "no",
    word: MessageKey,
    notice: MessageKey,
  ): void => {
    copy.dataset["copied"] = copied;
    copy.textContent = M[word];
    copy.setAttribute("aria-label", `${M[word]}: ${label}`);
    p.announce(M[notice]);
  };
  copy.addEventListener("click", () => {
    void p.actions.copy(text).then(
      () => {
        show("yes", "action.copiedLabel", "action.copied");
        return true;
      },
      () => {
        show("no", "action.notCopied", "action.notCopiedNotice");
        return false;
      },
    );
  });
  return copy;
};

/** A value in full, monospaced, with a copy control. */
export const copyable = (p: Parts, label: string, text: string): HTMLElement =>
  p.el("span", { class: "vp-value" }, [
    p.el("code", { class: "vp-mono" }, [text]),
    " ",
    copyButton(p, label, text),
  ]);

/** A value as text; a hash or an address as `copyable`. */
export const value = (p: Parts, label: string, text: string): HTMLElement =>
  HEX_VALUE.test(text)
    ? copyable(p, label, text)
    : p.el("span", {}, [visibleText(text)]);

/** One term and value; `prefix` names the value without being shown. */
export const row = (
  p: Parts,
  label: string,
  text: string,
  prefix = "",
): HTMLElement =>
  p.el("div", { class: "vp-row" }, [
    p.el("dt", {}, [
      prefix !== "" && quiet(p, visibleText(prefix)),
      visibleText(label),
    ]),
    p.el("dd", {}, [value(p, `${prefix}${label}`, text)]),
  ]);

export const rows = (
  p: Parts,
  entries: readonly Detail[],
  look = "",
): HTMLElement | undefined =>
  entries.length === 0
    ? undefined
    : p.el(
        "dl",
        { class: `vp-rows ${look}` },
        entries.map(e => row(p, e.label, e.value)),
      );

export const retryButton = (p: Parts, key: MessageKey): HTMLElement => {
  const button = p.el("button", { type: "button", class: "vp-button" }, [
    M[key],
  ]);
  button.addEventListener("click", () => {
    p.actions.retry();
  });
  return button;
};

/** A paragraph: its text children are shown with control characters escaped. */
export const paragraph = (p: Parts, children: readonly Child[]): HTMLElement =>
  p.el(
    "p",
    { class: "vp-text" },
    children.map(child =>
      typeof child === "string" ? visibleText(child) : child,
    ),
  );

/** The items a check did not run, each with why (V-13, V-31). */
export const uncheckedItems = (
  p: Parts,
  items: readonly string[],
): readonly Child[] =>
  items.map(item =>
    p.el("p", { class: "vp-note" }, [badge(p, "not-checked"), " ", item]),
  );
