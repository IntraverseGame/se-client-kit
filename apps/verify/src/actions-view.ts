// What check 10 shows of the signed actions (V-23): the statement that the
// round's action key signed them, only when the check matches (never "the
// player signed"); the items not checked; and an ordered list of at most
// `MAX_DISPLAYED_ACTIONS` actions with the count of the omitted ones. Every
// value is text, never markup. The comparisons are the check's own.

import type { ActionRowShown, ActionsShown } from "./check-result.ts";
import { visibleText } from "./display-text.ts";
import type { Child } from "./dom.ts";
import { MESSAGES as M } from "./messages.ts";
import { iconOf, type Parts, paragraph, rows } from "./view-parts.ts";

const signer = (a: ActionRowShown, key: string): string => {
  if (a.signedBy === "key") return M["actions.signedByKey"];
  if (a.signedBy === "unchecked") return M["actions.unauthenticated"];
  return `${M["actions.signedByOther"]} ${a.recovered ?? M["actions.refused"]}, ${M["actions.expected"]} ${key}`;
};

export const actionsPart = (
  p: Parts,
  shown: ActionsShown,
  matches: boolean,
): readonly Child[] => [
  ...(matches
    ? [
        paragraph(p, [M["actions.statement"]]),
        rows(p, [{ label: M["actions.key"], value: shown.key }]),
      ]
    : []),
  ...shown.unchecked.map(item =>
    p.el("p", { class: "vp-text vp-unchecked" }, [
      iconOf(p, "not-checked"),
      " ",
      item,
    ]),
  ),
  shown.rows.length === 0
    ? undefined
    : p.el(
        "ol",
        { class: "vp-actions", "aria-label": M["actions.heading"] },
        shown.rows.map(a =>
          p.el("li", {}, [
            `${String(a.sequence)}. ${a.kind}: `,
            p.el("code", { class: "vp-mono" }, [visibleText(a.text)]),
            `, ${signer(a, shown.key)}`,
          ]),
        ),
      ),
  shown.total > shown.rows.length
    ? paragraph(p, [
        `${M["actions.omitted"]} ${String(shown.total - shown.rows.length)}`,
      ])
    : undefined,
];
