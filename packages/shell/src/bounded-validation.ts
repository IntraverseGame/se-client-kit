// The shell's one way to accept a Snapshot or a Play API error received from
// the Play API (W-28, W-42): the schema's validator, then the snapshot
// package's consumer-side bounds. A value that fails either is refused alike,
// as a malformed response, and its issues are dropped (they name locations,
// and the shell logs nothing from a response).

import {
  checkPlayProblemBounds,
  checkSnapshotBounds,
  type ValidPlayProblem,
  type ValidPlayProblemV2,
  type ValidSnapshot,
  type ValidSnapshotV2,
  validateAnyPlayProblem,
  validateAnySnapshot,
  validatePlayProblem,
  validateSnapshot,
} from "@intraverse/se-client-snapshot";

/** `body` as a Snapshot within the bounds, or `undefined`. */
export const boundedSnapshot = (body: unknown): ValidSnapshot | undefined => {
  const result = validateSnapshot(body);
  return result.ok && checkSnapshotBounds(result.value).ok
    ? result.value
    : undefined;
};

/** `body` as a Play API error within the bounds, or `undefined`. */
export const boundedProblem = (body: unknown): ValidPlayProblem | undefined => {
  const result = validatePlayProblem(body);
  return result.ok && checkPlayProblemBounds(result.value).ok
    ? result.value
    : undefined;
};

/**
 * `body` as a Snapshot of either rule set (`se.snapshot/1` or `/2`, by its
 * `schema`, W-82) within the bounds, or `undefined`; an unknown version is
 * refused.
 */
export const boundedAnySnapshot = (
  body: unknown,
): ValidSnapshot | ValidSnapshotV2 | undefined => {
  const result = validateAnySnapshot(body);
  return result.ok && checkSnapshotBounds(result.value).ok
    ? result.value
    : undefined;
};

/** `body` as a Play API error whose Snapshot may be of either version. */
export const boundedAnyProblem = (
  body: unknown,
): ValidPlayProblem | ValidPlayProblemV2 | undefined => {
  const result = validateAnyPlayProblem(body);
  return result.ok && checkPlayProblemBounds(result.value).ok
    ? result.value
    : undefined;
};
