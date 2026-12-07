// Test-only: reading what a signed-start round sent to `rounds:submitStart`,
// and answering it with the round acknowledged under a receipt the fixture
// runtime key signs.

import type {
  PlayRequest,
  SubmitStartRequest,
} from "@intraverse/se-client-play-client";
import {
  type Bytes32,
  type PlayerStart,
  playerStartHash,
} from "@intraverse/se-client-signing";

import { ok, type Responder } from "./fake-play.ts";
import { recordingRandom } from "./seeded.ts";
import {
  acknowledged,
  drawDomain,
  receiptSignature,
  ROUND,
} from "./signed-start.ts";

/** The seed `recordingRandom(9)` draws first, the parts' default source. */
export const FIRST_SEED: Bytes32 = `0x${[...recordingRandom(9)(32)]
  .map(b => b.toString(16).padStart(2, "0"))
  .join("")}`;

/**
 * The seed a `block` round binds when the session's bet came first: the
 * player-seed rule set's `fresh` took the source's first draw before the engine
 * answered under `block` and the seed was dropped (W-82).
 */
export const SECOND_SEED: Bytes32 = (() => {
  const random = recordingRandom(9);
  random(32);
  return `0x${[...random(32)].map(b => b.toString(16).padStart(2, "0")).join("")}`;
})();

/** The body a `submitStart` request sent. */
export const bodyOf = (request: PlayRequest | undefined): SubmitStartRequest =>
  request?.body as SubmitStartRequest;

/** A sent body's `PlayerStart`, as `signing` takes it. */
export const startOf = (body: SubmitStartRequest): PlayerStart => ({
  ...(body.playerStart as unknown as PlayerStart),
  slotSource: body.playerStart.slotSource as 1 | 2,
});

/** The `startHash` of a sent body. */
export const startHashOf = (request: PlayRequest): Bytes32 =>
  playerStartHash(drawDomain, startOf(bodyOf(request)));

/** Answers a start with the round acknowledged, its receipt signed for `round`. */
export const receipted =
  (round: Bytes32 = ROUND): Responder =>
  request => {
    const startHash = startHashOf(request);
    return ok(
      acknowledged({
        startHash,
        signature: receiptSignature(round, startHash),
      }),
    )(request);
  };
