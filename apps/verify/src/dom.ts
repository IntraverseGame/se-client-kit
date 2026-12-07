// DOM helpers of the verify page. Elements are built with `createElement`,
// attributes with `setAttribute`, and text with text nodes only: no markup
// string, no `innerHTML`, and no inline style, so every value from the network
// is text and the page's policy (Trusted Types required) holds.

/** A child of an element; `undefined` and `false` are left out. */
export type Child = Node | string | undefined | false;

/** The children that are there. */
export const nodes = (children: readonly Child[]): (Node | string)[] =>
  children.filter(
    (child): child is Node | string => child !== undefined && child !== false,
  );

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
    element.append(...nodes(children));
    return element;
  };
  return el;
};

export type Builder = ReturnType<typeof elementBuilder>;

export type IconName =
  | "matches"
  | "mismatch"
  | "unverified"
  | "not-checked"
  | "not-applicable"
  | "error"
  | "info"
  | "progress";

// V-34: text characters only, no image or SVG; the spinner is CSS.
const GLYPHS: Readonly<Record<IconName, string>> = {
  matches: "✓",
  mismatch: "✕",
  unverified: "!",
  "not-checked": "–",
  "not-applicable": "–",
  error: "!",
  info: "i",
  progress: "",
};

/**
 * A glyph with the text alternative `label` (`role="img"`): match and mismatch
 * never rest on colour alone (V-14).
 */
export const icon = (el: Builder, name: IconName, label: string): HTMLElement =>
  el(
    "span",
    {
      class: `vp-icon vp-icon--${name}`,
      role: "img",
      "aria-label": label,
    },
    [GLYPHS[name]],
  );
