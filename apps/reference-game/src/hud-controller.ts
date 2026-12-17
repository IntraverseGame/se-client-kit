// The game's side of the HUD grant (W-104 to W-112, RFC-013): while the
// Wrapper grants it the HUD, the game keeps what `money` and `autoplayPolicy`
// say, sends the player's stake, bet, cash-out, and autoplay presses as the
// SDK's commands, one at a time, and keeps why the Wrapper refused the last
// one. It never holds a balance (decision 103) and decides nothing: the
// Wrapper checks every command (W-105). Without the grant, or once it is
// withdrawn, there is no HUD and every press is ignored.

import {
  type AutoplayPolicy,
  ControllerError,
  type ControllerErrorReason,
  type GameSdk,
  type Money,
} from "@intraverse/se-client-game-sdk-ts";

/** The game's own HUD while granted: what it was sent, and its last command. */
export type Hud = {
  /** The stake ladder, the armed stake, the payout, and the banked amount. */
  readonly money: Money | undefined;
  /** The round counts autoplay may run, or `null` when it is off. */
  readonly autoplay: AutoplayPolicy | undefined;
  /** A command waits for its answer: the HUD's controls are held. */
  readonly busy: boolean;
  /** Why the Wrapper refused the player's last command. */
  readonly refused: ControllerErrorReason | undefined;
};

export type HudCommands = {
  /** Arms the ladder's stake whose `value` is `amount`. */
  readonly stake: (amount: string) => void;
  /** Starts a round at the armed stake, from the player's press. */
  readonly bet: () => void;
  /** Cashes out the open round, from the player's press. */
  readonly cashOut: () => void;
  /** Opens the Wrapper's autoplay dialog, from the player's press. */
  readonly autoplay: () => void;
};

/** Why a command did not succeed; the SDK rejects with nothing else. */
export const reasonOf = (error: unknown): ControllerErrorReason =>
  error instanceof ControllerError ? error.reason : "failed";

/**
 * Follows the grant of `sdk`, calling `onHud` with the HUD while granted and
 * `undefined` otherwise; `close` stops it.
 */
export const createHudController = (
  sdk: GameSdk,
  onHud: ((hud: Hud | undefined) => void) | undefined,
): HudCommands & { readonly close: () => void } => {
  let money: Money | undefined;
  let autoplayPolicy: AutoplayPolicy | undefined;
  let busy = 0;
  let refused: ControllerErrorReason | undefined;
  let closed = false;

  const show = (): void => {
    if (closed) return;
    onHud?.(
      sdk.grant.granted
        ? Object.freeze({
            money,
            autoplay: autoplayPolicy,
            busy: busy > 0,
            refused,
          })
        : undefined,
    );
  };

  const command = (run: () => Promise<void>): void => {
    if (closed || !sdk.grant.granted || busy > 0) return;
    busy += 1;
    refused = undefined;
    show();
    void run()
      .catch((error: unknown) => {
        refused = reasonOf(error);
      })
      .finally(() => {
        busy -= 1;
        show();
      });
  };

  const unsubscribe = [
    sdk.on("money", next => {
      money = next;
      show();
    }),
    sdk.on("autoplayPolicy", next => {
      autoplayPolicy = next;
      show();
    }),
    // The grant is gone: the HUD goes, and the Wrapper's bar plays the game.
    sdk.on("grantWithdrawn", () => {
      refused = undefined;
      show();
    }),
  ];
  show();

  return Object.freeze({
    stake: (amount: string): void => {
      command(() => sdk.setStake(amount));
    },
    bet: (): void => {
      const armed = money?.armed;
      if (armed !== null && armed !== undefined) {
        command(() => sdk.start(armed.value));
      }
    },
    cashOut: (): void => {
      command(() => sdk.cashOut());
    },
    autoplay: (): void => {
      const [rounds] = autoplayPolicy?.counts ?? [];
      // The Wrapper's dialog lets the player change every suggestion.
      if (rounds !== undefined) command(() => sdk.autoplay({ rounds }));
    },
    close: (): void => {
      closed = true;
      for (const stop of unsubscribe) stop();
    },
  });
};
