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
// (RFC-011), always with `targetOrigin = D`, and hands an accepted pick to the
// use case. It touches no global: the window and the listener are injected.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import {
  createRoundsSender,
  createVersionRule,
  gameCopyOf,
  type HeldCopy,
  preCheck,
} from "./bridge-rules.ts";
import type {
  GameFrame,
  GameMessageEvent,
  ListenForMessages,
} from "./controller-frame.ts";
import { createLayoutSender } from "./controller-layout.ts";
import { checkMount, type ControllerMountRefusal } from "./controller-mount.ts";
import {
  type ActionMessage,
  CONTROLLER_SCHEMA,
  type GameCapability,
  type HelloMessage,
  type Pick,
  type RejectReason,
  type WrapperMessage,
} from "./controller-protocol.ts";
import { createSettingsSender } from "./controller-settings.ts";
import { isCompatible, parseGameMessage } from "./game-message.ts";
import type { PlaySettings } from "./play-settings.ts";
import type { Environment } from "./session-config.ts";

/** What the pick use case answers: accepted, or a closed reject reason. */
export type PickOutcome =
  | { readonly accepted: true }
  | { readonly accepted: false; readonly reason: RejectReason };

/**
 * The pick use case: the security gate of a pick. The bridge's pre-check is an
 * early filter only: it reads the latest Snapshot sent to the game, and its
 * in-flight slot is freed when the use case settles, so a second pick for the
 * same step can pass it before the Snapshot that answers the first arrives. The
 * use case MUST therefore re-check W-23's legality against the shell's own
 * latest validated Snapshot, MUST refuse a step it has already signed (W-15),
 * checks what the bridge cannot (W-84 passed), and builds, signs, and sends the
 * move (W-23). It settles once the pick's outcome is known; until then the
 * bridge answers every other pick `busy`.
 */
export type PickUseCase = (pick: Pick) => Promise<PickOutcome>;

export type ControllerBridgeOptions = {
  /** The game origin D, the `sessions:redeem` answer's `gameOrigin` (W-37). */
  readonly gameOrigin: string;
  /** The configuration's allow-list of game origins (`gameOrigins`). */
  readonly gameOrigins: readonly string[];
  /** The Wrapper's own origin, the SE origin. */
  readonly ownOrigin: string;
  /** `environment`: only `local` exempts two loopback hosts (W-37, ADR-007). */
  readonly environment: Environment;
  readonly frame: GameFrame;
  readonly listen: ListenForMessages;
  readonly pick: PickUseCase;
  /**
   * Once, when the first valid `hello` lacks one of the seven statuses, or a
   * Snapshot to send is in a presentation the game did not declare: the generic
   * "game not compatible" error; nothing more is sent or accepted.
   */
  readonly onIncompatible: () => void;
  /** Each Snapshot given (not stale): whether its copy was built (W-38, W-55). */
  readonly onCopy?: (copied: boolean) => void;
  /** Once, after a compatible `hello`, with its capabilities (RFC-005). */
  readonly onCapabilities?: (capabilities: readonly GameCapability[]) => void;
  /** The bar's band over the frame, for the first `layout` (0 without it). */
  readonly insetBottom?: () => number;
  /** The play settings, for the first `settings` (defaults without it). */
  readonly playSettings?: () => PlaySettings;
  /** The depth the `rounds` message carries (1 without it); the shell's. */
  readonly depth?: () => number;
};

/**
 * Where the bridge is: no valid `hello` yet (nothing is sent), `ready` (the
 * game declared all seven statuses), `incompatible` (it did not, or a Snapshot
 * came in a presentation it did not declare: nothing is sent or accepted), or
 * `closed`.
 */
export type ControllerBridgeState =
  | "awaiting-hello"
  | "ready"
  | "incompatible"
  | "closed";

export type ControllerBridge = {
  /**
   * Gives the bridge a Snapshot that passed W-28. A lower `version` than the
   * latest given is ignored (W-29; of its round, for a game that declared
   * `overlap`, RFC-011). Its allow-listed copy is built at once and kept as the
   * latest, and sent once the game is ready; before the `hello`, only the
   * latest is kept and it is sent when the `hello` arrives. A `playback` copy
   * that fails closed is neither kept nor sent (`onCopy`).
   */
  readonly sendSnapshot: (snapshot: ValidSnapshotV2) => void;
  readonly state: () => ControllerBridgeState;
  /**
   * A new band: `layout` to a game that declared `inset`
   * (controller-layout.ts).
   */
  readonly layout: (insetBottom: number) => void;
  /** New play settings: `settings` to a `turbo` game (RFC-010). */
  readonly settings: (settings: PlaySettings) => void;
  /** Stops listening; nothing more is sent or accepted. */
  readonly close: () => void;
};

export type { ControllerMountRefusal };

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
    onCapabilities,
    insetBottom,
    playSettings,
  } = options;
  let state: ControllerBridgeState = "awaiting-hello";
  // The `version` given, whether or not its copy could be built.
  const versions = createVersionRule();
  // The latest Snapshot whose copy was built, with that copy.
  let latest: HeldCopy | undefined;
  let sent: ValidSnapshotV2 | undefined;
  let declared: readonly HelloMessage["presentations"][number][] = [];
  let inFlight = false;

  const post = (message: WrapperMessage): void => {
    try {
      frame.postMessage(message, gameOrigin);
    } catch {
      // A frame that navigated away or throws: the message is dropped.
    }
  };

  const incompatible = (): void => {
    state = "incompatible";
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
    rounds.snapshotSent();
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
  const rounds = createRoundsSender(options.depth, post);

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
    // `rounds` of a game that declared `overlap` (ADR-018), which waits for
    // the first `snapshot` when none was due.
    forward();
    if (state !== "ready") return;
    const capabilities = hello.capabilities ?? [];
    if (capabilities.includes("overlap")) versions.perRound();
    onCapabilities?.(capabilities);
    layout.acknowledge(capabilities, insetBottom);
    settings.acknowledge(capabilities, playSettings);
    rounds.declare(capabilities);
    if (sent !== undefined) rounds.snapshotSent();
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
    } else if (parsed.kind === "invalid-action") {
      reject(parsed.id, "invalid");
    }
  };

  const unsubscribe = options.listen(onMessage);

  const bridge: ControllerBridge = Object.freeze({
    sendSnapshot: (snapshot: ValidSnapshotV2): void => {
      if (state === "closed" || state === "incompatible") return;
      if (!versions.admit(snapshot)) return;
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
    close: (): void => {
      if (state === "closed") return;
      state = "closed";
      unsubscribe();
    },
  });
  return Object.freeze({ ok: true, bridge });
};
