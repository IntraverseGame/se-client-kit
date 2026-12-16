// The `reveal` capability (W-38, ADR-019): the `hello` may declare `reveal`
// from the closed list, and a game that declared it may say `revealed`, with a
// round id or with none. The bridge says a reveal begins when it sends such a
// game a result (`won`, `lost`, `canceled`) of a round it did not answer the
// `hello` with, once per round, and that it ends on the game's `revealed` for
// that round, on a `revealed` naming no round (every reveal ends), when the
// bridge closes or finds the game not compatible, and, for a game that did not
// declare `overlap`, on a Snapshot of another round. A game that declared
// `overlap` has several rounds revealed at once. A game without the capability
// begins no reveal, and its `revealed` is ignored.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import { OTHER_ROUND_ID, ROUND_ID, snapshot } from "./fixtures/vectors.ts";
import { parseGameMessage } from "./game-message.ts";

const REVEAL_HELLO = Object.freeze({ ...HELLO, capabilities: ["reveal"] });
const OVERLAP_REVEAL_HELLO = Object.freeze({
  ...HELLO,
  capabilities: ["overlap", "reveal"],
});

const revealedAll = (): Record<string, unknown> => ({
  schema: CONTROLLER_SCHEMA,
  type: "revealed",
});

const revealed = (roundId: unknown): Record<string, unknown> => ({
  schema: CONTROLLER_SCHEMA,
  type: "revealed",
  roundId,
});

/** A bridge over a fake game, recording each begin and end of a reveal. */
const revealing = (hello: unknown = REVEAL_HELLO) => {
  const events: string[] = [];
  const game = createFakeGame({
    onRevealing: roundId => events.push(`begin ${roundId}`),
    onRevealed: roundId => events.push(`end ${roundId}`),
  });
  const bridge = mount(game);
  return { game, bridge, events, hello: () => game.send(hello) };
};

describe("the reveal capability in the hello (W-38)", () => {
  it("accepts reveal alone or beside inset, turbo, and overlap", () => {
    for (const capabilities of [
      ["reveal"],
      ["inset", "turbo", "reveal"],
      ["inset", "turbo", "overlap", "reveal"],
      ["reveal", "inset"],
    ]) {
      const hello = { ...HELLO, capabilities };
      expect(parseGameMessage(hello)).toEqual({
        kind: "hello",
        message: hello,
      });
    }
  });

  it("ignores a repeated or miscased reveal", () => {
    for (const capabilities of [
      ["reveal", "reveal"],
      ["Reveal"],
      ["revealed"],
    ]) {
      expect(parseGameMessage({ ...HELLO, capabilities }).kind).toBe("ignored");
    }
  });
});

describe("the revealed message (W-38)", () => {
  it("parses a revealed with exactly its fields and a round id", () => {
    expect(parseGameMessage(revealed(ROUND_ID))).toEqual({
      kind: "revealed",
      message: revealed(ROUND_ID),
    });
  });

  it("parses a revealed with no round id: every held result", () => {
    expect(parseGameMessage(revealedAll())).toEqual({
      kind: "revealed",
      message: revealedAll(),
    });
  });

  it("ignores a revealed with a bad round id or an extra field", () => {
    for (const data of [
      revealed(""),
      revealed(ROUND_ID.toUpperCase()),
      revealed("not-a-round"),
      revealed(7),
      revealed(null),
      { ...revealed(ROUND_ID), at: 1 },
      { ...revealedAll(), at: 1 },
    ]) {
      expect(parseGameMessage(data).kind).toBe("ignored");
    }
  });
});

describe("a reveal over the bridge (W-38)", () => {
  it("begins when a result of a round the game saw play is sent, and ends on its revealed", () => {
    const { game, bridge, events, hello } = revealing();
    hello();
    bridge.sendSnapshot(snapshot("active", { roundId: ROUND_ID }));
    expect(events).toEqual([]);
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    expect(events).toEqual([`begin ${ROUND_ID}`]);
    // Another round's revealed is not this one's.
    game.send(revealed(OTHER_ROUND_ID));
    expect(events).toEqual([`begin ${ROUND_ID}`]);
    game.send(revealed(ROUND_ID));
    expect(events).toEqual([`begin ${ROUND_ID}`, `end ${ROUND_ID}`]);
    // Said twice, it ends nothing more.
    game.send(revealed(ROUND_ID));
    expect(events).toHaveLength(2);
  });

  it("begins one reveal per round, for lost and canceled too", () => {
    for (const status of ["lost", "canceled"] as const) {
      const { bridge, events, hello } = revealing();
      hello();
      bridge.sendSnapshot(snapshot(status, { roundId: ROUND_ID }));
      expect(events).toEqual([`begin ${ROUND_ID}`]);
    }
  });

  it("begins no reveal for the result that answers the hello, nor later for that round", () => {
    const { bridge, events, hello } = revealing();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    hello();
    expect(events).toEqual([]);
  });

  it("ends the reveal on a Snapshot of another round", () => {
    const { bridge, events, hello } = revealing();
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    bridge.sendSnapshot(snapshot("starting", { roundId: OTHER_ROUND_ID }));
    expect(events).toEqual([`begin ${ROUND_ID}`, `end ${ROUND_ID}`]);
  });

  it("ends the reveal when the bridge closes", () => {
    const { bridge, events, hello } = revealing();
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    bridge.close();
    expect(events).toEqual([`begin ${ROUND_ID}`, `end ${ROUND_ID}`]);
  });

  it("begins no reveal for a game without the capability, and ignores its revealed", () => {
    const { game, bridge, events, hello } = revealing(HELLO);
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    game.send(revealed(ROUND_ID));
    expect(events).toEqual([]);
  });

  it("ignores a revealed from another source or origin", () => {
    const { game, bridge, events, hello } = revealing();
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    game.send(revealed(ROUND_ID), { origin: "https://evil.example" });
    game.send(revealed(ROUND_ID), { source: {} });
    expect(events).toEqual([`begin ${ROUND_ID}`]);
  });

  it("ends every reveal on a revealed that names no round", () => {
    const { game, bridge, events, hello } = revealing();
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    game.send(revealedAll());
    expect(events).toEqual([`begin ${ROUND_ID}`, `end ${ROUND_ID}`]);
    // With nothing being revealed, it ends nothing.
    game.send(revealedAll());
    expect(events).toHaveLength(2);
  });
});

describe("reveals of rounds in flight together (W-38, ADR-019)", () => {
  it("keeps an earlier round's reveal when a later round's result is sent", () => {
    const { game, bridge, events, hello } = revealing(OVERLAP_REVEAL_HELLO);
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    bridge.sendSnapshot(snapshot("lost", { roundId: OTHER_ROUND_ID }));
    expect(events).toEqual([`begin ${ROUND_ID}`, `begin ${OTHER_ROUND_ID}`]);
    // Each round's revealed ends that round's reveal only.
    game.send(revealed(OTHER_ROUND_ID));
    expect(events.at(-1)).toBe(`end ${OTHER_ROUND_ID}`);
    game.send(revealed(ROUND_ID));
    expect(events.at(-1)).toBe(`end ${ROUND_ID}`);
    expect(events).toHaveLength(4);
  });

  it("ends every reveal on a revealed with no round, in the order they began", () => {
    const { game, bridge, events, hello } = revealing(OVERLAP_REVEAL_HELLO);
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    bridge.sendSnapshot(snapshot("won", { roundId: OTHER_ROUND_ID }));
    game.send(revealedAll());
    expect(events).toEqual([
      `begin ${ROUND_ID}`,
      `begin ${OTHER_ROUND_ID}`,
      `end ${ROUND_ID}`,
      `end ${OTHER_ROUND_ID}`,
    ]);
  });

  it("begins no second reveal for a later copy of a round it began", () => {
    const { bridge, events, hello } = revealing(OVERLAP_REVEAL_HELLO);
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    bridge.sendSnapshot(snapshot("won", { roundId: OTHER_ROUND_ID }));
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    expect(events).toEqual([`begin ${ROUND_ID}`, `begin ${OTHER_ROUND_ID}`]);
  });

  it("ends every reveal when the bridge closes", () => {
    const { bridge, events, hello } = revealing(OVERLAP_REVEAL_HELLO);
    hello();
    bridge.sendSnapshot(snapshot("won", { roundId: ROUND_ID }));
    bridge.sendSnapshot(snapshot("won", { roundId: OTHER_ROUND_ID }));
    bridge.close();
    expect(events.slice(2)).toEqual([
      `end ${ROUND_ID}`,
      `end ${OTHER_ROUND_ID}`,
    ]);
  });
});
