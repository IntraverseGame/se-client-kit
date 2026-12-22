// The default bar's alert is an accordion (W-57): its heading first, its
// detail and reference behind this disclosure. The alert line remembers the
// error the player opened, by its key (`keepAlertOpen`, state-views.ts).

import { markOverflow } from "./bar-slots.ts";
import type { Builder } from "./dom.ts";
import { glyph } from "./icons.ts";
import type { Messages } from "./messages.ts";

/** The alert's disclosure: shows or folds its detail and reference. */
export const alertToggle = (
  el: Builder,
  doc: Document,
  m: Messages,
  key: string,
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
    if (open) line.dataset["openFor"] = key;
    else delete line.dataset["openFor"];
    // Opened, a long alert may pass its height and scroll: it is a tab stop
    // exactly while it overflows (W-57), checked again now.
    markOverflow(line);
  });
  return toggle;
};
