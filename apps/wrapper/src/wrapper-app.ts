// The Wrapper's UI controller: it holds `WrapperState`, renders it, and polls
// the Snapshot while a round is `starting` or `resolving`, or while its move or
// cash-out is not confirmed (W-16). It reads only through the session's read
// port (a validated Snapshot or typed error, W-28), never a key or a token; a
// Snapshot dropped for a lower `version` (W-29) is read again. The session
// (session-wiring.ts) supplies the read and the intents through `connect`, the
// shell's checks with its reads (W-19, W-84), and the states it decides at open
// through `block`.

import { createAppExtras } from "./app-extras.ts";
import { createPlaySettings } from "./play-settings.ts";
import { createResultFocus, followed, revealing } from "./poll-follow.ts";
import { createView } from "./render.ts";
import type { SnapshotRead } from "./round-input.ts";
import { createSnapshotPoller } from "./snapshot-poller.ts";
import {
  createSnapshotReread,
  droppedLower,
  readQuietly,
} from "./snapshot-reread.ts";
import type {
  ChangeCause,
  DelegationView,
  Intents,
  ViewOptions,
} from "./view-options.ts";
import type {
  RoundIntents,
  WrapperApp,
  WrapperAppOptions,
} from "./wrapper-app-types.ts";
import {
  acceptRead,
  block,
  type BlockingState,
  clearProblem,
  failRound,
  gameCopied,
  initialState,
  leaveEndedRound,
  type WrapperState,
} from "./wrapper-state.ts";

export type { RoundIntents, WrapperApp, WrapperAppOptions };

export const createWrapperApp = (options: WrapperAppOptions): WrapperApp => {
  let state: WrapperState = {
    ...initialState,
    offline: options.connectivity?.onLine() === false,
  };
  let verifyBaseUrl: string | undefined;
  let links: ViewOptions["links"];
  let calling = false;
  let delegation: DelegationView | undefined;
  let hud: ViewOptions["hud"];
  const updated = new Set<(state: WrapperState) => void>();
  const render = (cause: ChangeCause): void => {
    view.update(state, cause);
    for (const listener of updated) listener(state);
  };
  const repaint = (): void => render("poll");
  const then =
    <T>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      repaint();
    };
  const playSettings = createPlaySettings(repaint);
  const extras = createAppExtras(options.timers.now, repaint);
  let readSnapshot: (() => Promise<SnapshotRead>) | undefined;
  let roundIntents: RoundIntents = {};
  // The ended round the player started from (W-40), left once another shows.
  let startedFrom: string | undefined;
  const focus = createResultFocus();
  // `apply`, `view`, `poller`, and `reread` refer to each other (called later).
  const apply = (next: WrapperState, cause: ChangeCause): void => {
    if (next === state) return;
    state = next;
    const shownRound = state.snapshot?.roundId;
    if (
      startedFrom !== undefined &&
      shownRound !== undefined &&
      shownRound !== startedFrom
    ) {
      state = leaveEndedRound(state, startedFrom);
      startedFrom = undefined;
    }
    state = extras.follow(state);
    render(focus.causeOf(state, cause));
    const { round, unconfirmed } = followed(state);
    poller.follow(round, unconfirmed);
    // A re-read stops the moment one may no longer run (W-35): no timer stays.
    if (!mayReread()) reread.stop();
  };
  // A read nobody asked for (RFC-001 Q16), applied only as a Snapshot or the
  // session's end: when the page returns. A final state is kept.
  const readQuiet = (): Promise<void> =>
    readQuietly(readSnapshot, read => apply(acceptRead(state, read), "poll"));

  /** Applies a read; a Snapshot dropped for a lower `version` is read again. */
  const take = (read: SnapshotRead, cause: ChangeCause): void => {
    const lower = droppedLower(state, read);
    apply(acceptRead(state, read), cause);
    if (lower) reread.dropped();
  };

  const readOnce = async (cause: ChangeCause): Promise<void> => {
    const port = readSnapshot;
    if (port === undefined) return;
    let read: SnapshotRead;
    try {
      read = await port();
    } catch {
      read = { kind: "network" };
    }
    take(read, cause);
  };

  /** "Try again", "Back to start" (W-42): the Snapshot is read again. */
  const retry = (): void => {
    apply(clearProblem(state), "player");
    void readOnce("player");
  };

  /**
   * "Check again" (W-33, W-35, W-16): the session's read, as the player asked.
   * Like "try again", it first clears a typed error the round shows, so the
   * reads it stopped (the background read of a move not confirmed) resume.
   */
  const checkAgainOf = (check: () => void) => (): void => {
    apply(clearProblem(state), "player");
    check();
  };

  const viewOptions = (): ViewOptions => {
    const { checkAgain } = roundIntents;
    const settings = playSettings.view();
    const intents: Intents = {
      ...roundIntents,
      ...(checkAgain === undefined
        ? {}
        : { checkAgain: checkAgainOf(checkAgain) }),
      ...(readSnapshot === undefined ? {} : { retry }),
      ...(options.copyText === undefined ? {} : { copyText: options.copyText }),
    };
    return {
      intents,
      ...(verifyBaseUrl === undefined ? {} : { verifyBaseUrl }),
      ...(links === undefined ? {} : { links }),
      ...(calling ? { calling } : {}),
      ...extras.viewParts(),
      ...(delegation === undefined ? {} : { delegation }),
      ...(settings === undefined ? {} : { settings }),
      ...(hud === undefined ? {} : { hud }),
    };
  };

  const view = createView(options.doc, options.host, viewOptions);

  const poller = createSnapshotPoller({
    read: (): Promise<SnapshotRead> =>
      readSnapshot === undefined
        ? Promise.resolve({ kind: "network" })
        : readSnapshot(),
    timers: options.timers,
    onRead: (read: SnapshotRead): void => {
      take(read, "poll");
    },
    onSlow: (): void => {
      apply({ ...state, slow: true }, "poll");
    },
    ...(options.pollConfig === undefined ? {} : { config: options.pollConfig }),
  });

  // Only where no poll runs and no typed error or blocking state shows (W-35).
  const mayReread = (): boolean =>
    readSnapshot !== undefined &&
    !poller.running() &&
    followed(state).round !== undefined;

  const reread = createSnapshotReread({
    read: (): Promise<SnapshotRead> =>
      readSnapshot === undefined
        ? Promise.resolve({ kind: "network" })
        : readSnapshot(),
    timers: options.timers,
    onRead: (read: SnapshotRead): boolean => {
      const lower = droppedLower(state, read);
      apply(acceptRead(state, read), "poll");
      return lower;
    },
    mayRead: mayReread,
    ...(options.pollConfig === undefined ? {} : { config: options.pollConfig }),
  });

  const unsubscribe = options.connectivity?.subscribe(() => {
    const offline = options.connectivity?.onLine() === false;
    apply({ ...state, offline }, "poll");
    if (!offline && state.connectionProblem) {
      // The connection came back: read the Snapshot first (W-43).
      if (poller.running()) {
        poller.pollNow();
      } else {
        void readOnce("poll");
      }
    }
  });
  render("poll");

  return Object.freeze({
    configure: (config): void => {
      verifyBaseUrl = config.verifyBaseUrl;
      extras.configure(config.stepsAutoplay === true);
      apply({ ...state, connectionProblem: false }, "poll");
    },
    allowLinks: then(rules => {
      links = rules;
    }),
    callInFlight: then(inFlight => {
      calling = inFlight;
    }),
    connect: (session): void => {
      readSnapshot = session.readSnapshot;
      extras.opened(session.readGrants);
      const { start, ...others } = session.intents ?? {};
      roundIntents =
        start === undefined
          ? others
          : {
              ...others,
              start: (bet, grantId) => {
                if (!extras.admitStart()) return;
                startedFrom = state.endedRound?.roundId;
                focus.started();
                view.started();
                start(bet, grantId);
              },
            };
      render("poll");
      void readOnce("poll");
    },
    accept: (read: SnapshotRead, cause: ChangeCause): void => take(read, cause),
    earlierRound: (round): void =>
      apply({ ...state, earlierRound: round }, "poll"),
    block: (blocking: BlockingState, cause: ChangeCause = "poll"): void =>
      apply(block(state, blocking), cause),
    roundFailed: (failed): void => apply(failRound(state, failed), "poll"),
    gameIncompatible: (): void => {
      // An incompatible game is sent nothing more: no turbo button.
      playSettings.capable(false);
      apply({ ...state, gameIncompatible: true }, "poll");
    },
    gameBlocked: (): void => apply({ ...state, gameBlocked: true }, "poll"),
    hud: then(next => {
      hud = next;
    }),
    frameLive: view.frameLive,
    frameCovered: view.frameCovered,
    freeBet: extras.freeBet,
    onUpdate: listener => {
      updated.add(listener);
      return () => updated.delete(listener);
    },
    gameRevealing: revealing(() => state, apply, focus),
    gameCopied: (copied: boolean): void =>
      apply(gameCopied(state, copied), "poll"),
    gameHost: (): HTMLElement => view.gameHost,
    state: (): WrapperState => state,
    calling: (): boolean => calling || extras.running(),
    autoplayRule: extras.rule,
    autoplayRun: (next, limitStop): void => {
      extras.setRun(next, limitStop);
      render("poll");
    },
    gameCapable: (capabilities): void => {
      playSettings.capable(capabilities.includes("turbo"));
      const { gameInset: _was, ...rest } = state;
      apply(
        capabilities.includes("inset") ? { ...state, gameInset: true } : rest,
        "poll",
      );
    },
    playSettings: playSettings.current,
    onPlaySettings: playSettings.onChange,
    delegation: then(next => {
      delegation = next;
    }),
    evidence: then(extras.setEvidence),
    keptEvidence: extras.evidence,
    overlap: then(extras.setOverlap),
    sound: then(extras.setSound),
    dismissProblem: (): void => apply(clearProblem(state), "poll"),
    readQuiet,
    dispose: (): void => {
      poller.stop();
      reread.stop();
      unsubscribe?.();
    },
  });
};
