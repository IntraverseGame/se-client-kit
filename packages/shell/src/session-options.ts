// What the Wrapper's composition root gives the session (play-session.ts):
// platform pieces and validated configuration only. None of it is a secret
// the UI can read: the launch code is sealed, and the key is drawn inside the
// shell, at the open (W-9). No option carries a typedData encoder: the round
// flows' test hooks are reachable only through internal constructors
// (typed-data.ts).

import type {
  Clock,
  FetchLike,
  RandomUuid,
  RefreshConfig,
  Transport,
} from "@intraverse/se-client-play-client";
import type { RandomSource } from "@intraverse/se-client-signing";

import type { ChainConfig } from "./chain-config.ts";
import type { BindMode } from "./chain-decision.ts";
import type { EvidenceStore } from "./evidence-store.ts";
import type { LaunchCode } from "./redaction.ts";
import type { RpcTransport } from "./rpc-transport.ts";
import type { ExpectedGame } from "./seeded-checks.ts";
import type { ModeCost } from "./start-inputs.ts";

/** What the session needs besides its Play API transport. */
export type SessionParts = {
  /**
   * The launch code `takeLaunchCode` took out of the URL, sealed, or
   * `undefined` when the fragment held none (W-1a). The session disposes it
   * after the one redeem.
   */
  readonly launchCode: LaunchCode | undefined;
  /** A wall clock (milliseconds since the epoch) and its timers. */
  readonly clock: Clock;
  /** The validated chain configuration: W-26's only trust anchor. */
  readonly config: ChainConfig;
  /** The platform `navigator.locks` (W-14); anything else signs nothing. */
  readonly locks: unknown;
  /** `crypto.randomUUID`: one idempotency key per intent (W-36). */
  readonly randomUuid: RandomUuid;
  /**
   * The seed's random source: the `block` rule set's client seed (W-77) and the
   * player-seed rule set's `fresh` (W-83), 32 bytes each;
   * `crypto.getRandomValues` by default.
   */
  readonly seedRandom?: RandomSource;
  /**
   * A book mode's cost in base bets, by the round's `config.packageHash` and
   * `config.model` (W-79). By default 1, the base mode's: the first version
   * plays only the game's one mode (W-50). A lookup that answers `undefined`
   * signs no start.
   */
  readonly modeCost?: ModeCost;
  /**
   * The evidence store of the player-seed rule set (W-85): the Wrapper makes it
   * over the tab's `sessionStorage` (`createEvidenceStore`) and keeps the same
   * one for the verify links, the session-ended page, and a new launch (W-89,
   * W-90). By default a store in memory.
   */
  readonly evidence?: EvidenceStore;
  /**
   * W-97 (the environment configuration's `refuseOldRuleStarts`, `false` when
   * absent): a bet the engine answers under `block` is refused (`refused`,
   * `old-rule-refused`) and nothing is signed for the round.
   */
  readonly refuseOldRuleStarts?: boolean;
  /**
   * The game and version this session plays, from the launch's own
   * configuration (never from a Snapshot). The commitment's game and version
   * are checked against it (W-84). With none, the session's first commitment
   * that passes every other check pins its game and version, and every later
   * one must match.
   */
  readonly expectedGame?: ExpectedGame;
  /** The key's random source (W-9); the platform's by default. */
  readonly random?: RandomSource;
  /** The JSON-RPC transport of the tip check (W-26b), owned by the Wrapper. */
  readonly rpc: RpcTransport;
  /**
   * PROVISIONAL: how the round's block was bound (W-26b's bind rule). No
   * contract the kit has vendored carries it yet.
   */
  readonly bindMode: BindMode;
  /** The refresh fraction and margin (W-6); play-client's defaults otherwise. */
  readonly refresh?: RefreshConfig;
  /**
   * The configuration's allow-list of game origins (`gameOrigins`), copied at
   * open: `mountGame` checks D, the `sessions:redeem` answer's `gameOrigin`,
   * against it, and the UI can give it neither another D nor another list
   * (W-37).
   */
  readonly gameOrigins: readonly string[];
  /** The Wrapper's own origin, the SE origin, fixed at open (W-37). */
  readonly ownOrigin: string;
  /**
   * The configuration's `signingPageOrigin` (W-62), copied at open: the signing
   * window's origin, which every `se.delegation/1` message is checked against.
   * Without it no delegation is offered (fail closed).
   */
  readonly signingPageOrigin?: string;
  /**
   * The configuration's `acceptPendingNotices` (W-63), copied at open: whether
   * a `pending` notice may be offered when none is `approved`. `false` when
   * absent. The shell relies on the configuration's validator, which refuses
   * `true` in production, and does not check it again.
   */
  readonly acceptPendingNotices?: boolean;
};

export type PlaySessionOptions = SessionParts & {
  /**
   * The Play API base, the configuration's `playApiBaseUrl` (`https:`, or
   * `http:` on a loopback host only, W-3).
   */
  readonly playApiBaseUrl: string;
  /** The platform `fetch`; every request follows W-3's rules (play-client). */
  readonly fetch: FetchLike;
  /** Each request's timeout (W-43); play-client's 15 s by default. */
  readonly requestTimeoutMs?: number;
};

/** The session over a given Play API transport (the tests' scripted one). */
export type SessionOverOptions = SessionParts & {
  readonly transport: Transport;
};
