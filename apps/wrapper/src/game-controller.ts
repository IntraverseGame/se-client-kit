// The controller the game asks for (W-104). A game's `hello` may name
// a controller; the Wrapper knows one name, `vertical`, the bar standing at
// the side of the game on a wide screen, and takes any other well-formed name
// as its default, the bar under the game. So that the bar is drawn once, in
// its place, it is hidden from the game frame's mount until the first valid
// `hello` is answered (accepted, or the game found incompatible) or the wait
// runs out. The state's `controller` says which: "pending" while it is hidden,
// "vertical" at the side, absent for the bar under the game.

import type { GameCapability, HelloAsks } from "@intraverse/se-client-shell";

import type { TimerHandle, Timers } from "./timers.ts";
import type { ChangeCause } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/**
 * How long the bar stays hidden for a game that has not said `hello` (W-104;
 * provisional). A `hello` that comes later is still taken, and moves the bar if
 * it names the vertical controller.
 */
export const HELLO_WAIT_MS = 5000;

/** The name of the one controller the Wrapper lays out at the side. */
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
  return {
    ...rest,
    ...(capabilities.includes("inset") ? { gameInset: true as const } : {}),
    ...(asks.controller === VERTICAL_CONTROLLER
      ? { controller: "vertical" as const }
      : {}),
    // Several rounds from one press need rounds that overlap.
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
): TimerHandle => {
  apply({ ...current(), controller: "pending" }, "poll");
  return timers.setTimeout(() => {
    apply(waitOver(current()), "poll");
  }, HELLO_WAIT_MS);
};

/** The bar's wait for the game's `hello`, and what ends it (W-104). */
export const helloWait = Object.freeze({
  begin: awaitHello,
  answered: helloAnswered,
  over: waitOver,
});

/**
 * One app's wait for the `hello`, its timer kept: a new wait, and `stop` (the
 * app is disposed), drop the old one's end.
 */
export const createHelloWait = (
  timers: Pick<Timers, "setTimeout" | "clearTimeout">,
) => {
  let handle: TimerHandle | undefined;
  const stop = (): void => {
    if (handle !== undefined) timers.clearTimeout(handle);
    handle = undefined;
  };
  return Object.freeze({
    begin: (
      current: () => WrapperState,
      apply: (next: WrapperState, cause: ChangeCause) => void,
    ): void => {
      stop();
      handle = awaitHello(timers, current, apply);
    },
    /**
     * The `hello` is answered: the wait's timer is not needed, and the state is
     * the answer's.
     */
    answered: (
      state: WrapperState,
      capabilities: readonly GameCapability[],
      asks?: HelloAsks,
    ): WrapperState => {
      stop();
      return helloAnswered(state, capabilities, asks);
    },
    stop,
  });
};
