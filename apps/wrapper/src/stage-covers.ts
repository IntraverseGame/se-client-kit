// The blocking states' covers (W-44, W-57's table): each one's heading, detail,
// and how it is announced. stage-plan.ts decides which one shows.

import type { IconName } from "./icons.ts";
import type { MessageKey } from "./messages.ts";
import type { WrapperState } from "./wrapper-state.ts";

export type Texts = {
  readonly heading: MessageKey;
  readonly detail?: MessageKey;
  readonly icon: IconName;
  readonly alert: boolean;
  readonly focusOnPlayer: boolean;
};

/** Each blocking state's cover (W-44, W-57's table). */
export const BLOCKING_COVERS: Readonly<
  Record<NonNullable<WrapperState["blocking"]>, Texts>
> = {
  loading: {
    heading: "status.loading",
    icon: "progress",
    alert: false,
    focusOnPlayer: false,
  },
  "configuration-error": {
    heading: "state.configuration",
    detail: "state.configurationDetail",
    icon: "error",
    alert: false,
    focusOnPlayer: false,
  },
  "unsupported-browser": {
    heading: "state.unsupported",
    detail: "state.unsupportedDetail",
    icon: "info",
    alert: false,
    focusOnPlayer: false,
  },
  "session-ended": {
    heading: "state.sessionEnded",
    detail: "state.sessionEndedDetail",
    icon: "info",
    alert: true,
    focusOnPlayer: true,
  },
  // W-40a: a session that was open and ended says what becomes of a round in play.
  // W-90: a new launch finishes the last round before it opens.
  finishing: {
    heading: "state.finishing",
    detail: "state.finishingDetail",
    icon: "progress",
    alert: false,
    focusOnPlayer: false,
  },
  // W-88: the failed-round state; `roundFailedOf` words the evidence variant.
  "round-failed": {
    heading: "state.roundFailed",
    detail: "state.roundFailedDetail",
    icon: "error",
    alert: true,
    focusOnPlayer: true,
  },
  "session-lapsed": {
    heading: "state.sessionEnded",
    detail: "state.sessionLapsedDetail",
    icon: "info",
    alert: true,
    focusOnPlayer: true,
  },
  "other-tab": {
    heading: "state.otherTab",
    detail: "state.otherTabDetail",
    icon: "info",
    alert: true,
    focusOnPlayer: false,
  },
  // W-53: "this round failed verification", final until a reload.
  "session-changed": {
    heading: "state.verificationFailed",
    detail: "state.sessionChangedDetail",
    icon: "error",
    alert: true,
    focusOnPlayer: false,
  },
  "verification-failed": {
    heading: "state.verificationFailed",
    detail: "state.verificationFailedDetail",
    icon: "error",
    alert: true,
    focusOnPlayer: true,
  },
  "chain-unverified": {
    heading: "state.chainUnverified",
    detail: "state.chainUnverifiedDetail",
    icon: "error",
    alert: true,
    focusOnPlayer: true,
  },
  "out-of-sync": {
    heading: "state.outOfSync",
    detail: "state.outOfSyncDetail",
    icon: "error",
    alert: true,
    focusOnPlayer: true,
  },
  "snapshot-rejected": {
    heading: "state.rejected",
    detail: "state.rejectedDetail",
    icon: "error",
    alert: true,
    focusOnPlayer: true,
  },
};

/** The failed-round state's words: the store's refusal is no failed check. */
export const roundFailedOf = (state: WrapperState): Texts => {
  const base = BLOCKING_COVERS["round-failed"];
  return state.check?.seededFailure?.check === "evidence"
    ? {
        ...base,
        heading: "state.evidenceFailed",
        detail: "state.evidenceFailedDetail",
      }
    : base;
};
