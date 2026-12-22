// The game's controller: it says `hello`, takes the Wrapper's messages, and
// asks for a pick. It holds no key, token, or amount, and decides nothing: the
// Wrapper validates and signs a pick, and the next Snapshot shows what
// happened. The parent window, its origin, and the listener are injected.
// A message is taken only from the parent window at the parent's origin, and
// only when it parses against `se.controller/1`; anything else is ignored
// without a trace. A Snapshot with a lower `version` than the last of its round
// is ignored, and a round played to its end is not played again
// (round-versions.ts, ADR-018). It renders by the copy's `presentation`: a
// `steps` copy is Coin Flip or a board, and a `playback` copy is a book round,
// which takes no pick: the game sends no `action` on one.

import type {
  GamePlaybackSnapshot,
  GameSnapshot,
  PlaySettings,
  RejectReason,
} from "@intraverse/se-client-shell/controller";

import { type BookRound, bookRound } from "./book-round.ts";
import {
  type CoinFlipRound,
  coinFlipRound,
  optionOf,
  type Pending,
  type PendingTile,
  type Side,
} from "./coin-flip.ts";
import type {
  IncomingMessage,
  ListenForMessages,
  MessageTarget,
} from "./game-frame.ts";
import { type GameTimers, sayHello } from "./inset.ts";
import { actionMessage, parseWrapperMessage } from "./protocol.ts";
import { createReveal } from "./reveal.ts";
import { createVersions } from "./round-versions.ts";
import { type Cue, resultCue } from "./sound.ts";
import { type StepsRound, stepsRound } from "./steps-round.ts";

export type { IncomingMessage, ListenForMessages, MessageTarget };

/** What the game shows. */
export type GameView =
  /** The game is not in a frame, or does not know its parent's origin. */
  | {
      readonly kind: "unavailable";
      readonly reason: "not-framed" | "no-parent-origin";
    }
  /** `hello` is sent; no Snapshot has arrived yet. */
  | { readonly kind: "waiting" }
  /** The latest Snapshot has no rows to play. */
  | { readonly kind: "unsupported" }
  | {
      readonly kind: "round";
      readonly round: CoinFlipRound;
      /** The side the player asked for, until a Snapshot or a reject answers. */
      readonly pending: Side | undefined;
      /** Why the Wrapper did not accept the player's last pick. */
      readonly rejected: RejectReason | undefined;
    }
  /** A `steps` round that is not Coin Flip: rows of tiles. */
  | {
      readonly kind: "steps";
      readonly round: StepsRound;
      /** The tile the player asked for, until a Snapshot or a reject answers. */
      readonly pending: TilePick | undefined;
      readonly rejected: RejectReason | undefined;
    }
  /** A book round (`playback`): the draw, shown at once; it takes no pick. */
  | { readonly kind: "book"; readonly round: BookRound };

/** A tile of a row, as the game asks for it. */
export type TilePick = { readonly step: number; readonly option: number };

/** Why the view changed: the player's pick was answered, or anything else. */
export type ViewCause = "answered" | "update";

export type GameOptions = {
  /** `window.parent`, or `undefined` when the game is not framed. */
  readonly parent: MessageTarget | undefined;
  /** The parent's origin (parent-origin.ts), or `undefined` when unknown. */
  readonly parentOrigin: string | undefined;
  readonly listen: ListenForMessages;
  /** Called with every new view. */
  readonly onView: (view: GameView, cause: ViewCause) => void;
  /** The band the Wrapper's bar covers, on each `layout` (RFC-005). */
  readonly onLayout?: (insetBottom: number) => void;
  /** The play settings, on each `settings` (RFC-010). */
  readonly onSettings?: (settings: PlaySettings) => void;
  /** Whether sound is audible now, and whether the Wrapper said so (inset.ts). */
  readonly onSound?: (on: boolean, fromWrapper: boolean) => void;
  /** A cue for a real round change: a pick asked for, a result shown. */
  readonly onCue?: (cue: Cue) => void;
  /** The capabilities' fallback timers (inset.ts); without them, none. */
  readonly timers?: GameTimers;
};

export type Game = {
  readonly view: () => GameView;
  /** Asks the Wrapper for a pick; ignored unless the round takes one now. */
  readonly pick: (side: Side) => void;
  /** Asks for a tile of a `steps` round; ignored unless it takes one now. */
  readonly pickTile: (step: number, option: number) => void;
  /** Stops listening; nothing more is sent or taken. */
  readonly close: () => void;
};

const freeze = (view: GameView): GameView => Object.freeze(view);

/** What `pick` and `close` do when the game talks to nobody. */
const ignore = (): void => {
  // Nothing to send and nothing to stop.
};

export const createGame = (options: GameOptions): Game => {
  const { parent, parentOrigin } = options;
  if (parent === undefined || parentOrigin === undefined) {
    const view = freeze({
      kind: "unavailable",
      reason: parent === undefined ? "not-framed" : "no-parent-origin",
    });
    options.onView(view, "update");
    return Object.freeze({
      view: () => view,
      pick: ignore,
      pickTile: ignore,
      close: ignore,
    });
  }

  let latest: CoinFlipRound | undefined;
  let latestSteps: StepsRound | undefined;
  let latestBook: BookRound | undefined;
  const versions = createVersions();
  let unsupported = false;
  let pending: Pending | undefined;
  let pendingTile: PendingTile | undefined;
  let rejected: RejectReason | undefined;
  let picks = 0;
  let closed = false;
  // `reveal` (reveal.ts): `revealed` once the result's reveal is played.
  const reveal = createReveal({
    post: message => parent.postMessage(message, parentOrigin),
    timers: options.timers,
  });

  const view = (): GameView => {
    if (unsupported) return freeze({ kind: "unsupported" });
    if (latestBook !== undefined) {
      return freeze({ kind: "book", round: latestBook });
    }
    if (latestSteps !== undefined) {
      return freeze({
        kind: "steps",
        round: latestSteps,
        pending:
          pendingTile === undefined
            ? undefined
            : { step: pendingTile.step, option: pendingTile.option },
        rejected,
      });
    }
    if (latest === undefined) return freeze({ kind: "waiting" });
    return freeze({
      kind: "round",
      round: latest,
      pending: pending?.side,
      rejected,
    });
  };

  const emit = (cause: ViewCause): void => {
    options.onView(view(), cause);
  };

  const onSnapshot = (snapshot: GameSnapshot | GamePlaybackSnapshot): void => {
    const admitted = versions.admit(
      snapshot.roundId,
      snapshot.version,
      snapshot.status,
    );
    if (!admitted.take) return;
    // Coin Flip keeps its own page; every other `steps` round is rows of tiles;
    // a `playback` copy is a book round, which takes no pick.
    const steps = snapshot.presentation === "steps" ? snapshot : undefined;
    const book =
      snapshot.presentation === "playback" ? bookRound(snapshot) : undefined;
    const round = steps === undefined ? undefined : coinFlipRound(steps);
    const rows =
      steps === undefined || round !== undefined
        ? undefined
        : stepsRound(steps);
    unsupported =
      round === undefined && rows === undefined && book === undefined;
    latest = round;
    latestSteps = rows;
    latestBook = book;
    const answered =
      (pending !== undefined && snapshot.version > pending.version) ||
      (pendingTile !== undefined && snapshot.version > pendingTile.version);
    if (answered || round === undefined) pending = undefined;
    if (answered || rows === undefined) pendingTile = undefined;
    if (admitted.advanced) rejected = undefined;
    emit(answered ? "answered" : "update");
    const cue = resultCue(snapshot.status, reveal.shown(snapshot));
    if (cue !== undefined) options.onCue?.(cue);
  };

  const onReject = (id: string, reason: RejectReason): void => {
    // Only the answer to the game's own outstanding pick counts.
    if (pending?.id !== id && pendingTile?.id !== id) return;
    pending = undefined;
    pendingTile = undefined;
    rejected = reason;
    emit("answered");
  };

  const unlisten = options.listen(event => {
    if (closed || event.source !== parent || event.origin !== parentOrigin) {
      return;
    }
    const message = parseWrapperMessage(event.data);
    if (message === undefined) return;
    if (message.type === "snapshot") onSnapshot(message.snapshot);
    else if (message.type === "reject") onReject(message.id, message.reason);
    else if (message.type === "layout") inset.layout(message.insetBottom);
    else if (message.type === "rounds") inset.rounds(message.depth);
    else if (message.type === "sound") inset.sound(message.on);
    else inset.settings(message);
  });

  // The capable `hello`, with its fallback to a plain one (inset.ts).
  const inset = sayHello({
    post: message => {
      parent.postMessage(message, parentOrigin);
    },
    timers: options.timers,
    onLayout: insetBottom => options.onLayout?.(insetBottom),
    onSettings: settings => {
      reveal.settings(settings);
      options.onSettings?.(settings);
    },
    onSound: (on, fromWrapper) => options.onSound?.(on, fromWrapper),
  });
  emit("update");

  return Object.freeze({
    view,
    pick: (side: Side): void => {
      if (closed || pending !== undefined || latest?.open !== true) return;
      const { step } = latest;
      if (step === undefined) return;
      picks += 1;
      pending = { id: `pick-${String(picks)}`, side, version: latest.version };
      rejected = undefined;
      parent.postMessage(
        actionMessage(pending.id, step, optionOf(side)),
        parentOrigin,
      );
      emit("update");
      options.onCue?.("pick");
    },
    pickTile: (step: number, option: number): void => {
      if (closed || pendingTile !== undefined || latestSteps?.open !== true) {
        return;
      }
      const row = latestSteps.steps.find(candidate => candidate.index === step);
      if (
        latestSteps.step !== step ||
        row === undefined ||
        option >= row.optionCount
      ) {
        return;
      }
      picks += 1;
      pendingTile = {
        id: `pick-${String(picks)}`,
        step,
        option,
        version: latestSteps.version,
      };
      rejected = undefined;
      parent.postMessage(
        actionMessage(pendingTile.id, step, option),
        parentOrigin,
      );
      emit("update");
      options.onCue?.("pick");
    },
    close: (): void => {
      if (closed) return;
      closed = true;
      reveal.close();
      inset.close();
      unlisten();
    },
  });
};
