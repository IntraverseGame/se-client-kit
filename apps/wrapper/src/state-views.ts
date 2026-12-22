// The bar in the states that replace the round (W-44, W-57), and the alert
// line's errors that do not stop the round (W-41 to W-43): a typed error with
// its `requestId`, the generic error, and the connection problem. The states
// that stop the round show on the stage's cover (stage-plan.ts); beside a
// failed check the bar keeps the round line. The
// round id and the verify link (W-39) are round-id-view.ts's.

import { alertToggle } from "./alert-toggle.ts";
import {
  type DelegationAction,
  delegationActions,
  delegationAlert,
} from "./delegation-alert.ts";
import {
  ALERT_HEADING_ID,
  type BarParts,
  button,
  type Builder,
  type Child,
  EMPTY_BAR,
  externalLink,
  field,
  heading,
} from "./dom.ts";
import { isFreeBetStart } from "./free-bets.ts";
import { type MessageKey, type Messages, problemMessage } from "./messages.ts";
import { offerOf, parsedLink } from "./operator-links.ts";
import { roundIdAndVerify } from "./round-id-view.ts";
import { isRoundsFull } from "./rounds-full.ts";
import type { DelegationView, ViewOptions } from "./view-options.ts";
import { isFinal, type WrapperState } from "./wrapper-state.ts";

/**
 * The bar's slots in a state the stage's cover shows (W-44, W-57): the round id
 * with the verify link where the table gives them (out of sync, failed round).
 * The cover itself is stage-plan.ts's.
 */
export const blockingView = (
  el: Builder,
  m: Messages,
  state: WrapperState,
  options: ViewOptions,
  announce: (text: string) => void,
): BarParts => {
  // A failed round that is not the shown one is the one named (W-88).
  const roundId = state.failedRound?.roundId ?? state.snapshot?.roundId;
  const roundLine = (): Child[] =>
    roundId === undefined
      ? []
      : roundIdAndVerify(el, m, roundId, options, announce);
  switch (state.blocking) {
    case "verification-failed":
    case "out-of-sync":
    case "round-failed": {
      return { ...EMPTY_BAR, round: roundLine() };
    }
    default: {
      return EMPTY_BAR;
    }
  }
};

/**
 * The player's own copy of each kept round on the session-ended card: its id,
 * link, and download (W-89, W-98); the bar keeps only the menu.
 */
export const keptView = (
  el: Builder,
  m: Messages,
  state: WrapperState,
  options: ViewOptions,
  announce: (text: string) => void,
): Child[] => {
  if (
    state.blocking !== "session-ended" &&
    state.blocking !== "session-lapsed"
  ) {
    return [];
  }
  const kept = options.evidence?.rounds() ?? [];
  return kept.length === 0
    ? []
    : [
        el("section", { class: "se-kept" }, [
          el("h2", { class: "se-kept__heading" }, [m["state.kept"]]),
          el(
            "ul",
            {},
            kept.map(id =>
              el("li", {}, roundIdAndVerify(el, m, id, options, announce)),
            ),
          ),
        ]),
      ];
};

export type AlertContent = {
  readonly key: string;
  readonly heading: string;
  readonly lines: readonly string[];
  readonly requestId?: string;
  readonly retry: boolean;
  /** The control's text when it is not "Try again" (a voided start, W-42). */
  readonly retryLabel?: MessageKey;
  /** The deposit link, the action of a balance too low (W-42, W-49f). */
  readonly deposit?: string;
  /** The wallet delegation's controls (W-71). */
  readonly actions?: readonly DelegationAction[];
};

/**
 * A start voided or refused before any money moved (W-42). Its control reads
 * the Snapshot again, which answers `idle`, so the player starts a new round:
 * it is not labelled as a retry of the start.
 */
const VOIDED_START_CODES: ReadonlySet<string> = new Set([
  "FUNDING_UNCONFIRMED",
  "ENTROPY_UNAVAILABLE",
  "PREPARATION_TIMEOUT",
  "ROUND_VOIDED",
]);

/** The words of a bet's refusal (W-82, W-85, W-88). */
const REFUSAL_LINES: Readonly<Record<string, MessageKey>> = {
  "evidence-full": "error.evidenceFull",
  "old-rule-refused": "error.oldRuleRefused",
  "round-failed": "error.roundFailed",
};

/**
 * The error the bar's alert line shows, if any (W-41 to W-43, W-69, W-71): a
 * refused delegated start, a typed error (with "Continue without a wallet" when
 * it refused a delegated start), the generic error, a failed delegation
 * attempt, or the connection problem, by priority. None in a final state, where
 * nothing more is shown but the cover (W-44).
 */
export const alertContent = (
  m: Messages,
  state: WrapperState,
  delegation?: DelegationView,
): AlertContent | undefined => {
  if (isFinal(state)) return undefined;
  const { problem } = state;
  const ofDelegation = delegationAlert(m, delegation, problem);
  if (delegation?.alert?.kind === "refused" && ofDelegation !== undefined) {
    return ofDelegation;
  }
  if (problem !== undefined) {
    const other = delegation?.otherRefusal === problem;
    // A free-bet start refused as `FAILED_PRECONDITION`: the grant cannot be
    // used (W-74).
    const unusableGrant =
      isFreeBetStart(problem) && problem.code === "FAILED_PRECONDITION";
    // `INSUFFICIENT_FUNDS` has its own heading; at `idle` it keeps the deposit
    // control (W-49f), the alert's action when offered (W-42).
    const deposit =
      problem.code === "INSUFFICIENT_FUNDS" && offerOf(state).deposit
        ? parsedLink(state.snapshot?.context.links?.deposit)?.href
        : undefined;
    return {
      key: `problem:${problem.code}:${problem.requestId ?? ""}:${String(other)}:${String(unusableGrant)}`,
      heading:
        m[
          problem.code === "INSUFFICIENT_FUNDS"
            ? "error.insufficientFunds"
            : "error.heading"
        ],
      lines: [
        unusableGrant
          ? m["freeBet.unusable"]
          : isRoundsFull(problem)
            ? m["error.roundsFull"]
            : problem.code === "INSUFFICIENT_FUNDS" &&
                state.snapshot?.context.mode === "demo"
              ? m["error.insufficientFundsDemo"]
              : problemMessage(m, problem.code),
      ],
      ...(problem.requestId === undefined
        ? {}
        : { requestId: problem.requestId }),
      // No `KEY_DELEGATION_*` code is retried as it is (W-71).
      retry: problem.retryable && !problem.code.startsWith("KEY_DELEGATION_"),
      ...(VOIDED_START_CODES.has(problem.code)
        ? { retryLabel: "action.backToStart" as const }
        : {}),
      ...(deposit === undefined ? {} : { deposit }),
      ...(other ? { actions: ["continueWithoutWallet"] as const } : {}),
    };
  }
  if (state.refused === true) {
    return {
      key: `refused:${state.refusal ?? ""}`,
      heading: m["error.heading"],
      lines: [m[REFUSAL_LINES[state.refusal ?? ""] ?? "error.generic"]],
      retry: false,
    };
  }
  if (ofDelegation !== undefined) return ofDelegation;
  if (state.connectionProblem) {
    return {
      key: `connection:${String(state.offline)}`,
      heading: m["state.connection"],
      lines: [
        m["state.connectionDetail"],
        ...(state.offline ? [m["state.offline"]] : []),
      ],
      retry: false,
    };
  }
  return undefined;
};

/**
 * The alert line's content for an error. `plain` when a cover state owns the
 * page's alert region (W-57): the same text and icon, but not the alert's
 * heading, so the focus never goes to it.
 */
export const alertView = (
  el: Builder,
  doc: Document,
  m: Messages,
  error: AlertContent,
  options: ViewOptions,
  plain = false,
): Child[] => {
  const { retry } = options.intents;
  // In the default bar's pills the alert is an accordion (W-57): its heading
  // first, its detail and reference behind a toggle; they stay in the region,
  // so an announcement still reads them in full.
  const folds =
    options.vertical !== true &&
    options.split !== true &&
    (error.lines.length > 0 || error.requestId !== undefined);
  const actions = [
    error.deposit !== undefined &&
      externalLink(el, m, error.deposit, "action.deposit", "deposit-alert"),
    error.retry &&
      retry !== undefined &&
      button(el, m[error.retryLabel ?? "action.retry"], "retry", retry),
    ...delegationActions(el, m, error.actions, options.delegation),
  ].filter(action => action !== undefined && action !== false);
  // The toggle follows the first action in the focus order, as it is drawn
  // at the heading row's end beside it; a second action comes under them.
  const [first, ...rest] = actions;
  return [
    heading(
      el,
      doc,
      "h2",
      plain ? "" : ALERT_HEADING_ID,
      error.heading,
      "error",
      m["icon.error"],
    ),
    ...error.lines.map(line => el("p", { class: "se-detail" }, [line])),
    error.requestId !== undefined &&
      field(el, m["label.requestId"], error.requestId),
    first,
    folds && alertToggle(el, doc, m, error.key),
    ...rest,
  ];
};

/**
 * The accordion the player opened stays open while its error shows, through a
 * re-render of the same error (its `key`); another error starts folded (W-57).
 */
export const keepAlertOpen = (
  line: HTMLElement,
  shown: string | undefined,
): void => {
  if (line.dataset["openFor"] !== shown) {
    delete line.dataset["openFor"];
    return;
  }
  line
    .querySelector(".se-alert__toggle")
    ?.setAttribute("aria-expanded", "true");
};

export { roundIdAndVerify };
