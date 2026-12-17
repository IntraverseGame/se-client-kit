// The game bridge (W-37, W-38, W-23's pre-check, the edge cases of a pick).
// The Wrapper mounts the game iframe and gives the bridge the frame's window,
// the game origin D, a way to listen for `message` events, and the pick use
// case. The bridge holds no key, no token, and no signing capability: it sends
// the game only the allow-listed copy of a validated Snapshot (its `steps` copy,
// or its `playback` copy, in a presentation the game declared), answers,
// `layout` (`inset`, RFC-005), `settings` (`turbo`, RFC-010), `sound`
// (`sound`, RFC-012, controller-settings.ts), `rounds` (`overlap`, RFC-011), and,
// to a game granted the HUD, `controls`, `money`,
// `autoplayPolicy`, and `status` (W-104 to W-112, controller-hud.ts), always
// with `targetOrigin = D`; it tells the session when a `reveal` game's reveal
// begins and ends (controller-reveal.ts, ADR-019), and hands an accepted pick
// to the use case. Every message from the frame's source is counted against
// the rate bound before it is parsed (bridge-rules.ts). It touches no
// global: the window, the listener, and the clock are injected.

import {
  createRateBound,
  createRoundsSender,
  createVersionRule,
  gameCopyOf,
  type HeldCopy,
} from "./bridge-rules.ts";
import type {
  ControllerBridge,
  ControllerBridgeOptions,
  ControllerBridgeState,
  GameMessageEvent,
  PickOutcome,
  PickUseCase,
  SessionOwned,
} from "./controller-bridge-types.ts";
import { createHudController } from "./controller-hud.ts";
import { createLayoutSender } from "./controller-layout.ts";
import { checkMount, type ControllerMountRefusal } from "./controller-mount.ts";
import { createPicks } from "./controller-picks.ts";
import {
  CONTROLLER_SCHEMA,
  type GameCapability,
  type HelloMessage,
  type RejectReason,
  type RevealedMessage,
  type WrapperMessage,
} from "./controller-protocol.ts";
import {
  createRevealFollower,
  type RevealMountOptions,
} from "./controller-reveal.ts";
import {
  createSettingsSender,
  createSoundSender,
} from "./controller-settings.ts";
import { isCompatible, parseGameMessage } from "./game-message.ts";

export type {
  ControllerBridge,
  ControllerBridgeOptions,
  ControllerBridgeState,
  PickOutcome,
  PickUseCase,
  SessionOwned,
};

export type { ControllerMountRefusal, RevealMountOptions };

export type ControllerBridgeResult =
  | { readonly ok: true; readonly bridge: ControllerBridge }
  | { readonly ok: false; readonly refusal: ControllerMountRefusal };

/**
 * Mounts the bridge to the game frame, or refuses (W-37). A message is accepted
 * only if its `source` is `frame` and its `origin` is D, within the rate bound,
 * and only if it parses against `se.controller/1` (W-38).
 */
export const createControllerBridge = (
  options: ControllerBridgeOptions,
): ControllerBridgeResult => {
  const refusal = checkMount(options);
  if (refusal !== undefined) return Object.freeze({ ok: false, refusal });

  const { gameOrigin, frame, pick, clock, insetBottom, playSettings } = options;
  let state: ControllerBridgeState = "awaiting-hello";
  // W-38's messages flow only once the `controls` answer let them begin.
  let begun = false;
  // The `version` given, whether or not its copy could be built.
  const versions = createVersionRule();
  // The latest Snapshot whose copy was built, with that copy.
  let latest: HeldCopy | undefined;
  let sent: HeldCopy["snapshot"] | undefined;
  let hello: HelloMessage | undefined;
  const reveal = createRevealFollower(options);
  const rate = createRateBound();
  const capabilities = (): readonly GameCapability[] =>
    hello?.capabilities ?? [];
  const open = (): boolean =>
    state !== "closed" && state !== "incompatible" && state !== "blocked";

  const post = (message: WrapperMessage): void => {
    try {
      frame.postMessage(message, gameOrigin);
    } catch {
      // A frame that navigated away or throws: the message is dropped.
    }
  };

  const stop = (next: "incompatible" | "blocked"): void => {
    state = next;
    reveal.end();
    hud.close();
    if (next === "blocked") options.onBlocked?.();
    else options.onIncompatible();
  };

  // Only in a presentation the game declared; otherwise the game is not
  // compatible, and nothing more is sent or accepted (W-38, RFC-003).
  const forward = (): void => {
    if (latest === undefined || hello === undefined) return;
    const { snapshot, copy } = latest;
    if (!hello.presentations.includes(snapshot.presentation)) {
      stop("incompatible");
      return;
    }
    sent = snapshot;
    post(
      Object.freeze({
        schema: CONTROLLER_SCHEMA,
        type: "snapshot",
        snapshot: copy,
      }),
    );
    rounds.presented();
    reveal.sent(snapshot);
  };

  const reject = (id: string, reason: RejectReason): void => {
    if (state !== "ready") return;
    post(
      Object.freeze({ schema: CONTROLLER_SCHEMA, type: "reject", id, reason }),
    );
  };

  const layout = createLayoutSender(post, () => state === "ready" && begun);
  const settings = createSettingsSender(post, () => state === "ready" && begun);
  const sound = createSoundSender(post, () => state === "ready" && begun);
  const rounds = createRoundsSender(options.depth, post, options.onRounds);

  // The `snapshot` due now goes first (after `money` and `autoplayPolicy` for a
  // game whose grant took effect, W-107), then the `layout` that acknowledges
  // `inset` (0 while granted), the `settings` of a `turbo` game and the
  // `sound` of a `sound` game (never while granted), the `status` of a
  // granted game, then the `rounds` of an `overlap` game, which waits for the
  // session's first validated Snapshot.
  const begin = (effective: boolean): void => {
    if (state !== "ready" || hello === undefined) return;
    begun = true;
    if (effective) hud.sendMoney();
    forward();
    if (state !== "ready") return;
    const declared = hello.capabilities ?? [];
    reveal.accepted(declared, sent);
    if (declared.includes("overlap")) versions.perRound();
    options.onCapabilities?.(declared);
    layout.acknowledge(declared, effective ? (): number => 0 : insetBottom);
    if (effective) {
      hud.sendStatus();
    } else {
      settings.acknowledge(declared, playSettings);
      sound.acknowledge(declared, options.audible);
    }
    if (options.presented?.() === true) rounds.presented();
    rounds.declare(declared);
  };

  const hud = createHudController({
    hud: options.hud,
    gate: options.gameSdk,
    clock,
    post,
    begin,
    withdrawn: () => {
      layout.send(insetBottom?.() ?? 0);
      settings.acknowledge(capabilities(), playSettings);
      sound.acknowledge(capabilities(), options.audible);
    },
    depth: () =>
      capabilities().includes("overlap") ? (options.depth?.() ?? 1) : 1,
  });

  const onHello = (message: HelloMessage): void => {
    if (state !== "awaiting-hello") return;
    if (!isCompatible(message)) {
      stop("incompatible");
      return;
    }
    state = "ready";
    hello = message;
    const outcome = hud.hello(message);
    if (outcome === "blocked") stop("blocked");
    else if (outcome === "begin") begin(false);
  };

  const picks = createPicks({
    pick,
    hud,
    sent: () => sent,
    running: () => options.hud?.state().autoplayRunning === true,
    reject,
  });

  const onRevealed = ({ roundId, id }: RevealedMessage): void => {
    if (state !== "ready") return;
    // An `id` comes only from a granted game (W-105): else a schema failure.
    if (id !== undefined && !hud.effective()) return;
    reveal.revealed(roundId);
    if (id !== undefined && hud.admit(id)) hud.settle(id);
  };

  const onMessage = (event: GameMessageEvent): void => {
    if (!open() || event.source !== frame) return;
    // Counted before the origin check and the parse (decision 62).
    const verdict = rate(clock.now());
    if (verdict === "close") {
      stop("incompatible");
      return;
    }
    if (verdict === "ignore" || event.origin !== gameOrigin) return;
    const parsed = parseGameMessage(event.data);
    if (parsed.kind === "hello") {
      onHello(parsed.message);
    } else if (state !== "ready") {
      // W-38: nothing is answered before the `hello`.
    } else if (parsed.kind === "action") {
      picks.action(parsed.message);
    } else if (parsed.kind === "revealed") {
      onRevealed(parsed.message);
    } else if (parsed.kind === "invalid-action") {
      picks.invalid(parsed.id);
    } else if (parsed.kind === "sound") {
      // Only from a `sound` game, never while its grant is in effect (W-107).
      if (!sound.acknowledged() || hud.effective()) return;
      const audible = options.onSound?.(parsed.on);
      if (audible !== undefined) sound.answer(audible);
    } else if (parsed.kind === "sound-blocked") {
      // As `sound`; a blocked audio counts only after "audible now" (RFC-012).
      if (!sound.acknowledged() || hud.effective()) return;
      if (!parsed.blocked || sound.on())
        options.onSoundBlocked?.(parsed.blocked);
    } else if (parsed.kind === "controlsAck") {
      hud.ack();
    } else if (parsed.kind === "command") {
      hud.command(parsed);
    }
  };

  const unsubscribe = options.listen(onMessage);

  const bridge: ControllerBridge = Object.freeze({
    sendSnapshot: (snapshot): void => {
      if (!open()) return;
      if (!versions.admit(snapshot)) return;
      const copy = gameCopyOf(snapshot);
      options.onCopy?.(copy !== undefined);
      // A copy that failed closed is not forwarded: the game keeps the last
      // copy it was sent, and the pre-check the last Snapshot sent.
      if (copy === undefined) return;
      latest = { snapshot, copy };
      if (state === "ready" && begun) forward();
    },
    state: (): ControllerBridgeState => state,
    layout: (value: number): void => {
      // While granted the band is 0: there is no bar (W-107).
      if (!hud.effective()) layout.send(value);
    },
    settings: (next): void => {
      if (!hud.effective()) settings.send(next);
    },
    sound: (on: boolean): void => {
      if (!hud.effective()) sound.send(on);
    },
    presented: (): void => {
      if (open()) rounds.presented();
    },
    money: hud.money,
    autoplayPolicy: hud.autoplayPolicy,
    status: hud.status,
    withdrawGrant: hud.withdraw,
    close: (): void => {
      if (state === "closed") return;
      state = "closed";
      reveal.end();
      hud.close();
      unsubscribe();
    },
  });
  return Object.freeze({ ok: true, bridge });
};
