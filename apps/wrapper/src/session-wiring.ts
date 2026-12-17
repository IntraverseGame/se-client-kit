// The Wrapper's composition of the session (W-1 to W-14, W-24, W-37):
// it shows the outcome of opening the session, connects the session's read and
// intents to the UI, and mounts the game iframe through the shell's bridge for
// the game origin D the session holds. It hands the UI only validated
// Snapshots, typed errors, and the shell's read-only checks; it never sees a
// key, a token, the launch code, or a signing capability.

import type {
  FreeBetGrant,
  PlaySession,
  SessionOpening,
  SessionRead,
} from "@intraverse/se-client-shell";

import { autoplayIntent, followAutoplay } from "./autoplay-wiring.ts";
import {
  type DelegationWiringOptions,
  wireDelegation,
} from "./delegation-wiring.ts";
import { markFreeBetStart } from "./free-bets.ts";
import { type GameMountWiring, mountGame } from "./game-mount.ts";
import { type HudWiringOptions, wireHud } from "./hud-wiring.ts";
import { type OverlapTimers, wireOverlap } from "./overlap-wiring.ts";
import type { ShownAmount, SnapshotRead } from "./round-input.ts";
import { isRoundsFull } from "./rounds-full.ts";
import { seedViewOf, uiReadOf } from "./session-read.ts";

/** The page's app, document, origin, frame route, and layout, and more. */
export type SessionWiringOptions = GameMountWiring & {
  /** The wallet delegation, when the configuration names a signing page. */
  readonly delegation?: DelegationWiringOptions["platform"];
  /** A round of this page failed its check: the operator is told (W-88). */
  readonly roundFailed?: () => void;
  /** The session ended after it opened: kept starts are resent (W-89). */
  readonly ended?: () => void;
  /** The timers that pace overlapping rounds' results (W-100). */
  readonly timers?: OverlapTimers;
  /**
   * The platform a game-owned HUD needs (W-104 to W-112): the window for
   * W-106's activation, the dialogs' timers, and the configuration's `gameSdk`
   * (W-110). Without it no game is granted and no policy applies.
   */
  readonly hud?: Pick<HudWiringOptions, "window" | "timers" | "gameSdk">;
};

/**
 * Shows what opening the session led to, and returns the session when one
 * opened. No launch code and a failed redeem are the session-ended state with
 * the relaunch instruction (W-1a, W-2); a tab without the signer lock is the
 * "open in another tab" state, and a browser without Web Locks its own state
 * (W-14): neither signs, refreshes, or polls. A key that could not be drawn at
 * the open (W-9) is the session-ended state too.
 */
export const showOpening = (
  app: GameMountWiring["app"],
  opening: SessionOpening,
): PlaySession | undefined => {
  switch (opening.kind) {
    case "open": {
      return opening.session;
    }
    case "other-tab": {
      app.block("other-tab");
      return undefined;
    }
    case "unsupported": {
      app.block("unsupported-browser");
      return undefined;
    }
    // `no-launch-code`, `redeem-failed`, and `key-generation` (the key, drawn
    // at the open, W-9, could not be drawn): a new launch, which draws again.
    default: {
      app.block("session-ended");
      return undefined;
    }
  }
};

/** The bet a `start` sends: the Snapshot's own `Amount` fields (W-22, W-34). */
const betOf = (amount: ShownAmount): Parameters<PlaySession["start"]>[0] => ({
  value: amount.value,
  unit: amount.unit,
  decimals: amount.decimals,
});

/**
 * Connects an open session to the UI: its read port (polled per W-35, also the
 * background read of a move or cash-out not confirmed), the start, cash-out,
 * and "check again" intents, the answers of the game's picks, and the session's
 * end (W-7). Then mounts the game.
 */
export const wireSession = (
  options: SessionWiringOptions,
  session: PlaySession,
): void => {
  const { app } = options;
  // Overlapping book rounds (W-100), once the game declared `overlap`.
  const overlap = wireOverlap(session, options.timers, {
    show: view => {
      app.overlap(view);
      // A released result ends the notice that every place was taken.
      const { problem } = app.state();
      if (
        view?.result !== undefined &&
        problem !== undefined &&
        isRoundsFull(problem)
      ) {
        app.dismissProblem();
      }
    },
    evidence: app.keptEvidence,
    calling: inFlight => {
      app.callInFlight(inFlight);
    },
  });
  // Whether the mounted game declared `reveal`: its early result is not shown.
  let reveals = false;
  const show = (
    read: SessionRead,
    cause: Parameters<GameMountWiring["app"]["accept"]>[1],
    freeBet = false,
  ): void => {
    if (read.kind === "refused" && read.reason === "lock-not-held") {
      // The lock was lost: this page signs nothing more (W-14).
      app.block("other-tab", cause);
      return;
    }
    const shown = overlap.notice(uiReadOf(session, read, reveals));
    // A free-bet start's typed error is marked, so the alert can word a grant
    // that can no longer be used (W-74).
    // The problem object is kept as it is: other rules match it by identity.
    if (freeBet && shown.kind === "problem") markFreeBetStart(shown.problem);
    app.accept(shown, cause);
    overlap.changed();
  };
  // One start, cash-out, or "check again" at a time: a click while one is in
  // flight does nothing (the shell refuses a second start or cash-out too).
  let acting = false;
  // A use case that rejects acted on nothing the UI can show: the generic error.
  // While a start or cash-out call (`call`, not "check again") is in flight,
  // no lobby or deposit is offered (W-49f).
  // It answers the read shown, or none when it did nothing or rejected.
  const run = async (
    call: () => Promise<SessionRead>,
    isCall = false,
    freeBet = false,
  ): Promise<SessionRead | undefined> => {
    if (acting) return undefined;
    acting = true;
    if (isCall) app.callInFlight(true);
    try {
      const read = await call();
      show(read, "player", freeBet);
      return read;
    } catch {
      app.accept({ kind: "refused" }, "player");
      return undefined;
    } finally {
      acting = false;
      if (isCall) app.callInFlight(false);
    }
  };
  session.onEnd(() => {
    app.block("session-lapsed");
    options.ended?.();
  });
  // The operator hears once per failed round (W-88). A round the shell no
  // longer holds (a next bet made another round current, W-86) has no check in
  // the reads the UI gets: the failed-round state names it from the event.
  session.onRoundFailed(event => {
    options.roundFailed?.();
    if (session.round()?.roundId !== event.roundId) {
      app.roundFailed({ roundId: event.roundId, failure: event.failure });
    }
  });
  session.onChange((read, source) => {
    // A pick is the player's own action, made in the frame (W-46); an answer
    // of a run of autoplay (W-61, also the one that stops it) or of the shell's
    // own read after a book round's early result (W-86) moves no focus.
    show(read, source === "pick" ? "pick" : "poll");
  });
  // The run's state, shown by the bar, and its stop when the page is hidden
  // (W-61, Q3).
  followAutoplay(app, options.doc, session);
  // The wallet delegation (W-62 to W-71): its start guard notes a delegated
  // start's refusal.
  const { delegation: platform, messages } = options;
  const guard =
    platform === undefined
      ? (call: () => Promise<SessionRead>) => call()
      : wireDelegation({ app, doc: options.doc, messages, platform }, session);
  // The earlier round the redeem answer named, when it named one: shown at
  // `idle` until a round of this page shows (W-40a, #247).
  const earlier = session.previousRound();
  if (earlier !== undefined) app.earlierRound(earlier);
  const begin = autoplayIntent(app, session, betOf);
  app.connect({
    readSnapshot: async (): Promise<SnapshotRead> =>
      uiReadOf(session, await session.read(), reveals),
    readGrants: (): Promise<readonly FreeBetGrant[]> => session.grants(),
    intents: {
      start: (bet: ShownAmount, grantId?: string): void => {
        const call = () => guard(() => session.start(betOf(bet), grantId));
        const free = grantId !== undefined;
        // With overlap a bet goes beside the ones in flight (W-100).
        if (overlap.on()) {
          overlap.start(
            call,
            read => show(read, "player", free),
            () => app.accept({ kind: "refused" }, "player"),
          );
          return;
        }
        void run(call, true, free);
      },
      cashOut: (): void => {
        void run(() => session.cashOut(), true);
      },
      checkAgain: (): void => {
        void run(() => session.checkAgain());
      },
      // A run of autoplay of book rounds (W-61): the shell sends its starts.
      autoplay: begin,
      stopAutoplay: (): void => {
        session.stopAutoplay("player");
      },
      // The player's seed for the next signed start (W-83).
      seed: seedViewOf(session),
    },
  });
  const returned = async (call: () => Promise<SessionRead>): Promise<boolean> =>
    (await run(call, true))?.kind === "snapshot";
  const hud =
    options.hud === undefined
      ? undefined
      : wireHud(
          {
            ...options.hud,
            app,
            doc: options.doc,
            // A granted game's start and cash-out are the bar's (W-105).
            start: bet =>
              returned(() => guard(() => session.start(betOf(bet)))),
            cashOut: () => returned(() => session.cashOut()),
            autoplay: begin,
          },
          session,
        );
  const mount = (): void => {
    mountGame(
      options,
      session,
      on => {
        reveals = on;
      },
      hud,
    );
  };
  // A granted session mounts its game once the first Snapshot gave the
  // `controls` answer its mode, unit, and decimals (W-104).
  if (!session.controls || options.hud === undefined) {
    mount();
    return;
  }
  let mounted = false;
  app.onUpdate(state => {
    if (mounted || state.snapshot === undefined) return;
    mounted = true;
    mount();
  });
};
