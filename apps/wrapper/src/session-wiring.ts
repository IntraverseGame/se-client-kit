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

import {
  type DelegationWiringOptions,
  wireDelegation,
} from "./delegation-wiring.ts";
import { markFreeBetStart } from "./free-bets.ts";
import type { MessageDispatch } from "./message-dispatch.ts";
import { messagesFor } from "./messages.ts";
import type { ShownAmount, SnapshotRead } from "./round-input.ts";
import { seedViewOf, uiReadOf } from "./session-read.ts";
import type { StageLayout } from "./stage-layout.ts";
import type { ChangeCause } from "./view-options.ts";
import type { WrapperApp } from "./wrapper-app.ts";

export type SessionWiringOptions = {
  readonly app: WrapperApp;
  readonly doc: Document;
  /** The Wrapper's own origin, the SE origin: the game URL's `parentOrigin`. */
  readonly ownOrigin: string;
  /** The page's one `message` listener: the game frame's route (W-49b). */
  readonly messages: MessageDispatch;
  /**
   * Where the bar sits and the band it covers (RFC-005): the frame of a game
   * that declared `inset` is told it through `layout`. Without it the band is 0
   * (the bar docks).
   */
  readonly layout?: StageLayout;
  /** The wallet delegation, when the configuration names a signing page. */
  readonly delegation?: DelegationWiringOptions["platform"];
  /** A round of this page failed its check: the operator is told (W-88). */
  readonly roundFailed?: () => void;
  /** The session ended after it opened: kept starts are resent (W-89). */
  readonly ended?: () => void;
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
  app: WrapperApp,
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
 * The game frame's URL: the game's page on D, at the redeem answer's `gamePath`
 * (`/`, D's root, when it has none), with the Wrapper's own origin as
 * `parentOrigin` (decided in human review, 2026-10-17), which the game checks
 * against `location.ancestorOrigins[0]` where that exists. It is not a secret.
 * Built with the `URL` API, never by joining strings; the path is an absolute
 * path that play-client checked, so the URL stays on D.
 */
export const gameUrlOf = (
  gameOrigin: string,
  gamePath: string,
  ownOrigin: string,
): string => {
  const url = new URL(gamePath, gameOrigin);
  url.searchParams.set("parentOrigin", ownOrigin);
  return url.href;
};

/**
 * Mounts the game iframe for the session's D, the redeem answer's `gameOrigin`
 * (W-37): sandboxed, titled, and pointed at D only once the shell's bridge
 * accepted it (D a serialized origin, on the `gameOrigins` the session was
 * opened with, and not the Wrapper's own). A refused D is never loaded: the
 * frame is removed without a `src`.
 */
const mountGame = (
  options: SessionWiringOptions,
  session: PlaySession,
): void => {
  const { app, doc, messages } = options;
  const frame = doc.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.setAttribute("referrerpolicy", "no-referrer");
  // Inert from its mount: no round is playable yet (W-58). The UI's next
  // update keeps it so until one is.
  frame.toggleAttribute("inert", true);
  frame.title = messagesFor(app.state().snapshot?.context.language).messages[
    "label.game"
  ];
  app.gameHost().append(frame);
  const target = frame.contentWindow;
  if (target === null) {
    frame.remove();
    return;
  }
  const mounted = session.mountGame({
    frame: target,
    // Only the frame's own messages reach the bridge (W-38, W-49b).
    listen: handler => messages.onGame(target, handler),
    onIncompatible: () => {
      app.gameIncompatible();
    },
    // A book round's `playback` copy that failed closed (W-38, W-55).
    onCopy: copied => {
      app.gameCopied(copied);
    },
    // `inset`: the whole stage and the band the bar covers, right after the
    // `hello` (RFC-005); `turbo`: the bar's turbo button (RFC-010).
    onCapabilities: app.gameCapable,
    insetBottom: () => options.layout?.measure() ?? 0,
    playSettings: app.playSettings,
  });
  if (!mounted.ok) {
    frame.remove();
    return;
  }
  options.layout?.onInset(insetBottom => {
    mounted.layout(insetBottom);
  });
  app.onPlaySettings(mounted.settings);
  frame.src = gameUrlOf(
    mounted.gameOrigin,
    mounted.gamePath,
    options.ownOrigin,
  );
};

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
  const show = (
    read: SessionRead,
    cause: ChangeCause,
    freeBet = false,
  ): void => {
    if (read.kind === "refused" && read.reason === "lock-not-held") {
      // The lock was lost: this page signs nothing more (W-14).
      app.block("other-tab", cause);
      return;
    }
    const shown = uiReadOf(session, read);
    // A free-bet start's typed error is marked, so the alert can word a grant
    // that can no longer be used (W-74).
    // The problem object is kept as it is: other rules match it by identity.
    if (freeBet && shown.kind === "problem") markFreeBetStart(shown.problem);
    app.accept(shown, cause);
  };
  // One start, cash-out, or "check again" at a time: a click while one is in
  // flight does nothing (the shell refuses a second start or cash-out too).
  let acting = false;
  // A use case that rejects acted on nothing the UI can show: the generic error.
  // While a start or cash-out call (`call`, not "check again") is in flight,
  // no lobby or deposit is offered (W-49f).
  const run = (
    call: () => Promise<SessionRead>,
    isCall = false,
    freeBet = false,
  ): void => {
    if (acting) return;
    acting = true;
    if (isCall) app.callInFlight(true);
    call()
      .then(
        read => {
          show(read, "player", freeBet);
          return null;
        },
        () => {
          app.accept({ kind: "refused" }, "player");
          return null;
        },
      )
      .finally(() => {
        acting = false;
        if (isCall) app.callInFlight(false);
      });
  };
  session.onEnd(() => {
    app.block("session-lapsed");
    options.ended?.();
  });
  // The operator hears once per failed round (W-88).
  session.onRoundFailed(() => {
    options.roundFailed?.();
  });
  session.onChange((read, source) => {
    // A pick is the player's own action, made in the frame (W-46); an answer
    // of a run of autoplay is not, and moves no focus (W-61), also the one
    // that stops the run.
    show(read, source === "autoplay" ? "poll" : "pick");
  });
  // The run's state, shown by the bar (W-61); it counts as a call in flight
  // for the lobby and the deposit (W-49f).
  session.onAutoplay(state => {
    app.autoplayRun(
      state.kind === "running" ? { left: state.left } : undefined,
    );
  });
  // A run never continues unattended: it stops when the page is hidden (Q3).
  options.doc.addEventListener("visibilitychange", () => {
    if (options.doc.visibilityState === "hidden") {
      session.stopAutoplay("hidden");
    }
  });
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
  app.connect({
    readSnapshot: async (): Promise<SnapshotRead> =>
      uiReadOf(session, await session.read()),
    readGrants: (): Promise<readonly FreeBetGrant[]> => session.grants(),
    intents: {
      start: (bet: ShownAmount, grantId?: string): void => {
        run(
          () => guard(() => session.start(betOf(bet), grantId)),
          true,
          grantId !== undefined,
        );
      },
      cashOut: (): void => {
        run(() => session.cashOut(), true);
      },
      checkAgain: (): void => {
        run(() => session.checkAgain());
      },
      // A run of autoplay of book rounds (W-61): the shell sends its starts.
      autoplay: (count: number, bet: ShownAmount): void => {
        // Only a count the configuration offers, at its interval.
        const minIntervalMs = app.autoplayInterval(count);
        if (minIntervalMs === undefined) return;
        const begun = session.autoplay({
          count,
          bet: betOf(bet),
          minIntervalMs,
        });
        if (!begun.ok) app.accept({ kind: "refused" }, "player");
      },
      stopAutoplay: (): void => {
        session.stopAutoplay("player");
      },
      // The player's seed for the next signed start (W-83).
      seed: seedViewOf(session),
    },
  });
  mountGame(options, session);
};
