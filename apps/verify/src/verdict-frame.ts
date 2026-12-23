// The verdict card and the page's two live regions (V-14, V-28), created once
// so assistive technology hears every change; only their contents change.

import { type Builder, elementBuilder, nodes } from "./dom.ts";
import {
  HEADING_ID,
  iconOf,
  type PartActions,
  type Parts,
  type VerdictIcon,
  type View,
} from "./view-parts.ts";

// V-28: which of the five cards a state's glyph sits in.
const TONE: Readonly<
  Record<VerdictIcon, "ok" | "qualified" | "bad" | "info" | "busy">
> = {
  matches: "ok",
  qualified: "qualified",
  mismatch: "bad",
  error: "bad",
  info: "info",
  progress: "busy",
};

export type VerdictFrame<A extends PartActions> = {
  readonly el: Builder;
  readonly parts: Parts & { readonly actions: A };
  readonly body: HTMLElement;
  /** Shows the card and announces it; returns the new heading. */
  readonly showVerdict: (
    view: Omit<View, "body">,
    pageTitle: string,
  ) => HTMLElement;
};

export const mountVerdictFrame = <A extends PartActions>(
  doc: Document,
  host: Element,
  actions: A,
): VerdictFrame<A> => {
  const el = elementBuilder(doc);
  const mark = el("div", { class: "vp-mark" });
  const head = el("div");
  const alert = el("div", { role: "alert" });
  const polite = el("p", {
    "aria-live": "polite",
    "aria-atomic": "true",
    class: "vp-visually-hidden",
  });
  const lead = el("div");
  const verdict = el("div", {}, [
    mark,
    el("div", {}, [head, alert, polite, lead]),
  ]);
  const body = el("div", { class: "vp-body" });
  host.replaceChildren(verdict, body);
  const announce = (text: string): void => {
    polite.textContent = text;
  };
  const parts = { el, actions, announce };

  return {
    el,
    parts,
    body,
    showVerdict: (view, pageTitle) => {
      const heading = el(
        "h1",
        { id: HEADING_ID, class: "vp-heading", tabindex: "-1" },
        [view.heading],
      );
      verdict.className =
        view.icon === undefined
          ? "vp-verdict"
          : `vp-verdict vp-card vp-verdict--${TONE[view.icon]}`;
      mark.replaceChildren(
        ...(view.icon === undefined
          ? []
          : [iconOf(parts, view.icon, view.iconLabel)]),
      );
      head.replaceChildren(heading);
      alert.replaceChildren(...nodes(view.alert ?? []));
      announce(view.alert === undefined ? (view.polite ?? view.heading) : "");
      lead.replaceChildren(...nodes(view.lead ?? []));
      doc.title = `${view.heading} | ${pageTitle}`;
      return heading;
    },
  };
};
