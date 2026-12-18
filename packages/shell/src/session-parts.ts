// What the session's use cases are built from (session-play.ts): the parts
// fixed at open, and what the session hands back to its opener.

import type { Clock, RandomUuid } from "@intraverse/se-client-play-client";

import type { DelegationInputs } from "./delegation-request.ts";
import type { RoundWire } from "./round-types.ts";
import type { GameMountingHost } from "./session-mount.ts";
import type { SessionReads } from "./session-reads.ts";
import type { SeededInputs } from "./session-seeded.ts";
import type { PlaySession } from "./session-types.ts";

export type PlaySessionParts = {
  /** What the rounds are played over: the signing session, transport, token. */
  readonly flow: RoundWire;
  readonly randomUuid: RandomUuid;
  /** D, the redeem answer's `gameOrigin`, fixed at open (W-37). */
  readonly gameOrigin: string;
  /**
   * The path of the game's page on D, the redeem answer's `gamePath` (`/` when
   * it has none), fixed at open (W-37). Not a trust boundary: messages are
   * matched by D only.
   */
  readonly gamePath: string;
  /** The game-owned HUD grant of the redeem answer (W-104, ADR-023). */
  readonly controls: boolean;
  /** The configuration's `stepsAutoplay`: config rounds may autoplay. */
  readonly stepsAutoplay: boolean;
  /**
   * The session's clock corrected by the redeem answer's server offset (W-6):
   * the SDK version gate's `now` (W-110, RFC-013 decision 112).
   */
  readonly serverNow: () => number;
  /**
   * The player's latest earlier round as the redeem answer named it (W-40a,
   * #247), fixed at open; none when it named none or a dropped member.
   */
  readonly previousRound?: ReturnType<PlaySession["previousRound"]>;
  /** The configuration's allow-list of game origins, fixed at open (W-37). */
  readonly gameOrigins: readonly string[];
  /** The Wrapper's own origin, the SE origin, fixed at open. */
  readonly ownOrigin: string;
  /** The configuration's `environment`, for W-37's loopback exemption. */
  readonly environment: GameMountingHost["environment"];
  readonly ended: () => boolean;
  readonly end: () => void;
  readonly close: PlaySession["close"];
  /** The session's clock: autoplay's interval, the game bridge's bounds. */
  readonly clock: Clock;
  /** The wallet delegation's inputs, fixed at open (W-62 to W-67). */
  readonly delegation: DelegationInputs;
  /** The player-seed rule set's parts (W-82 to W-85). */
  readonly seeded: SeededInputs;
};

export type PlaySessionHandle = {
  readonly session: PlaySession;
  /** Tells the session's listeners it ended, and closes the game's bridge. */
  readonly notifyEnd: () => void;
  /**
   * What a changed session kept (W-53, W-27): the first and the differing
   * values of the four fields, and nothing else. Internal: the shell's own
   * evidence, never handed to the UI.
   */
  readonly change: SessionReads["change"];
};
