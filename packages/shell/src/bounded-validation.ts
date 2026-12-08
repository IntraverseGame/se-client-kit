// The shell's one way to accept a Snapshot or a Play API error received from
// the Play API (W-28, W-42): the schema's validator, then the snapshot
// package's consumer-side bounds. A value that fails either is refused alike,
// as a malformed response, and its issues are dropped (they name locations,
// and the shell logs nothing from a response).

import {
  checkPlayProblemBounds,
  checkSnapshotBounds,
  type ValidPlayProblemV2,
  type ValidSnapshotV2,
  validatePlayProblem,
  validateSnapshotV2,
} from "@intraverse/se-client-snapshot";

/** `body` as a `se.snapshot/2` Snapshot within the bounds, or `undefined`. */
export const boundedSnapshot = (body: unknown): ValidSnapshotV2 | undefined => {
  const result = validateSnapshotV2(body);
  return result.ok && checkSnapshotBounds(result.value).ok
    ? result.value
    : undefined;
};

/** `body` as a Play API error within the bounds, or `undefined`. */
export const boundedProblem = (
  body: unknown,
): ValidPlayProblemV2 | undefined => {
  const result = validatePlayProblem(body);
  return result.ok && checkPlayProblemBounds(result.value).ok
    ? result.value
    : undefined;
};
