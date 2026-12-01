// The bar's slots for a state (W-57, RFC-005): the round as its status gives it
// (round-view.ts), or what a state on the cover gives (state-views.ts), and, at
// `idle`, the earlier page's round when the redeem answer named one (W-40a,
// earlier-round-view.ts): its words in the status line's detail, its id and
// verify link in the round line.

import type { BarParts, Builder } from "./dom.ts";
import { earlierRoundDetail, earlierRoundLine } from "./earlier-round-view.ts";
import type { Localized } from "./messages.ts";
import { type BarContext, roundView } from "./round-view.ts";
import { blockingView } from "./state-views.ts";
import type { ViewOptions } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/** What the slots are built with. */
export type PartsTools = {
  readonly el: Builder;
  readonly doc: Document;
  readonly model: BarContext["model"];
  readonly announce: (text: string) => void;
};

/** The state, the view's options, and the session's language. */
export type PartsInput = {
  readonly state: WrapperState;
  readonly options: ViewOptions;
  readonly localized: Localized;
};

/**
 * The slots of `input`'s state. `detail`, when given, replaces the status
 * line's detail (the slow notice, a pending move's waiting detail, a run of
 * autoplay).
 */
export const barParts = (
  { el, doc, model, announce }: PartsTools,
  { state, options, localized }: PartsInput,
  showsRound: boolean,
  cancelEnded: boolean,
  detail: string | undefined,
): BarParts => {
  const m = localized.messages;
  const { snapshot, earlierRound } = state;
  // An earlier page's round, at `idle` until a round of this page shows (W-40a).
  const earlier =
    showsRound && snapshot?.status === "idle" ? earlierRound : undefined;
  const shown =
    showsRound && snapshot !== undefined
      ? roundView(
          el,
          doc,
          localized,
          snapshot,
          options.intents,
          { model, options },
          state.check,
          cancelEnded,
          detail ??
            (earlier === undefined
              ? undefined
              : earlierRoundDetail(m, earlier)),
        )
      : blockingView(el, doc, m, state, options, announce);
  // The ended round's id, its copy control, and the verify link (W-39, W-40) are
  // the round receipt's (bar-chrome.ts); a state on the cover gives its own
  // round line.
  return {
    ...shown,
    ...(earlier === undefined
      ? {}
      : { round: earlierRoundLine(el, m, earlier, options, announce) }),
    status:
      !showsRound && detail !== undefined && shown.status.length > 0
        ? [...shown.status, el("p", { class: "se-detail" }, [detail])]
        : shown.status,
  };
};
