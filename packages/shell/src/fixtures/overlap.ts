// Test-only: a book session whose game declared `overlap` (RFC-011, ADR-018),
// a second scripted round, and what the overlap tests read of the game.

import {
  CONTROLLER_SCHEMA,
  type GameCapability,
} from "../controller-protocol.ts";
import type { RoundResult } from "../session-round.ts";
import { createFakeGame, type FakeGame, HELLO, mountOf } from "./fake-game.ts";
import type { Responder } from "./fake-play.ts";
import type { Engine } from "./seeded-engine-types.ts";
import { bookAnswerResult, createEngine } from "./seeded-engine.ts";
import {
  type SeededOptions,
  type SeededSession,
  seededSession,
} from "./seeded-session.ts";
import { OTHER_ROUND_ID } from "./vectors.ts";

export type Overlapping = SeededSession & {
  readonly game: FakeGame;
  /** The rounds told to the UI, in the order they were told. */
  readonly results: RoundResult[];
};

/**
 * A book session at `idle` with a game mounted that has not said its `hello`
 * yet; `hello` says it, declaring `capabilities`.
 */
export const beforeHello = async (
  capabilities: readonly GameCapability[] = ["overlap"],
  options: SeededOptions = {},
): Promise<Overlapping & { readonly hello: () => void }> => {
  const ctx = await seededSession({ kind: "book", ...options });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  const game = createFakeGame();
  session.mountGame(mountOf(game));
  const results: RoundResult[] = [];
  session.onRoundResult(result => {
    results.push(result);
  });
  const hello = (): void => {
    game.send({
      ...HELLO,
      presentations: [options.kind === "config" ? "steps" : "playback"],
      ...(capabilities.length === 0 ? {} : { capabilities }),
    });
  };
  return { ...ctx, game, results, hello };
};

/** A book session at `idle` with a game mounted that declared `capabilities`. */
export const overlapping = async (
  capabilities: readonly GameCapability[] = ["overlap"],
  options: SeededOptions = {},
): Promise<Overlapping> => {
  const ctx = await beforeHello(capabilities, options);
  ctx.hello();
  return ctx;
};

/** A second round of the same session. */
export const otherRound = (roundId: string = OTHER_ROUND_ID): Engine =>
  createEngine({ kind: "book", roundId });

/**
 * A start's answer for whichever of `engines` the request names: the receipt
 * accepting it, with the answer's result (W-86).
 */
export const receiveFor =
  (...engines: readonly Engine[]): Responder =>
  request => {
    const engine = engines.find(one => request.path.includes(one.roundId));
    if (engine === undefined) throw new Error("fixture: no such round");
    return engine.receive(1, { extra: bookAnswerResult() })(request);
  };

/** The round id and status of each `snapshot` copy the game was given. */
export const copies = (game: FakeGame): [string | undefined, string][] =>
  game.posted.flatMap(({ message }) => {
    const { type, snapshot } = message as {
      type: string;
      snapshot?: { roundId?: string; status: string };
    };
    return type === "snapshot" && snapshot !== undefined
      ? [[snapshot.roundId, snapshot.status] as [string | undefined, string]]
      : [];
  });

/** The `rounds` messages the game was given. */
export const roundsMessages = (game: FakeGame): unknown[] =>
  game.posted
    .map(({ message }) => message)
    .filter(
      message =>
        (message as { schema?: string; type?: string }).type === "rounds" &&
        (message as { schema?: string }).schema === CONTROLLER_SCHEMA,
    );

/** The `version` of each round's `won` copy the game was given, by round id. */
export const wonVersions = (game: FakeGame): Map<string, number> =>
  new Map(
    game.posted.flatMap(({ message }) => {
      const { snapshot } = message as {
        snapshot?: { roundId: string; version: number; status: string };
      };
      return snapshot?.status === "won"
        ? [[snapshot.roundId, snapshot.version] as const]
        : [];
    }),
  );
