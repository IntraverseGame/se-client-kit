// The game bridge (W-37, W-38, W-23's pre-check, the edge cases of a pick).
// The Wrapper mounts the game iframe and gives the bridge the frame's window,
// the game origin D, a way to listen for `message` events, and the pick use
// case. The bridge holds no key, no token, and no signing capability: it sends
// the game only the allow-listed copy of a validated Snapshot (its `steps` copy,
// or its `playback` copy, in a presentation the game declared), `reject`
// messages, to a game that declared the `inset` capability, the `layout`
// message (the band the Wrapper's bar covers, RFC-005), and, to a game that
// declared the `turbo` capability, the `settings` message (the player's play
// settings, RFC-010), to a game that declared `overlap`, the `rounds` message
// (RFC-011), and tells the session when a `reveal` game's reveal of a result
// begins and ends (controller-reveal.ts, ADR-019), to a game that declared
// `sound`, the `sound` message (ADR-020), and passes the game's `sound`
// request on to the shell (`onSoundRequest`), always with
// `targetOrigin = D`, and hands an accepted pick to the use case. It touches
// no global: the window and the listener are injected.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import {
  createRoundsSender,
  createVersionRule,
  gameCopyOf,
  type HeldCopy,
  preCheck,
  repeated,
} from "./bridge-rules.ts";
import type {
  ControllerBridge,
  ControllerBridgeOptions,
  ControllerBridgeState,
  PickOutcome,
  PickUseCase,
} from "./controller-bridge-types.ts";
import type { GameMessageEvent } from "./controller-frame.ts";
import { createLayoutSender } from "./controller-layout.ts";
import { checkMount, type ControllerMountRefusal } from "./controller-mount.ts";
import {
  type ActionMessage,
  CONTROLLER_SCHEMA,
  type HelloMessage,
  type Pick,
  type RejectReason,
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
};

export type { ControllerMountRefusal, RevealMountOptions };

export type ControllerBridgeResult =
  | { readonly ok: true; readonly bridge: ControllerBridge }
  | { readonly ok: false; readonly refusal: ControllerMountRefusal };

/**
 * Mounts the bridge to the game frame, or refuses (W-37). A message is accepted
 * only if its `source` is `frame` and its `origin` is D, and only if it parses
 * against `se.controller/1` (W-38).
 */
export const createControllerBridge = (
  options: ControllerBridgeOptions,
): ControllerBridgeResult => {
  const refusal = checkMount(options);
  if (refusal !== undefined) return Object.freeze({ ok: false, refusal });

  const {
    gameOrigin,
    frame,
    pick,
    onIncompatible,
    onCopy,
    onSent,
    onCapabilities,
    insetBottom,
    playSettings,
    soundEnabled,
  } = options;
  let state: ControllerBridgeState = "awaiting-hello";
  // The `version` given, whether or not its copy could be built.
  const versions = createVersionRule();
  // The latest Snapshot whose copy was built, with that copy.
  let latest: HeldCopy | undefined;
  let sent: ValidSnapshotV2 | undefined;
  let declared: readonly HelloMessage["presentations"][number][] = [];
  let inFlight = false;
  let soundCapable = false;
  let overlapping = false;
  const reveal = createRevealFollower(options);

  const post = (message: WrapperMessage): void => {
    try {
      frame.postMessage(message, gameOrigin);
    } catch {
      // A frame that navigated away or throws: the message is dropped.
    }
  };

  const incompatible = (): void => {
    state = "incompatible";
    reveal.end();
    onIncompatible();
  };

  // Only in a presentation the game declared; otherwise the game is not
  // compatible, and nothing more is sent or accepted (W-38, RFC-003).
  const forward = (): void => {
    if (latest === undefined) return;
    const { snapshot, copy } = latest;
    if (!declared.includes(snapshot.presentation)) {
      incompatible();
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
    onSent?.(snapshot);
    rounds.presented();
    reveal.sent(snapshot);
  };

  const reject = (id: string, reason: RejectReason): void => {
    if (state !== "ready") return;
    post(
      Object.freeze({ schema: CONTROLLER_SCHEMA, type: "reject", id, reason }),
    );
  };

  const runPick = (id: string, request: Pick): void => {
    inFlight = true;
    const settle = (outcome: PickOutcome): void => {
      inFlight = false;
      if (!outcome.accepted) reject(id, outcome.reason);
    };
    let pending: Promise<PickOutcome>;
    try {
      pending = pick(request);
    } catch {
      settle({ accepted: false, reason: "not_active" });
      return;
    }
    void pending.then(settle, () => {
      // A use case that fails did not accept the pick.
      settle({ accepted: false, reason: "not_active" });
    });
  };

  const layout = createLayoutSender(post, () => state === "ready");
  const settings = createSettingsSender(post, () => state === "ready");
  const sound = createSoundSender(post, () => state === "ready");
  const rounds = createRoundsSender(options.depth, post, options.onRounds);

  const onHello = (hello: HelloMessage): void => {
    if (state !== "awaiting-hello") return;
    if (!isCompatible(hello)) {
      incompatible();
      return;
    }
    state = "ready";
    declared = hello.presentations;
    // The `snapshot` due now goes first, then the `layout` that acknowledges
    // `inset`, whether or not a `snapshot` went (RFC-005), then the
    // `settings` of a game that declared `turbo` (RFC-010), then the
    // `sound` of a game that declared `sound`, then the `rounds` of a game
    // that declared `overlap` (ADR-018), which waits for the session's first
    // validated Snapshot when it has none yet.
    forward();
    if (state !== "ready") return;
    const capabilities = hello.capabilities ?? [];
    reveal.accepted(capabilities, sent);
    overlapping = capabilities.includes("overlap");
    if (overlapping) versions.perRound();
    onCapabilities?.(capabilities, {
      ...(hello.controller === undefined
        ? {}
        : { controller: hello.controller }),
      ...(hello.multiBet === undefined ? {} : { multiBet: hello.multiBet }),
    });
    layout.acknowledge(capabilities, insetBottom);
    settings.acknowledge(capabilities, playSettings);
    soundCapable = capabilities.includes("sound");
    sound.acknowledge(capabilities, soundEnabled);
    if (options.presented?.() === true) rounds.presented();
    rounds.declare(capabilities);
  };

  const onAction = ({ id, args }: ActionMessage): void => {
    if (state !== "ready") return;
    if (inFlight) {
      reject(id, "busy");
      return;
    }
    const reason = preCheck(sent, args);
    if (reason === undefined) {
      runPick(id, args);
    } else {
      reject(id, reason);
    }
  };

  const onMessage = (event: GameMessageEvent): void => {
    if (state === "closed" || state === "incompatible") return;
    if (event.source !== frame || event.origin !== gameOrigin) return;
    const parsed = parseGameMessage(event.data);
    if (parsed.kind === "hello") {
      onHello(parsed.message);
    } else if (parsed.kind === "action") {
      onAction(parsed.message);
    } else if (parsed.kind === "revealed") {
      if (state === "ready") reveal.revealed(parsed.message.roundId);
    } else if (parsed.kind === "sound") {
      // A request only from a game whose accepted `hello` declared `sound`.
      if (state === "ready" && soundCapable) {
        try {
          options.onSoundRequest?.(parsed.message.on);
        } catch {
          // A shell callback that throws does not break the bridge.
        }
      }
    } else if (parsed.kind === "invalid-action") {
      reject(parsed.id, "invalid");
    }
  };

  const unsubscribe = options.listen(onMessage);

  const bridge: ControllerBridge = Object.freeze({
    sendSnapshot: (
      snapshot: ValidSnapshotV2,
      unlessRepeated?: boolean,
    ): void => {
      if (state === "closed" || state === "incompatible") return;
      if (!versions.admit(snapshot)) return;
      if (repeated(sent, snapshot, unlessRepeated === true, overlapping)) {
        return;
      }
      const copy = gameCopyOf(snapshot);
      onCopy?.(copy !== undefined);
      // A copy that failed closed is not forwarded: the game keeps the last
      // copy it was sent, and the pre-check the last Snapshot sent.
      if (copy === undefined) return;
      latest = { snapshot, copy };
      if (state === "ready") forward();
    },
    state: (): ControllerBridgeState => state,
    layout: layout.send,
    settings: settings.send,
    sound: sound.send,
    answerSound: sound.answer,
    presented: (): void => {
      if (state === "closed" || state === "incompatible") return;
      rounds.presented();
    },
    close: (): void => {
      if (state === "closed") return;
      state = "closed";
      reveal.end();
      unsubscribe();
    },
  });
  return Object.freeze({ ok: true, bridge });
};
