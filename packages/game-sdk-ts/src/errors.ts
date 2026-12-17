// The SDK's typed refusal (RFC-013 decisions 27, 33, 91): every command that
// does not succeed rejects with a `ControllerError` whose `reason` is from a
// closed list and whose `docs` is that reason's anchor in the SDK's guide.

import { SDK_IDENTITY } from "./hello.ts";
import type { RejectReason } from "./vocabulary.ts";

/**
 * Why a command did not succeed: a Wrapper's {@link RejectReason}, or one of the
 * SDK's own, never sent on the wire: `timeout` (no answer in time, or a ninth
 * pending command), `closed` (`close()` was called), and `superseded` (a
 * not-granted pick the next Snapshot shows did not land as asked).
 */
export type ControllerErrorReason =
  | RejectReason
  | "timeout"
  | "closed"
  | "superseded";

// Pinned to this SDK's release tag, so the page matches the code that refused.
const DOCS = `https://github.com/IntraverseGame/se-client-kit/blob/${SDK_IDENTITY.name}@${SDK_IDENTITY.version}/docs/game-sdk/errors.md#`;

const EXPLAINED: Readonly<Record<ControllerErrorReason, string>> = {
  not_legal: "the option is not a legal move of the current step",
  not_active: "the round is not active",
  busy: "a pick is already in flight",
  invalid: "the command's fields are malformed",
  stale: "the amount is not the armed stake; call setStake first",
  no_activation:
    "no fresh press of the player in the game's frame; send it from a click or key handler",
  too_soon:
    "a start is in flight, or the minimum gap since the last one has not passed",
  not_on_ladder: "the amount is not one of the stakes of the last money event",
  insufficient: "the stake is above the player's balance",
  not_granted:
    "the HUD grant is not in effect; show your HUD only while sdk.grant.granted",
  not_now:
    "the Wrapper does not take it now (its dialog, an autoplay run, autoplay off, or the frame inert)",
  cancelled: "the player cancelled in the Wrapper's dialog",
  failed: "the Wrapper's call failed; it shows the status itself",
  timeout:
    "no answer came in time; the game takes the result from the next snapshot",
  closed: "the SDK was closed",
  superseded: "a snapshot shows another option, or another round",
};

/** A refusal of a command, with its reason's explanation and docs anchor. */
export class ControllerError extends Error {
  /** The reason, from a closed list. */
  readonly reason: ControllerErrorReason;
  /** The reason's anchor in the SDK's guide to errors. */
  readonly docs: string;

  /**
   * @param reason - Why the command did not succeed.
   * @param detail - What the SDK knows beyond the reason, for the message.
   */
  constructor(reason: ControllerErrorReason, detail?: string) {
    super(`${reason}: ${detail ?? EXPLAINED[reason]}`);
    this.name = "ControllerError";
    this.reason = reason;
    this.docs = `${DOCS}${reason}`;
  }
}
