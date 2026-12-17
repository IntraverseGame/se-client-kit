// The game's controller: it connects through the game SDK, takes the Wrapper's
// messages, and asks for a pick, and, while the Wrapper grants it the HUD
// (W-104), for a stake, a bet, a cash-out, and an autoplay run. It holds no
// key, token, or balance, and decides nothing: the Wrapper checks every
// command, and the next Snapshot shows what happened. The SDK talks only to the
// parent window at the parent's origin; the game parses each Snapshot's copy
// itself (protocol.ts) and ignores one that fails. A Snapshot with a lower
// `version` than the last of its round is ignored, and a round played to its
// end is not played again (round-versions.ts, ADR-018). It renders by the
// copy's `presentation`: a `steps` copy is Coin Flip or a board, and a
// `playback` copy is a book round, which takes no pick: the game sends no
// `action` on one.

import type {
  ConnectOptions,
  ControllerErrorReason,
  GamePlaybackSnapshot,
  GameSdk,
  GameSnapshot,
  PlaySettings,
} from "@intraverse/se-client-game-sdk-ts";

import { type BookRound, bookRound } from "./book-round.ts";
import {
  type CoinFlipRound,
  coinFlipRound,
  optionOf,
  type Side,
} from "./coin-flip.ts";
import {
  createHudController,
  type Hud,
  type HudCommands,
  reasonOf,
} from "./hud-controller.ts";
import { CONNECT_OPTIONS, parseSnapshot } from "./protocol.ts";
import { createReveal, type GameTimers } from "./reveal.ts";
import { createVersions } from "./round-versions.ts";
import { type StepsRound, stepsRound } from "./steps-round.ts";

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
      readonly rejected: ControllerErrorReason | undefined;
    }
  /** A `steps` round that is not Coin Flip: rows of tiles. */
  | {
      readonly kind: "steps";
      readonly round: StepsRound;
      /** The tile the player asked for, until a Snapshot or a reject answers. */
      readonly pending: TilePick | undefined;
      readonly rejected: ControllerErrorReason | undefined;
    }
  /** A book round (`playback`): the draw, shown at once; it takes no pick. */
  | { readonly kind: "book"; readonly round: BookRound };

/** A tile of a row, as the game asks for it. */
export type TilePick = { readonly step: number; readonly option: number };

/** Why the view changed: the player's pick was answered, or anything else. */
export type ViewCause = "answered" | "update";

export type GameOptions = {
  /**
   * The SDK's `connect` (or a fake Wrapper's), or `undefined` when the game is
   * not framed.
   */
  readonly connect: ((options: ConnectOptions) => Promise<GameSdk>) | undefined;
  /**
   * The parent's origin (parent-origin.ts), the SDK's own rule, or `undefined`
   * when unknown: the SDK then talks to nobody, so the game does not connect.
   */
  readonly parentOrigin: string | undefined;
  /** Called with every new view. */
  readonly onView: (view: GameView, cause: ViewCause) => void;
  /** The band the Wrapper's bar covers, on each `layout` (RFC-005). */
  readonly onLayout?: (insetBottom: number) => void;
  /** The play settings, on each `settings` (RFC-010). */
  readonly onSettings?: (settings: PlaySettings) => void;
  /** The game's HUD while granted, and `undefined` when it plays with the bar. */
  readonly onHud?: (hud: Hud | undefined) => void;
  /** The reveal's timers (reveal.ts); without them, it says `revealed` at once. */
  readonly timers?: GameTimers;
};

/** The game; its HUD's commands do something only while granted. */
export type Game = HudCommands & {
  readonly view: () => GameView;
  /** Asks the Wrapper for a pick; ignored unless the round takes one now. */
  readonly pick: (side: Side) => void;
  /** Asks for a tile of a `steps` round; ignored unless it takes one now. */
  readonly pickTile: (step: number, option: number) => void;
  /** Stops listening; nothing more is sent or taken. */
  readonly close: () => void;
};

/** A pick asked for at the latest Snapshot's `version`. */
type Pending = { readonly side: Side; readonly version: number };
type PendingTile = TilePick & { readonly version: number };

const freeze = <T extends object>(value: T): T => Object.freeze(value);

/** What a command does when the game talks to nobody. */
const ignore = (): void => {
  // Nothing to send and nothing to stop.
};

/**
 * Connects and resolves with the game once the SDK settled; the view is
 * `waiting` meanwhile.
 */
export const createGame = async (options: GameOptions): Promise<Game> => {
  const { connect, parentOrigin } = options;
  if (connect === undefined || parentOrigin === undefined) {
    const view = freeze<GameView>({
      kind: "unavailable",
      reason: connect === undefined ? "not-framed" : "no-parent-origin",
    });
    options.onView(view, "update");
    return freeze({
      view: () => view,
      pick: ignore,
      pickTile: ignore,
      stake: ignore,
      bet: ignore,
      cashOut: ignore,
      autoplay: ignore,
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
  let rejected: ControllerErrorReason | undefined;
  let closed = false;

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

  emit("update");
  const sdk = await connect(CONNECT_OPTIONS);

  // `reveal` (reveal.ts): `revealed` once the result's reveal is played. A
  // granted `revealed` that is refused changes nothing: the Wrapper holds the
  // result up to its own deadline.
  const reveal = createReveal({
    say: roundId => {
      sdk.revealed(roundId).catch(ignore);
    },
    timers: options.timers,
  });

  const onSnapshot = (data: GameSnapshot | GamePlaybackSnapshot): void => {
    const snapshot = parseSnapshot(data);
    if (snapshot === undefined) return;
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
    reveal.shown(snapshot);
  };

  // A pick's refusal counts only while it is still the game's outstanding
  // pick: one a Snapshot already answered (or superseded) is ignored.
  const refusedPick = (asked: object) => (error: unknown) => {
    if (closed || (pending !== asked && pendingTile !== asked)) return;
    pending = undefined;
    pendingTile = undefined;
    rejected = reasonOf(error);
    emit("answered");
  };

  const hud = createHudController(sdk, options.onHud);
  const unsubscribe = [
    sdk.on("snapshot", onSnapshot),
    sdk.on("layout", insetBottom => options.onLayout?.(insetBottom)),
    sdk.on("settings", turbo => {
      const settings = freeze({ turbo });
      reveal.settings(settings);
      options.onSettings?.(settings);
    }),
  ];

  return freeze({
    view,
    stake: hud.stake,
    bet: hud.bet,
    cashOut: hud.cashOut,
    autoplay: hud.autoplay,
    pick: (side: Side): void => {
      if (closed || pending !== undefined || latest?.open !== true) return;
      const { step } = latest;
      if (step === undefined) return;
      const asked: Pending = { side, version: latest.version };
      pending = asked;
      rejected = undefined;
      sdk.pick(step, optionOf(side)).catch(refusedPick(asked));
      emit("update");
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
      const asked: PendingTile = { step, option, version: latestSteps.version };
      pendingTile = asked;
      rejected = undefined;
      sdk.pick(step, option).catch(refusedPick(asked));
      emit("update");
    },
    close: (): void => {
      if (closed) return;
      closed = true;
      for (const stop of unsubscribe) stop();
      hud.close();
      reveal.close();
      sdk.close();
    },
  });
};
