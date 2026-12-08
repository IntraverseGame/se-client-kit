// The round's wire and its signed-action chain (W-16, W-20 to W-25): the
// Snapshot reads and moves go through `createRoundDelivery` and
// `createRoundActions`, the same as the `block` flow, over this round's state.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { boundedAnySnapshot } from "./bounded-validation.ts";
import { ShellError } from "./errors.ts";
import type { RoundSigner } from "./pending-action.ts";
import { type ActionsTracking, createRoundActions } from "./round-actions.ts";
import { createRoundDelivery, type RoundDelivery } from "./round-delivery.ts";
import { isCallError } from "./round-request.ts";
import type { RoundVerdict } from "./round-verification.ts";
import type { SeededCore } from "./seeded-core.ts";
import { type AnySnapshot, isV2 } from "./session-snapshot.ts";

const parseSnapshot = (body: unknown): ValidSnapshotV2 => {
  const snapshot = boundedAnySnapshot(body);
  if (snapshot === undefined || !isV2(snapshot) || snapshot.status === "idle") {
    throw new ShellError("snapshot-rejected");
  }
  return snapshot;
};

export type SeededChannel = {
  readonly delivery: RoundDelivery<ValidSnapshotV2>;
  readonly actions: ReturnType<typeof createRoundActions>;
  /** Reads the round; a failed read leaves it as it is. */
  readonly refresh: () => Promise<void>;
  readonly resendLost: (snapshot: ValidSnapshotV2) => Promise<void>;
  readonly unconfirmed: () => "move" | "cash-out" | undefined;
};

export const createSeededChannel = (
  c: SeededCore,
  observe: (snapshot: AnySnapshot) => Promise<void>,
): SeededChannel => {
  const { options, roundId } = c;
  const tracking: ActionsTracking = {
    signer: (): RoundSigner | undefined => c.signer,
    verdict: (): RoundVerdict =>
      c.transcriptRoot !== undefined && c.stage === "started"
        ? Object.freeze({ state: "ready", initial: c.transcriptRoot })
        : Object.freeze({ state: "checking" }),
    latest: (): AnySnapshot => c.latest,
  };
  const delivery = createRoundDelivery<ValidSnapshotV2>(
    {
      transport: options.transport,
      authorization: options.authorization,
      parse: parseSnapshot,
    },
    { roundId, observe, signer: (): RoundSigner | undefined => c.signer },
  );
  const actions = createRoundActions(options.session, tracking, delivery);

  const refresh = async (): Promise<void> => {
    try {
      await delivery.refresh();
    } catch (error) {
      // A failed read leaves the round as it is; a later read decides.
      if (!isCallError(error)) throw error;
      delivery.fail(error);
    }
  };

  // W-16's one resend of a lost move or cash-out, as the `block` flow does it:
  // the last send was lost, and this read, the newest, shows the round `active`
  // at the step before the action, still pending.
  const resendLost = async (snapshot: ValidSnapshotV2): Promise<void> => {
    const action = delivery.lost();
    const sent = delivery.lastSent();
    if (
      action === undefined ||
      delivery.resent(action) ||
      delivery.busy() ||
      sent?.action !== action ||
      c.signer?.resendable() !== action ||
      snapshot.version < c.newest ||
      snapshot.status !== "active" ||
      snapshot.step !== action.message.sequence - 1
    ) {
      return;
    }
    await delivery.resendOnce(sent);
  };

  const unconfirmed = (): "move" | "cash-out" | undefined => {
    const action = delivery.lost();
    if (
      action === undefined ||
      !delivery.resent(action) ||
      delivery.busy() ||
      c.signer?.resendable() !== action ||
      c.latest.status !== "active"
    ) {
      return undefined;
    }
    return action.kind === "cash-out" ? "cash-out" : "move";
  };

  return { delivery, actions, refresh, resendLost, unconfirmed };
};
