// The bridge's picks (W-23's pre-check, W-38; W-105 for a granted game): one
// pick in flight, the pre-check against the latest Snapshot sent to the game,
// then the pick use case, the security gate. An ungranted game's pick is
// answered only by a `reject` (W-38). A granted game's pick is a command: it
// is pending, refused `not_now` during a Wrapper autoplay run, then W-38's
// checks, then W-106's activation read and its consumption (one pick per
// press), and is answered `ok` or `reject`.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { preCheck } from "./bridge-rules.ts";
import type { PickOutcome, PickUseCase } from "./controller-bridge-types.ts";
import type { HudController } from "./controller-hud.ts";
import type { ActionMessage, RejectReason } from "./controller-protocol.ts";
import { freeze } from "./freeze.ts";

export type PicksOptions = {
  readonly pick: PickUseCase;
  readonly hud: HudController;
  /** The latest Snapshot sent to the game, for the pre-check. */
  readonly sent: () => ValidSnapshotV2 | undefined;
  /** A Wrapper autoplay run is in progress (W-111). */
  readonly running: () => boolean;
  /** Posts an ungranted game's `reject`. */
  readonly reject: (id: string, reason: RejectReason) => void;
};

export type Picks = {
  /** A well-formed `action`. */
  readonly action: (message: ActionMessage) => void;
  /** A well-formed `action` envelope with a bad `verb` or `args`. */
  readonly invalid: (id: string) => void;
};

export const createPicks = (options: PicksOptions): Picks => {
  const { hud } = options;
  let inFlight = false;

  // A granted game's pick is answered through its pending command; `false`
  // when it is ignored (its `id` pending, or 8 are).
  const answerer = (
    id: string,
  ): ((reason?: RejectReason) => void) | undefined => {
    if (!hud.effective()) {
      return reason => {
        if (reason !== undefined) options.reject(id, reason);
      };
    }
    if (!hud.admit(id)) return undefined;
    return reason => {
      hud.settle(id, reason);
    };
  };

  const run = (
    message: ActionMessage,
    answer: (reason?: RejectReason) => void,
  ): void => {
    inFlight = true;
    const settle = (outcome: PickOutcome): void => {
      inFlight = false;
      answer(outcome.accepted ? undefined : outcome.reason);
    };
    // A use case that throws or fails did not accept the pick.
    const refused = (): void => {
      settle({ accepted: false, reason: "not_active" });
    };
    let pending: Promise<PickOutcome>;
    try {
      pending = options.pick(message.args);
    } catch {
      refused();
      return;
    }
    void pending.then(settle, refused);
  };

  return freeze({
    action: (message: ActionMessage): void => {
      const granted = hud.effective();
      const answer = answerer(message.id);
      if (answer === undefined) return;
      if (granted && options.running()) {
        answer("not_now");
        return;
      }
      if (inFlight) {
        answer("busy");
        return;
      }
      const reason =
        preCheck(options.sent(), message.args) ??
        (granted && !hud.take() ? "no_activation" : undefined);
      if (reason === undefined) run(message, answer);
      else answer(reason);
    },
    invalid: (id: string): void => {
      answerer(id)?.("invalid");
    },
  });
};
