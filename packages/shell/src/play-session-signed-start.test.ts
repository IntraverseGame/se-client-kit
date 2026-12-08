// W-75 to W-81 through the open session: a book start whose answer carries
// `start` is signed and submitted, and the round's state shows the seed, the
// slot, the startHash, and the verified receipt. A reloaded page (a new
// session, which holds no record of the round) signs nothing for it. No key or
// token reaches the round's state, an answer, or a request body, and nothing
// touches web storage or cookies (memory only, RFC-008 question 2).

import { inspect } from "node:util";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bookSnapshot } from "./fixtures/book.ts";
import { ok } from "./fixtures/fake-play.ts";
import { createFakeSolanaRpc } from "./fixtures/fake-solana-rpc.ts";
import { open, sessionOf, TOKEN } from "./fixtures/play-session.ts";
import { printedForms, recordingRandom } from "./fixtures/seeded.ts";
import { receipted, SECOND_SEED } from "./fixtures/signed-start-answers.ts";
import {
  BET,
  signedStartConfig,
  slotsAt,
  startingSnapshot,
} from "./fixtures/signed-start.ts";

const WATCHED = ["localStorage", "sessionStorage", "indexedDB", "document"];
let touched: string[] = [];
let saved: [string, PropertyDescriptor | undefined][] = [];

/** Replaces a global with one that records every read and write. */
const watch = (name: string): void => {
  const record = (): void => {
    touched.push(name);
  };
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get: record,
    set: record,
  });
};

beforeEach(() => {
  touched = [];
  saved = WATCHED.map(name => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ]);
  for (const name of WATCHED) watch(name);
});

afterEach(() => {
  for (const [name, descriptor] of saved) {
    if (descriptor === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, descriptor);
  }
});

/** A session at a book `idle` whose start answers a round awaiting its start. */
const startSigned = async () => {
  const rpc = createFakeSolanaRpc(slotsAt(1_000n));
  const opened = await open({
    config: signedStartConfig(),
    rpc: rpc.transport,
    seedRandom: recordingRandom(9),
  });
  const session = sessionOf(opened);
  opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
  await session.read();
  opened.play.answer("startRound", ok(startingSnapshot()));
  opened.play.answer("submitStart", receipted());
  const answer = await session.start(BET);
  return { opened, session, answer, rpc };
};

describe("a signed-start book round through the session (W-75 to W-81)", () => {
  it("signs and submits the start, and shows its details", async () => {
    const { opened, session, answer } = await startSigned();
    expect(opened.play.sent("submitStart")).toHaveLength(1);
    expect(answer).toMatchObject({
      kind: "snapshot",
      snapshot: { version: 3 },
    });
    const state = session.round();
    expect(state?.verdict).toBe("ready");
    expect(state?.signedStart).toMatchObject({
      clientSeed: { seed: SECOND_SEED, source: "generated" },
      slot: { slot: "1000", slotSource: 1, degraded: false },
    });
    expect(state?.signedStart?.receipt?.startHash).toBe(
      state?.signedStart?.startHash,
    );
  });

  it("signs nothing after a reload for the round the earlier page held", async () => {
    await startSigned();
    const rpc = createFakeSolanaRpc(slotsAt(1_000n));
    const reloaded = await open({
      config: signedStartConfig(),
      rpc: rpc.transport,
    });
    reloaded.play.answer("getSnapshot", ok(startingSnapshot()));
    await sessionOf(reloaded).read();
    expect(reloaded.play.sent("submitStart")).toEqual([]);
    expect(rpc.calls()).toEqual([]);
  });

  it("takes a player's seed through the session for the next start", async () => {
    const rpc = createFakeSolanaRpc(slotsAt(1_000n));
    const opened = await open({
      config: signedStartConfig(),
      rpc: rpc.transport,
    });
    const session = sessionOf(opened);
    const seed = `0x${"22".repeat(32)}`;
    expect(session.setClientSeed(seed)).toBe(true);
    opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
    await session.read();
    opened.play.answer("startRound", ok(startingSnapshot()));
    opened.play.answer("submitStart", receipted());
    await session.start(BET);
    expect(session.round()?.signedStart?.clientSeed).toEqual({
      seed,
      source: "player",
    });
  });

  it("puts no key or token in the round's state, an answer, or a body, and touches no storage", async () => {
    const { opened, session, answer } = await startSigned();
    // The session's key: the first draw of its `recordingRandom(1)`.
    const key = recordingRandom(1)(32);
    const bodies = opened.play.all().map(request => request.body);
    const all = [session.round(), answer, bodies, session]
      .map(value =>
        [
          String(JSON.stringify(value)),
          inspect(value, { depth: Infinity }),
        ].join("\n"),
      )
      .join("\n");
    for (const form of printedForms(key)) expect(all).not.toContain(form);
    expect(all).not.toContain(TOKEN);
    expect(touched).toEqual([]);
  });
});
