// Test-only: finds a line that says something was not established (not checked,
// compared, read, or recomputed, still pending, or taken as given) inside a
// check's panel, where a closed row would hide it (V-30).

import type { CheckResult } from "../check-result.ts";
import { MESSAGES as M } from "../messages.ts";
import type { RoundReport } from "../round-report.ts";
import { report } from "./page.ts";
import { outsidePanel } from "./render.ts";

/** A name, a report the checks produce, and lines it must show. */
export type Case = readonly [
  string,
  () => Promise<RoundReport>,
  readonly string[],
];

/** A report whose one check is `result`. */
export const only = (result: CheckResult): RoundReport =>
  report({ kind: "matches" }, { checks: [result] });

const NOT_ESTABLISHED =
  /not (?:checked|compared|recomputed|verified|authenticated|read\b|that\b|in this page's list)|is pending|does not (?:show|apply|say)|as given|no answer|was skipped|does not serve|has a gap|cannot|could not/iu;

/** A word a panel may repeat on a value, only while the row says it outside. */
const SAID_OUTSIDE: readonly (readonly [string, string])[] = [
  [M["delegation.acceptedAt"], M["delegation.means"]],
  [`acceptedAt (${M["delegation.asGiven"]})`, M["delegation.means"]],
  [M["delegation.unlisted"], M["delegation.unlistedItem"]],
  [M["actions.unauthenticated"], M["actions.overLimit"]],
];

const textsOf = (node: Node): readonly string[] =>
  node instanceof Text
    ? [node.data]
    : [...node.childNodes].flatMap(child => textsOf(child));

/** The panel's lines of `item` that must be outside it. */
export const buriedLines = (item: Element): readonly string[] => {
  const panel = item.querySelector(".vp-panel");
  if (panel === null) return [];
  const outside = outsidePanel(item).text;
  return textsOf(panel).filter(text => {
    const rest = SAID_OUTSIDE.reduce(
      (left, [word, said]) =>
        outside.includes(said) ? left.split(word).join("") : left,
      text,
    );
    return NOT_ESTABLISHED.test(rest);
  });
};
