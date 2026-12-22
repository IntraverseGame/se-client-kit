// The default bar's alert is an accordion (W-57): its heading first, its
// detail and reference behind this disclosure. The alert line remembers the
// heading of the error the player opened (`keepAlertOpen`, state-views.ts).

import type { Builder } from "./dom.ts";
import { glyph } from "./icons.ts";
import type { Messages } from "./messages.ts";

/** The alert's disclosure: shows or folds its detail and reference. */
export const alertToggle = (
  el: Builder,
  doc: Document,
  m: Messages,
  heading: string,
): HTMLButtonElement => {
  const toggle = el(
    "button",
    {
      type: "button",
      class: "se-alert__toggle",
      "aria-expanded": "false",
      "aria-label": m["action.alertDetails"],
      "data-focus-key": "alert-details",
    },
    [glyph(doc, "chevron")],
  );
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    const line = toggle.closest<HTMLElement>(".se-alert");
    if (line === null) return;
    if (open) line.dataset["openFor"] = heading;
    else delete line.dataset["openFor"];
  });
  return toggle;
};
