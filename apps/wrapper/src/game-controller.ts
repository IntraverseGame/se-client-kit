// The controller the game asks for (W-104, ADR-022). The Wrapper knows
// `vertical` (a side column) and `split` (two clusters below the game).
// Any other well-formed name means the default bar. The bar is hidden from
// the frame's mount until the first valid `hello` is answered or the wait
// runs out, so it is first drawn in the right place.

import type { GameCapability, HelloAsks } from "@intraverse/se-client-shell";

import type { Timers } from "./timers.ts";
import type { ChangeCause } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/**
 * How long the bar stays hidden for a game that has not said `hello` (W-104;
 * provisional). A late `hello` can still choose a different controller.
 */
export const HELLO_WAIT_MS = 5000;

/** The name of the controller the Wrapper lays out at the side. */
export const VERTICAL_CONTROLLER = "vertical";

/** The state once the wait is over: the bar shows, where it was. */
const waitOver = (state: WrapperState): WrapperState => {
  if (state.controller !== "pending") return state;
  const { controller: _pending, ...rest } = state;
  return rest;
};

/**
 * The state after the game's accepted `hello`: `inset` gives the game the whole
 * stage (RFC-005), and the controller it named, if the Wrapper knows it, places
 * the bar; the bar shows.
 */
const helloAnswered = (
  state: WrapperState,
  capabilities: readonly GameCapability[],
  asks: HelloAsks = {},
): WrapperState => {
  const {
    gameInset: _inset,
    controller: _controller,
    multiBet: _multi,
    ...rest
  } = state;
  const { controller } = asks;
  return {
    ...rest,
    ...(capabilities.includes("inset") ? { gameInset: true as const } : {}),
    ...(controller === VERTICAL_CONTROLLER || controller === "split"
      ? { controller }
      : {}),
    // Several rounds from one press need rounds that overlap (ADR-023).
    ...(asks.multiBet !== undefined && capabilities.includes("overlap")
      ? { multiBet: asks.multiBet }
      : {}),
  };
};

/**
 * The game frame was pointed at the game: the bar is hidden until its `hello`
 * is answered, and for `HELLO_WAIT_MS` at most.
 */
const awaitHello = (
  timers: Pick<Timers, "setTimeout">,
  current: () => WrapperState,
  apply: (next: WrapperState, cause: ChangeCause) => void,
): void => {
  apply({ ...current(), controller: "pending" }, "poll");
  timers.setTimeout(() => {
    apply(waitOver(current()), "poll");
  }, HELLO_WAIT_MS);
};

/** The bar's wait for the game's `hello`, and what ends it (W-104). */
export const helloWait = Object.freeze({
  begin: awaitHello,
  answered: helloAnswered,
  over: waitOver,
});
