// What the session's use cases answer when they do not answer a Snapshot read
// (W-42, W-43, W-53): the closed answers, a kept failure as the UI's read, and
// what a round flow showed before an action. Pure values and functions.

import {
  NetworkError,
  ProblemError,
  ProtocolError,
} from "@intraverse/se-client-play-client";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { ShellError } from "./errors.ts";
import type { SessionRound } from "./session-round.ts";
import type { SessionRead } from "./session-types.ts";
import { snapshotReadOfError } from "./snapshot-read.ts";

/** A Snapshot of the round `roundId` (not `idle`, not another round). */
export const isOfRound = (
  snapshot: { readonly status: string; readonly roundId?: string | undefined },
  roundId: string,
): boolean => snapshot.status !== "idle" && snapshot.roundId === roundId;

export const ENDED: SessionRead = Object.freeze({ kind: "session-ended" });
/** A Snapshot changed the session (W-53): final until the page is reloaded. */
export const CHANGED: SessionRead = Object.freeze({ kind: "session-changed" });
const REJECTED: SessionRead = Object.freeze({ kind: "rejected" });

export const refused = (
  reason: Extract<SessionRead, { readonly kind: "refused" }>["reason"],
): SessionRead => Object.freeze({ kind: "refused", reason });

/** A failure the round flow kept, as the UI's read (W-42, W-43). */
export const readOfError = (error: Error): SessionRead => {
  if (error instanceof ShellError) {
    return error.code === "snapshot-rejected" ? REJECTED : refused(error.code);
  }
  if (
    error instanceof NetworkError ||
    error instanceof ProblemError ||
    error instanceof ProtocolError
  ) {
    return snapshotReadOfError(error);
  }
  return REJECTED;
};

/** What a round flow showed before an action: its last failure and stale read. */
export type Before = {
  readonly error: Error | undefined;
  /** The round's stale read before the action: never this action's answer. */
  readonly stale: ValidSnapshotV2 | undefined;
};

/** Before a round's first action: no failure. */
export const FRESH: Before = Object.freeze({
  error: undefined,
  stale: undefined,
});

export const beforeOf = (flow: SessionRound | undefined): Before =>
  flow === undefined
    ? FRESH
    : Object.freeze({
        error: flow.lastError(),
        stale: flow.staleRead(),
      });
