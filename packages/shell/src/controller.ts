// The type-only entry of the controller protocol `se.controller/1`
// (`@intraverse/se-client-shell/controller`), for a game: the message types and
// the game's copy of a Snapshot, and nothing else. It holds no runtime code, so
// importing it (with `import type`) adds nothing to a game's bundle, and none of
// these types reaches a key, a token, a signature, or a shell internal.

export type {
  ActionMessage,
  GameBookDraw,
  GameCapability,
  GameBookEvent,
  GameEventData,
  GameJsonValue,
  GameMessage,
  GamePlaybackSnapshot,
  GameSnapshot,
  GameStep,
  HelloMessage,
  LayoutMessage,
  Pick,
  Presentation,
  RejectMessage,
  RejectReason,
  RevealedMessage,
  RoundsMessage,
  RoundStatus,
  SettingsMessage,
  SnapshotMessage,
  SoundMessage,
  WrapperMessage,
} from "./controller-protocol.ts";
export type { PlaySettings } from "./play-settings.ts";
