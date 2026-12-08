// A check's row (V-30): what it did not establish is never in its panel.

import { actionsPart } from "./actions-view.ts";
import type { CheckResult } from "./check-result.ts";
import { delegationPart } from "./delegation-view.ts";
import { visibleText } from "./display-text.ts";
import { type Child, nodes } from "./dom.ts";
import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import {
  badge,
  type Parts,
  quiet,
  row,
  rows,
  uncheckedItems,
} from "./view-parts.ts";

const comparison = (p: Parts, c: Comparison): HTMLElement => {
  const status = c.matches ? "matches" : "mismatch";
  const prefix = `${c.name}, `;
  const evidence = row(
    p,
    c.labels?.evidence ?? M["checks.evidence"],
    c.evidence ?? M["checks.absent"],
    prefix,
  );
  if (!c.matches) evidence.classList.add("vp-differs");
  return p.el("div", { class: `vp-comparison vp-comparison--${status}` }, [
    p.el("p", { class: "vp-comparison__name" }, [
      p.el("span", {}, [visibleText(c.name)]),
      ": ",
      badge(p, status),
    ]),
    p.el("dl", { class: "vp-rows" }, [
      row(
        p,
        c.labels?.recomputed ?? M["checks.recomputed"],
        c.recomputed ?? M["checks.absent"],
        prefix,
      ),
      evidence,
    ]),
  ]);
};

const detailOf = (p: Parts, result: CheckResult): readonly (Node | string)[] =>
  nodes([
    ...result.comparisons.map(c => comparison(p, c)),
    rows(p, result.details ?? []),
    ...(result.delegation === undefined
      ? []
      : delegationPart(p, result.delegation)),
    ...(result.actions === undefined
      ? []
      : actionsPart(p, result.actions, result.status === "matches")),
  ]);

/** The row's heading, a button when it opens a panel, and that panel. */
const rowAndPanel = (p: Parts, result: CheckResult): readonly Child[] => {
  const cells = [
    p.el("span", { class: "vp-num" }, [String(result.id), quiet(p, ".")]),
    " ",
    p.el("span", { class: "vp-title" }, [result.title, quiet(p, ":")]),
    " ",
    badge(p, result.status),
  ];
  const detail = detailOf(p, result);
  if (detail.length === 0) {
    return [p.el("h3", {}, [p.el("span", { class: "vp-check__row" }, cells)])];
  }
  const id = `vp-check-${String(result.id)}`;
  const panel = p.el("div", { class: "vp-panel", id }, detail);
  const chevron = p.el("span", { class: "vp-chevron", "aria-hidden": "true" });
  const toggle = p.el(
    "button",
    { type: "button", class: "vp-check__row", "aria-controls": id },
    [...cells, chevron],
  );
  const show = (open: boolean): void => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    chevron.textContent = open ? "▴" : "▾";
  };
  show(result.status === "mismatch");
  toggle.addEventListener("click", () => {
    show(panel.hidden === true);
  });
  return [p.el("h3", {}, [toggle]), panel];
};

const check = (p: Parts, result: CheckResult): HTMLElement => {
  const [heading, panel] = rowAndPanel(p, result);
  return p.el("li", { class: `vp-check vp-check--${result.status}` }, [
    heading,
    result.note !== undefined &&
      p.el("p", { class: "vp-note" }, [visibleText(result.note)]),
    result.explorerUrl !== undefined &&
      p.el("p", { class: "vp-note" }, [
        p.el(
          "a",
          {
            href: result.explorerUrl,
            rel: "noopener noreferrer",
            target: "_blank",
          },
          [M["block.explorer"]],
        ),
      ]),
    ...uncheckedItems(p, result.unchecked ?? []),
    panel,
    ...(result.caveats ?? []).map(caveat =>
      p.el("p", { class: "vp-note" }, [visibleText(caveat)]),
    ),
  ]);
};

export const checksList = (
  p: Parts,
  checks: readonly CheckResult[],
): readonly Child[] => [
  p.el("h2", {}, [M["checks.heading"]]),
  p.el(
    "ol",
    { class: "vp-checks vp-card" },
    checks.map(c => check(p, c)),
  ),
];
