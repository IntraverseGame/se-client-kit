// Test-only: a session with its game mounted and its start's answer scripted,
// the shell's read after it held until the test releases it (W-86).

import type { HelloMessage, WrapperMessage } from "../controller-protocol.ts";
import { createFakeGame, type FakeGame, HELLO, mountOf } from "./fake-game.ts";
import { deferred, type Responder } from "./fake-play.ts";
import { GAME } from "./play-session.ts";
import type { Engine } from "./seeded-engine-types.ts";
import { bookAnswerResult } from "./seeded-engine.ts";
import { THREE_STEPS } from "./seeded-play.ts";
import { type SeededSession, seededSession } from "./seeded-session.ts";

export const BOOK_HELLO: HelloMessage = {
  ...HELLO,
  presentations: ["playback"],
};

/** The Snapshot copies the game was sent, in order. */
export const sentCopies = (
  game: FakeGame,
): Extract<WrapperMessage, { type: "snapshot" }>["snapshot"][] =>
  game.posted
    .map(({ message }) => message as WrapperMessage)
    .filter(message => message.type === "snapshot")
    .map(message => message.snapshot);

type Answers = (engine: Engine) => readonly Responder[];

const accepted: Answers = engine => [engine.receive()];
const drawn: Answers = engine => [
  engine.receive(1, { extra: bookAnswerResult() }),
];

type Mounted = SeededSession & {
  readonly game: FakeGame;
  /** The shell's first read after the start, not answered yet. */
  readonly read: ReturnType<typeof deferred>;
};

const mounted = async (
  kind: "book" | "config",
  receive: Answers,
): Promise<Mounted> => {
  const ctx = await seededSession({ kind, engine: { steps: THREE_STEPS } });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
  if (!session.mountGame(mountOf(game)).ok) throw new Error("fixture: mount");
  game.send(kind === "book" ? BOOK_HELLO : HELLO);
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", ...receive(engine));
  const read = deferred();
  opened.play.answer("getSnapshot", read.responder);
  return { ...ctx, game, read };
};

export const mountedConfig = (receive: Answers = accepted): Promise<Mounted> =>
  mounted("config", receive);

export const mountedBook = (receive: Answers = drawn): Promise<Mounted> =>
  mounted("book", receive);
