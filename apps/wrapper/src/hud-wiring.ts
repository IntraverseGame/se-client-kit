// The Wrapper's side of a game-owned HUD (W-104 to W-112, RFC-013): for a
// session whose redeem answer holds the grant (`PlaySession.controls`), the
// ports the shell's bridge checks a granted game's commands through (its state
// at the moment of each check, W-106's activation, the confirm of a raised
// stake and S3's "Keep playing at X?", the autoplay dialog, and the session's
// own start and cash-out), and what the game is sent of the money, the policy,
// and the statuses as the UI's state changes (W-107; `confirming` while the
// confirm is open, D5). A withdrawn grant reloads the frame without the HUD
// (D6). Wired only for a granted session (hud-mount.ts). Only the shell
// builds and signs; nothing here holds a key, a token, or the balance the game
// is never sent.

import {
  type ActivationWindow,
  autoplayPolicyOf,
  createDomActivation,
  type GameMount,
  type GameMountOptions,
  type GameSdkPolicy,
  type HudOptions,
  type Logger,
  type PlaySession,
} from "@intraverse/se-client-shell";

import { strategyShapeOf } from "./autoplay-strategy.ts";
import { createAutoplayDialog } from "./hud-autoplay-dialog.ts";
import { type ConfirmQuestion, createRaiseConfirm } from "./hud-dialogs.ts";
import { createHudLog } from "./hud-log.ts";
import { ladderAmount, moneyOf, policyOf, statusOf } from "./hud-money.ts";
import { messagesFor } from "./messages.ts";
import { stagePlan } from "./stage-plan.ts";
import type { Intents, ViewOptions } from "./view-options.ts";
import type { WrapperApp, WrapperAppOptions } from "./wrapper-app.ts";

type Mounted = Extract<GameMount, { readonly ok: true }>;

/** The page's platform for a granted session (boot.ts). */
export type HudPlatform = {
  /** The Wrapper's window, for W-106's activation (`createDomActivation`). */
  readonly window: ActivationWindow;
  readonly timers: WrapperAppOptions["timers"];
  /** The configuration's `gameSdk` (W-110), when it sets one. */
  readonly gameSdk?: GameSdkPolicy | undefined;
  /** Game origins never granted the HUD (S1, `gameSdk.denyOrigins`). */
  readonly denyOrigins?: readonly string[] | undefined;
  /** The configuration's `stepsAutoplay`: steps rounds may autoplay. */
  readonly stepsAutoplay?: boolean;
  /** The page's log: the grant's counts (D14). */
  readonly logger: Logger;
};

/** The session's calls a granted game's commands go to (session-wiring.ts). */
export type HudPorts = {
  /** The session's start at `bet`, as the bar's: `true` when it returned. */
  readonly start: (
    bet: Parameters<NonNullable<Intents["start"]>>[0],
  ) => Promise<boolean>;
  readonly cashOut: () => Promise<boolean>;
  /**
   * The bar's controls are held: a call or "Check again" in flight, or every
   * place taken. The game's `stake`, `start`, and `cashout` get `not_now`.
   */
  readonly busy: () => boolean;
  /** The bar's begin of a run (autoplay-wiring.ts). */
  readonly autoplay: NonNullable<Intents["autoplay"]>;
};

export type HudWiringOptions = HudPlatform &
  HudPorts & {
    readonly app: WrapperApp;
    readonly doc: Document;
    /** The grant was withdrawn: the frame mounts again without it (D6). */
    readonly withdrawn: () => void;
  };

export type HudWiring = {
  /** The mount's option of the HUD (W-104). */
  readonly options: Pick<GameMountOptions, "hud">;
  /** The mount accepted: what the game is sent goes through it. */
  readonly mounted: (mount: Mounted) => void;
};

export const wireHud = (
  options: HudWiringOptions,
  session: PlaySession,
): HudWiring => {
  const { app, doc, timers } = options;
  const log = createHudLog(options.logger);
  let mount: Mounted | undefined;
  // The stake the game armed (base units), and the last one the player bet
  // with (W-106's baseline): `bet.defaultBet` until a start is accepted.
  let armed: string | undefined;
  let baseline: string | undefined;
  let grant: Pick<NonNullable<ViewOptions["hud"]>, "toasts"> | undefined;
  // Their button that goes on counts only while seen uncovered, where the
  // browser can tell (S9, hud-dialogs.ts).
  const raise = createRaiseConfirm(doc, timers);
  const autoplayDialog = createAutoplayDialog(doc, timers);
  const dialogs = [raise, autoplayDialog];
  doc.body.append(...dialogs.map(dialog => dialog.element));
  const dialogOpen = (): boolean => dialogs.some(dialog => dialog.isOpen());
  const closeDialogs = (): void => {
    for (const dialog of dialogs) dialog.close();
  };
  // Installed only for a granted session: it marks and consumes the Wrapper's
  // own presses (W-106); a consumption that fails the self-check withdraws.
  const activation = createDomActivation({
    window: options.window,
    // The mark's 5 s expiry reads the injected clock (W-106).
    now: timers.now,
    onSelfCheckFailed: () => mount?.withdrawGrant(),
  });
  const snapshot = () => app.state().snapshot;
  const steps = options.stepsAutoplay === true;
  const language = () => messagesFor(snapshot()?.context.language);
  const armedText = (): string | undefined => {
    const shown = snapshot();
    return shown === undefined
      ? undefined
      : moneyOf(shown, armed).armed?.formatted;
  };
  const showView = (): void => {
    const text = armedText();
    app.hud(
      grant === undefined
        ? undefined
        : {
            toasts: grant.toasts,
            ...(text === undefined ? {} : { armed: text }),
            dialogOpen: dialogOpen(),
          },
    );
  };
  const running = (): boolean => session.autoplayState().kind === "running";
  // What the game is sent, on every update; the bridge sends only a change.
  const send = (): void => {
    const shown = snapshot();
    if (mount === undefined || shown === undefined) return;
    mount.money(moneyOf(shown, armed));
    mount.autoplayPolicy(policyOf(shown, app.freeBet()?.on === true, steps));
    mount.status(
      raise.isOpen() ? "confirming" : statusOf(app.state(), running()),
    );
  };
  const unfollow = app.onUpdate(state => {
    send();
    // A confirm closes as a cancel once the frame turns inert for another
    // reason (W-106); so does the autoplay dialog.
    if (
      dialogOpen() &&
      stagePlan(language().messages, state, app.calling(), {
        toasts: "wrapper",
        dialogOpen: false,
      }).inert
    ) {
      closeDialogs();
    }
  });
  // A dialog shown or gone makes the frame inert or live (W-109), and the
  // confirm's `confirming` status begins or ends (D5).
  const whileOpen = async <Result>(
    ask: () => Promise<Result>,
  ): Promise<Result> => {
    const asked = ask();
    showView();
    send();
    try {
      return await asked;
    } finally {
      showView();
      send();
    }
  };
  const confirm = (question: ConfirmQuestion): Promise<boolean> => {
    const { messages, language: lang } = language();
    return whileOpen(() => raise.ask(messages, lang, question));
  };
  // The player's last bet, as the ladder shows it: none before a first one.
  const lastBet = (): string | undefined => {
    const shown = snapshot();
    return shown === undefined || baseline === undefined
      ? undefined
      : ladderAmount(shown, baseline)?.formatted;
  };

  const hud: HudOptions = {
    get mode() {
      return snapshot()?.context.mode ?? "real";
    },
    get unit() {
      return snapshot()?.bet.balance.unit ?? "";
    },
    get decimals() {
      return snapshot()?.bet.balance.decimals ?? -1;
    },
    activation,
    state: () => {
      const shown = snapshot();
      return {
        live: app.frameLive() && !options.busy(),
        freeBetArmed: app.freeBet()?.on === true,
        autoplayRunning: running(),
        autoplayDialogOpen: autoplayDialog.isOpen(),
        cashOutOpen: app.state().check?.cashOutOffered === true,
        balance: shown?.bet.balance.value ?? "0",
        baseline: baseline ?? shown?.bet.defaultBet.value ?? "0",
        // The start gap is the policy's whatever `stepsAutoplay` says: the
        // flag gates autoplay only.
        minIntervalMs: autoplayPolicyOf(shown, true)?.minIntervalMs ?? 0,
      };
    },
    arm: amount => {
      armed = amount;
      // The game's next `money` carries it before the `ok` (W-107).
      send();
      showView();
    },
    confirm: stake => {
      const last = lastBet();
      return confirm({
        kind: "raise",
        stake: stake.formatted,
        ...(last === undefined ? {} : { last }),
      });
    },
    keepPlaying: stake => confirm({ kind: "keep", stake: stake.formatted }),
    start: async amount => {
      const shown = snapshot();
      const bet = shown === undefined ? undefined : ladderAmount(shown, amount);
      if (bet === undefined) return false;
      const done = await options.start(bet);
      // The stake of an accepted start, confirmed or not (W-106).
      if (done) baseline = amount;
      return done;
    },
    cashOut: options.cashOut,
    autoplay: request => {
      const shown = snapshot();
      const policy = autoplayPolicyOf(shown, steps);
      const value = armed ?? shown?.bet.defaultBet.value;
      const bet =
        shown === undefined || value === undefined
          ? undefined
          : ladderAmount(shown, value);
      if (policy === undefined || bet === undefined) {
        return Promise.resolve("cancelled");
      }
      // A config round's run takes the strategy the player picks (RFC-010 D).
      const strategy = strategyShapeOf(shown);
      const { messages, language: lang } = language();
      return whileOpen(() =>
        autoplayDialog.ask(
          messages,
          lang,
          {
            // The request's rounds and limits, as the game sent them.
            ...request,
            counts: policy.counts,
            requireLossLimit: policy.requireLossLimit,
            stake: bet,
            stopOnWin: request.stopOnWin === true,
            ...(strategy === undefined ? {} : { strategy }),
          },
          (count, limits) => {
            const answer = options.autoplay(count, bet, limits);
            // The run's stake becomes the baseline (W-111).
            if (answer === "begun") baseline = bet.value;
            return answer;
          },
        ),
      );
    },
    onGrant: (state, toasts, why) => {
      grant = state === "effective" ? { toasts } : undefined;
      if (grant === undefined) closeDialogs();
      showView();
      send();
      if (state === "effective") {
        log("granted", "grant");
        return;
      }
      // The bridge closed: the game plays under the bar from a fresh frame.
      log("withdrawn", why ?? "withdrawn");
      mount = undefined;
      unfollow();
      for (const dialog of dialogs) dialog.element.remove();
      options.withdrawn();
    },
    onRefused: reason => {
      log("refused", reason);
    },
  };

  return {
    options: { hud },
    mounted: next => {
      mount = next;
    },
  };
};
