// The two lists of the verifier status page: the open mismatches (V-44) and the
// declared delays (V-49). Every value from the API is a text node.

import { visibleText } from "./display-text.ts";
import type { Child } from "./dom.ts";
import { RECORDS as R } from "./messages-records.ts";
import { STATUS as S } from "./messages-status.ts";
import { normalizeRoundId, roundUrl } from "./round-id.ts";
import type { VerifierStatus } from "./status-body.ts";
import { formatCount, formatTime } from "./status-format.ts";
import { type Parts, paragraph } from "./view-parts.ts";

const hint = (p: Parts, label: string, value: string): Child =>
  p.el("p", { class: "vp-hint" }, [`${label} ${visibleText(value)}`]);

const roundName = (p: Parts, verifyBaseUrl: string, id: string): Child =>
  normalizeRoundId(id) === id
    ? p.el("a", { class: "vp-mono", href: roundUrl(verifyBaseUrl, id) }, [id])
    : p.el("span", { class: "vp-mono" }, [visibleText(id)]);

export const mismatchList = (
  p: Parts,
  { count, rounds }: VerifierStatus["mismatches"],
  verifyBaseUrl: string,
): readonly Child[] => [
  p.el("h2", {}, [S.open]),
  paragraph(p, [S.listText]),
  count > rounds.length &&
    paragraph(p, [
      `${S.listCut} ${formatCount(rounds.length)} ${S.of} ${formatCount(count)}.`,
    ]),
  p.el(
    "ol",
    { class: "vp-checks vp-card" },
    rounds.map(({ roundId, check, firstSeenAt }) =>
      p.el("li", { class: "vp-check vp-found" }, [
        roundName(p, verifyBaseUrl, roundId),
        hint(p, S.check, check),
        hint(p, S.firstSeen, formatTime(firstSeenAt)),
      ]),
    ),
  ),
];

export const incidentList = (
  p: Parts,
  incidents: NonNullable<VerifierStatus["incidents"]>,
): readonly Child[] => [
  p.el("h2", {}, [R.incidents]),
  paragraph(p, [R.incidentsText]),
  p.el(
    "ul",
    { class: "vp-checks vp-card" },
    incidents.map(({ kind, declaredAt, endsAt }) =>
      p.el("li", { class: "vp-check vp-found" }, [
        p.el("span", {}, [R.incidentKind[kind]]),
        hint(p, R.declared, formatTime(declaredAt)),
        hint(p, R.ends, formatTime(endsAt)),
      ]),
    ),
  ),
];
