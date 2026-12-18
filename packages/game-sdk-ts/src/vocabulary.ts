// The vocabulary of the controller protocol `se.controller/1` (W-38): its
// name, the presentations, the round statuses, the closed list of capabilities
// a game may declare, the reject reasons, and the status codes. The messages
// that use it are in `game-messages.ts` and `wrapper-messages.ts`.

/**
 * `T`, or `never` when `List` misses one of `T`'s members: a list typed with it
 * fails the typecheck once the union grows past it.
 */
export type Every<T, List extends readonly T[]> = [
  Exclude<T, List[number]>,
] extends [never]
  ? T
  : never;

/** The protocol's name and version, carried by every message. */
export const CONTROLLER_SCHEMA = "se.controller/1";

/** The type of {@link CONTROLLER_SCHEMA}: the `schema` field of every message. */
export type ControllerSchema = typeof CONTROLLER_SCHEMA;

/**
 * A presentation a game can declare in its `hello`: `steps` (a round the player
 * plays step by step) or `playback` (a book round the game plays back).
 */
export type Presentation = "steps" | "playback";

/** A round status, as the Snapshot carries it. A game declares all seven. */
export type RoundStatus =
  | "idle"
  | "starting"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

/** Every round status, in the Snapshot schema's order. */
const ROUND_STATUS_LIST = [
  "idle",
  "starting",
  "active",
  "resolving",
  "won",
  "lost",
  "canceled",
] as const satisfies readonly RoundStatus[];

export const ROUND_STATUSES: readonly RoundStatus[] =
  Object.freeze<readonly Every<RoundStatus, typeof ROUND_STATUS_LIST>[]>(
    ROUND_STATUS_LIST,
  );

/**
 * A capability a game may declare in its `hello`: a closed list that grows only
 * with the protocol's spec, so an unknown one makes the Wrapper ignore the
 * `hello`.
 *
 * - `inset`: the game draws its scene under the Wrapper's bar and keeps its own
 *   interface above the band the `layout` message names.
 * - `turbo`: the game honours the player's turbo switch (`settings`).
 * - `overlap`: the game can be given book rounds back to back; `rounds`
 *   acknowledges it.
 * - `reveal`: the game plays each result's reveal and says when it is done
 *   (`revealed`); the Wrapper holds that result in its bar until then, or for
 *   at most 10 s.
 * - `sound`: the game honours the player's Sound switch (`sound`), and may ask to
 *   set it from its own sound button.
 * - `controls`: the game asks for the HUD grant (it must declare `reveal` too);
 *   the Wrapper answers with `controls`.
 *
 * A game writes them in this order.
 */
export type GameCapability =
  | "inset"
  | "turbo"
  | "overlap"
  | "reveal"
  | "sound"
  | "controls";

/**
 * Why the Wrapper refused a command: a closed list, never a server message.
 *
 * - `not_legal`, `not_active`, `busy`, `invalid`: a pick's answers (W-23).
 * - `stale`: the `start`'s amount is not the armed stake.
 * - `no_activation`: no fresh press of the player in the game's frame.
 * - `too_soon`: a start in flight, or the minimum gap since the last start; an
 *   autoplay request within 10 s of the last one.
 * - `not_on_ladder`: the amount is not one of the stakes last sent.
 * - `insufficient`: the stake is above the player's balance.
 * - `not_granted`: the game's HUD grant is not in effect.
 * - `not_now`: the Wrapper does not take the command in its current state.
 * - `cancelled`: the player closed the Wrapper's dialog.
 * - `failed`: the Wrapper's own call failed; it shows the status itself.
 */
export type RejectReason =
  | "not_legal"
  | "not_active"
  | "busy"
  | "invalid"
  | "stale"
  | "no_activation"
  | "too_soon"
  | "not_on_ladder"
  | "insufficient"
  | "not_granted"
  | "not_now"
  | "cancelled"
  | "failed";

/** Every reject reason, in the order of {@link RejectReason}. */
const REJECT_REASON_LIST = [
  "not_legal",
  "not_active",
  "busy",
  "invalid",
  "stale",
  "no_activation",
  "too_soon",
  "not_on_ladder",
  "insufficient",
  "not_granted",
  "not_now",
  "cancelled",
  "failed",
] as const satisfies readonly RejectReason[];

export const REJECT_REASONS: readonly RejectReason[] =
  Object.freeze<readonly Every<RejectReason, typeof REJECT_REASON_LIST>[]>(
    REJECT_REASON_LIST,
  );

/**
 * A non-blocking status the Wrapper sends a granted game that draws its own
 * toasts (`toasts: "game"`): `none`, `preparing` (a start being prepared),
 * `settling` (a round being settled), `autoplay` (a Wrapper autoplay run in
 * progress), or `confirming` (the Wrapper's raise confirm or its "Keep playing"
 * check is open). Never text, and never a blocking state: the Wrapper shows
 * those, and the `unconfirmed` and `offline` toasts, itself.
 */
export type Status =
  | "none"
  | "preparing"
  | "settling"
  | "autoplay"
  | "confirming";

/** Every status code of the first release. */
const STATUS_CODE_LIST = [
  "none",
  "preparing",
  "settling",
  "autoplay",
  "confirming",
] as const satisfies readonly Status[];

export const STATUS_CODES: readonly Status[] =
  Object.freeze<readonly Every<Status, typeof STATUS_CODE_LIST>[]>(
    STATUS_CODE_LIST,
  );

/**
 * Who draws the Wrapper's non-blocking statuses for a granted game: the game,
 * from `status` messages (`"game"`), or the Wrapper over the frame
 * (`"wrapper"`).
 */
export type Toasts = "game" | "wrapper";
