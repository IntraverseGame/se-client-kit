// The verifier status page's view (V-43 to V-45). Each part is rebuilt only
// when what it says changed, so a refresh neither repeats an announcement nor
// takes the reader's focus. Every value from the API is a text node.

import { visibleText } from "./display-text.ts";
import { type Child, nodes } from "./dom.ts";
import { STATUS as S, STATUS_RESULT } from "./messages-status.ts";
import { MESSAGES as M } from "./messages.ts";
import { normalizeRoundId, roundUrl } from "./round-id.ts";
import type { VerifierStatus } from "./status-body.ts";
import { formatCount, formatDuration, formatTime } from "./status-format.ts";
import type { StatusState, StatusView } from "./status-page.ts";
import { mountVerdictFrame } from "./verdict-frame.ts";
import {
  type PartActions,
  type Parts,
  paragraph,
  retryButton,
  rows,
  type VerdictIcon,
} from "./view-parts.ts";

/** What the verdict card says, as data, so two answers can be compared. */
type Verdict = {
  readonly heading: string;
  readonly icon: VerdictIcon;
  readonly text?: string;
  /** The report's own time, apart from the answer's age (V-44). */
  readonly reported?: string;
  readonly retry?: boolean;
};

// Not clean: a zero over no round, or over a full check older than `ok` allows.
const shownState = (
  { state, coverage }: VerifierStatus,
  outdated: boolean,
): keyof typeof STATUS_RESULT | "mismatch" => {
  if (state !== "ok") return state;
  if (coverage.roundsChecked === 0) return "empty";
  return outdated ? "stale" : "ok";
};

const resultOf = (status: VerifierStatus, outdated: boolean): Verdict => {
  const { mismatches, lastSweep } = status;
  const reported = `${S.sweep}: ${timeOrNone(lastSweep.completedAt)}.`;
  const shown = shownState(status, outdated);
  if (shown === "mismatch") {
    return {
      heading: S.mismatchHeading,
      icon: "mismatch",
      text: `${S.open}: ${formatCount(mismatches.count)}. ${S.mismatchText}`,
      reported,
    };
  }
  const [heading, text] = STATUS_RESULT[shown];
  // Never the proof's look: a reported `ok` is not this browser's result (V-43).
  return { heading, icon: "info", text, reported };
};

const verdictOf = (state: StatusState): Verdict => {
  switch (state.kind) {
    case "reading":
      return { heading: S.readingHeading, icon: "progress" };
    case "config-error":
      return {
        heading: M["configError.heading"],
        icon: "error",
        text: M[state.retryable ? "configError.retryText" : "configError.text"],
        retry: state.retryable,
      };
    case "unavailable":
      return {
        heading: S.unavailableHeading,
        icon: "error",
        text: S.unavailableText,
        retry: true,
      };
    default:
      return resultOf(state.status, state.outdated);
  }
};

const roundName = (p: Parts, verifyBaseUrl: string, id: string): Child =>
  normalizeRoundId(id) === id
    ? p.el("a", { class: "vp-mono", href: roundUrl(verifyBaseUrl, id) }, [id])
    : p.el("span", { class: "vp-mono" }, [visibleText(id)]);

const mismatchList = (
  p: Parts,
  { count, rounds }: VerifierStatus["mismatches"],
  verifyBaseUrl: string,
): readonly Child[] => {
  const hint = (label: string, value: string): Child =>
    p.el("p", { class: "vp-hint" }, [`${label} ${visibleText(value)}`]);
  return [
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
          hint(S.check, check),
          hint(S.firstSeen, formatTime(firstSeenAt)),
        ]),
      ),
    ),
  ];
};

const timeOrNone = (at: Date | undefined): string =>
  at === undefined ? S.none : formatTime(at);

const coverageCard = (
  p: Parts,
  { coverage: c, lastSweep, tail, kernel }: VerifierStatus,
): readonly Child[] => {
  const uncounted = c.roundsInScope - c.roundsChecked - c.roundsUnchecked;
  const facts: readonly (readonly [string, string | undefined])[] = [
    [
      S.covered,
      c.scopeFrom === undefined || c.scopeTo === undefined
        ? S.none
        : `${S.from} ${formatTime(c.scopeFrom)} ${S.to} ${formatTime(c.scopeTo)}, ${S.newest}`,
    ],
    [S.inScope, formatCount(c.roundsInScope)],
    [S.checked, formatCount(c.roundsChecked)],
    [S.unchecked, formatCount(c.roundsUnchecked)],
    [S.uncounted, uncounted > 0 ? formatCount(uncounted) : undefined],
    [
      S.oldest,
      c.oldestUncheckedSeconds === 0
        ? S.noneWaiting
        : formatDuration(c.oldestUncheckedSeconds),
    ],
    [S.sweep, timeOrNone(lastSweep.completedAt)],
    [
      S.sweepDuration,
      lastSweep.durationSeconds === undefined
        ? undefined
        : formatDuration(lastSweep.durationSeconds),
    ],
    [S.tail, timeOrNone(tail.completedAt)],
    [S.lag, formatDuration(tail.lagSeconds)],
    [M["round.kernelVersion"], String(kernel.version)],
  ];
  return [
    p.el("h2", {}, [S.coverage]),
    paragraph(p, [`${S.scope} ${c.scope}`]),
    rows(
      p,
      facts.flatMap(([label, value]) =>
        value === undefined ? [] : [{ label, value }],
      ),
      "vp-card vp-summary",
    ),
  ];
};

const withoutChildren = (node: Node): Node => node.cloneNode(false);

/**
 * Shows `next` in `parent`, keeping every child that did not change and every
 * unchanged row of a definition list: the reader's place in them stays.
 */
const replaceChanged = (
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

/** Updates `element` only when `key`, what it is built from, changed. */
const region = (element: Element) => {
  let last: string | undefined;
  return (key: unknown, build: () => readonly Child[]): void => {
    const next = JSON.stringify(key);
    if (next === last) return;
    last = next;
    replaceChanged(element, nodes(build()));
  };
};

export const mountStatusPage = (
  doc: Document,
  host: Element,
  actions: PartActions,
): StatusView => {
  const { el, parts, body, showVerdict } = mountVerdictFrame(
    doc,
    host,
    actions,
  );
  const age = el("p", { class: "vp-text" });
  const list = el("div", { class: "vp-body" });
  const coverage = el("div", { class: "vp-body" });
  body.append(el("p", {}, [S.about]), list, coverage);
  const showList = region(list);
  const showCoverage = region(coverage);

  let verdictKey: string | undefined;
  let heading: HTMLElement | undefined;
  let kind: StatusState["kind"] = "reading";

  return {
    show: (state, focus) => {
      const held = host.contains(doc.activeElement) ? doc.activeElement : null;
      const href = held?.getAttribute("href") ?? null;
      const sameLinks = (): readonly Element[] =>
        [...host.querySelectorAll("a")].filter(
          link => link.getAttribute("href") === href,
        );
      const place = held === null ? -1 : sameLinks().indexOf(held);
      kind = state.kind;

      const verdict = verdictOf(state);
      const key = JSON.stringify(verdict);
      if (key !== verdictKey) {
        verdictKey = key;
        const { text, icon, retry, reported } = verdict;
        const said = text === undefined ? [] : [paragraph(parts, [text])];
        const alert = icon === "mismatch" || icon === "error";
        heading = showVerdict(
          {
            heading: verdict.heading,
            icon,
            alert: alert ? said : undefined,
            lead: [
              ...(alert ? [] : said),
              reported !== undefined && paragraph(parts, [reported]),
              age,
              retry === true && retryButton(parts, "action.tryAgain"),
            ],
          },
          S.title,
        );
      }

      if (state.kind === "answered") {
        const { status, verifyBaseUrl } = state;
        const { mismatches } = status;
        showList(mismatches, () =>
          mismatches.rounds.length === 0
            ? []
            : mismatchList(parts, mismatches, verifyBaseUrl),
        );
        showCoverage(status, () => coverageCard(parts, status));
      } else {
        showList(null, () => []);
        showCoverage(null, () => []);
      }

      if (focus) {
        heading?.focus();
      } else if (held !== null && !host.contains(held)) {
        // One round can fail two checks, and then has two links.
        const same = sameLinks();
        const next = same[place] ?? same[0] ?? heading;
        if (next instanceof HTMLElement) next.focus();
      }
    },
    age: ms => {
      const last =
        ms === undefined
          ? S.noAnswer
          : `${S.age} ${formatDuration(ms / 1000)} ${S.ago}.`;
      age.textContent =
        ms === undefined || kind === "answered"
          ? last
          : `${last} ${S.notShown}`;
      age.hidden = kind === "config-error";
    },
  };
};
