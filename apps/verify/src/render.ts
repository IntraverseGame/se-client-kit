// The page's view (V-4 to V-14, V-28): one verdict card with a heading, a text
// that says what happened, and at most one control per state. A state change is
// announced through one polite live region, a failure (V-7, V-10, V-11, the
// configuration error) through one `role="alert"` region; both exist from the
// start so assistive technology hears every change. Focus moves to the new
// heading only when the controller says the state follows the player's own
// action. Every value from the API is a text node; links from it are text,
// never followed (V-13).

import { nodes } from "./dom.ts";
import { MESSAGES as M } from "./messages.ts";
import type { PageState, PageView } from "./page-state.ts";
import { reportView } from "./report-view.ts";
import { summaryCard } from "./summary-view.ts";
import { mountVerdictFrame } from "./verdict-frame.ts";
import {
  ERROR_ID,
  FIELD_ID,
  HINT_ID,
  iconOf,
  type PageActions,
  type Parts,
  paragraph,
  retryButton,
  type View,
} from "./view-parts.ts";

type PageParts = Parts & { readonly actions: PageActions };

/** The round id form (V-4), with its error tied to the field when `error`. */
const form = (p: PageParts, text: string, error: boolean): HTMLElement => {
  const describedBy = error ? `${HINT_ID} ${ERROR_ID}` : HINT_ID;
  const input = p.el("input", {
    id: FIELD_ID,
    name: "roundId",
    type: "text",
    class: "vp-input",
    autocomplete: "off",
    autocapitalize: "off",
    spellcheck: "false",
    inputmode: "text",
    "aria-describedby": describedBy,
    ...(error ? { "aria-invalid": "true" } : {}),
  });
  input.value = text;
  const element = p.el("form", { class: "vp-form", novalidate: "" }, [
    p.el("label", { for: FIELD_ID }, [M["form.label"]]),
    p.el("div", { class: "vp-field" }, [
      input,
      p.el("button", { type: "submit", class: "vp-button" }, [
        M["form.submit"],
      ]),
    ]),
    error &&
      p.el("p", { id: ERROR_ID, class: "vp-field-error" }, [
        iconOf(p, "error"),
        " ",
        M["form.error"],
      ]),
    p.el("p", { id: HINT_ID, class: "vp-hint" }, [M["form.hint"]]),
  ]);
  element.addEventListener("submit", event => {
    event.preventDefault();
    p.actions.submit(input.value);
  });
  return element;
};

const viewOf = (p: PageParts, state: PageState): View => {
  switch (state.kind) {
    case "starting":
      return {
        heading: M["starting.heading"],
        icon: "progress",
        lead: [paragraph(p, [M["starting.text"]])],
      };
    case "config-error":
      return {
        heading: M["configError.heading"],
        icon: "error",
        alert: [
          paragraph(p, [
            M[state.retryable ? "configError.retryText" : "configError.text"],
          ]),
        ],
        lead: state.retryable ? [retryButton(p, "action.tryAgain")] : [],
      };
    case "form":
      return {
        heading: M["form.heading"],
        polite: state.error ? M["form.error"] : M["form.heading"],
        lead: [
          paragraph(p, [M["form.intro"]]),
          form(p, state.text, state.error),
        ],
      };
    case "loading":
      return {
        heading: M["loading.heading"],
        icon: "progress",
        polite: M["loading.text"],
        body: [summaryCard(p, state.roundId)],
      };
    case "report":
      return reportView(p, state.report);
    case "not-found":
      return {
        heading: M["notFound.heading"],
        icon: "info",
        lead: [paragraph(p, [M["notFound.text"]])],
        body: [summaryCard(p, state.roundId), form(p, "", false)],
      };
    case "api-error":
      return {
        heading: M["apiError.heading"],
        icon: "error",
        alert: [paragraph(p, [M["apiError.text"]])],
        lead: [retryButton(p, "action.tryAgain")],
        body: [summaryCard(p, state.roundId)],
      };
    default:
      // "unreachable"
      return {
        heading: M["unreachable.heading"],
        icon: "error",
        alert: [
          paragraph(p, [M["unreachable.text"]]),
          state.offline && paragraph(p, [M["unreachable.offline"]]),
        ],
        lead: [retryButton(p, "action.tryAgain")],
        body: [summaryCard(p, state.roundId)],
      };
  }
};

/**
 * Mounts the page into `host` and returns its view. The live regions are
 * created once, here, and only their contents change.
 */
export const mountPage = (
  doc: Document,
  host: Element,
  actions: PageActions,
): PageView => {
  const { parts, body, showVerdict } = mountVerdictFrame(doc, host, actions);

  return {
    show: (state, focus) => {
      const hadFocus =
        doc.activeElement !== null && host.contains(doc.activeElement);
      const view = viewOf(parts, state);
      const heading = showVerdict(view, M["page.title"]);
      body.replaceChildren(...nodes(view.body ?? []));
      if (focus) {
        heading.focus();
      } else if (state.kind === "form" && state.error && hadFocus) {
        // A refused submit keeps the player in the field, now described by its error.
        host.querySelector<HTMLElement>(`#${FIELD_ID}`)?.focus();
      }
    },
  };
};
