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

const withoutChildren = (node: Node): Node => node.cloneNode(false);

/**
 * Shows `next` in `parent`, keeping every child that did not change and every
 * unchanged row of a definition list: the reader's place in them stays.
 */
export const replaceChanged = (
  parent: Element,
  next: readonly (Node | string)[],
): void => {
  const shown = [...parent.childNodes];
  const built = next.filter(child => typeof child !== "string");
  if (shown.length !== next.length || built.length !== next.length) {
    parent.replaceChildren(...next);
    return;
  }
  built.forEach((node, at) => {
    const was = shown[at];
    if (was === undefined || was.isEqualNode(node)) return;
    if (
      was instanceof HTMLDListElement &&
      withoutChildren(was).isEqualNode(withoutChildren(node))
    ) {
      replaceChanged(was, [...node.childNodes]);
    } else {
      was.replaceWith(node);
    }
  });
};

export type IconName =
  | "matches"
  | "qualified"
  | "mismatch"
  | "not-checked"
  | "not-applicable"
  | "error"
  | "info"
  | "progress";

// V-34: text characters only; the spinner is CSS. The one SVG is the chevron.
const GLYPHS: Readonly<Record<IconName, string>> = {
  matches: "✓",
  qualified: "!",
  mismatch: "✕",
  "not-checked": "–",
  "not-applicable": "–",
  error: "!",
  info: "i",
  progress: "",
};

/** The disclosure's chevron: an SVG drawn in the text colour (V-30). */
export const chevron = (el: Builder): HTMLElement => {
  const holder = el("span", { class: "vp-chevron", "aria-hidden": "true" });
  const ns = "http://www.w3.org/2000/svg";
  const svg = holder.ownerDocument.createElementNS(ns, "svg");
  const path = holder.ownerDocument.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 16 16");
  path.setAttribute("d", "m4 6 4 4 4-4");
  svg.append(path);
  holder.append(svg);
  return holder;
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
