// Test-only: a book round whose start's answer carries its result (W-86,
// W-87), on the scripted engine (seeded-engine.ts), and what the tests of the
// early unlock read of it.

import type { StartResult } from "@intraverse/se-client-signing";

import type { ChangeSource, SessionRead } from "../session-types.ts";
import { deferred, type Responder } from "./fake-play.ts";
import { settleMany } from "./play-session.ts";
import type { Engine } from "./seeded-engine-types.ts";
import { bookAnswerResult } from "./seeded-engine.ts";
import { type SeededSession, seededSession } from "./seeded-session.ts";

export type Json = Record<string, unknown>;

/** The answer's result with an edit of its `draw` or `payout`. */
export const resultWith = (edit: (result: Json) => void): Json => {
  const result = structuredClone(bookAnswerResult()) as Json;
  edit(result);
  return result;
};

/** The reads handed to the UI outside a call, with their source. */
export const changes = (
  ctx: SeededSession,
): { read: SessionRead; source: ChangeSource }[] => {
  const seen: { read: SessionRead; source: ChangeSource }[] = [];
  ctx.session.onChange((read, source) => {
    seen.push({ read, source });
  });
  return seen;
};

/** A book session at `idle`, its start answered with `extra` beside the receipt. */
export const answered = async (
  extra: Json = bookAnswerResult(),
  result: StartResult = 1,
): Promise<SeededSession> => {
  const ctx = await seededSession({ kind: "book" });
  const { opened, session, engine } = ctx;
  opened.play.answer("getSnapshot", engine.idle);
  await session.read();
  opened.play.answer("startRound", engine.start);
  opened.play.answer("submitPlayerStart", engine.receive(result, { extra }));
  return ctx;
};

export const statusOf = (read: SessionRead): string | undefined =>
  read.kind === "snapshot" ? read.snapshot.status : undefined;

/** A read whose body is edited before the session validates it. */
export const edited =
  (responder: Responder, edit: (body: Json) => void): Responder =>
  async request => {
    const response = await responder(request);
    const body = structuredClone(response.body) as Json;
    edit(body);
    return { ...response, body };
  };

/** Lets the fixture clock run `ms`, settling between its turns. */
export const pass = async (ctx: SeededSession, ms: number): Promise<void> => {
  for (let left = ms; left > 0; left -= 250) {
    // oxlint-disable-next-line no-await-in-loop -- one turn at a time
    await settleMany();
    ctx.opened.clock.advance(Math.min(250, left));
  }
  await settleMany();
};

/**
 * A round whose commitment shows late (W-84): every read is `starting` with no
 * commitment until `show`, then one with the commitment, then the result.
 */
export const lateCommitment = (
  engine: Engine,
): {
  readonly responder: Responder;
  readonly show: () => void;
  /** The reads answered after `show`. */
  readonly shown: () => number;
} => {
  const state = { late: false, shown: 0 };
  return {
    responder: request => {
      if (!state.late) return engine.read("bare")(request);
      state.shown += 1;
      return engine.read(state.shown === 1 ? "waiting" : "won")(request);
    },
    show: () => {
      state.late = true;
    },
    shown: () => state.shown,
  };
};

/**
 * The reads of a round whose commitment shows late (`lateCommitment`), the
 * first one after the read that showed the commitment held for good: the
 * shell's own read after the result (W-86) gets no answer.
 */
export const heldAfterCommitment = (
  late: ReturnType<typeof lateCommitment>,
): {
  readonly responder: Responder;
  /** Whether the held read was made. */
  readonly held: () => boolean;
} => {
  const gate = deferred();
  const state = { held: false };
  return {
    responder: request => {
      if (late.shown() === 0 || state.held) return late.responder(request);
      state.held = true;
      return gate.responder(request);
    },
    held: () => state.held,
  };
};
