// ADR-018's `overlap` capability (RFC-011, W-38, W-100): the `hello` may declare
// `overlap` from the closed list, in any order; the bridge sends a game that
// declared it the `rounds` message once, right after the first `snapshot`
// message it is given after its `hello` (after the `layout` and `settings` due
// then; with no Snapshot at the `hello`, those go at once and `rounds` waits for
// the first), with exactly its three fields and the shell's depth; never to a
// game without it. Only the first valid `hello` counts: a later plain one keeps
// the per-round rule. For such a game the `version` rule holds within one
// round; for every other game it is W-29's, unchanged.

import { describe, expect, it } from "vitest";

import { ROUNDS_KEPT, roundsMessageOf } from "./bridge-rules.ts";
import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { createFakeGame, HELLO, mount } from "./fixtures/fake-game.ts";
import { OTHER_ROUND_ID, snapshot } from "./fixtures/vectors.ts";
import { parseGameMessage } from "./game-message.ts";

const types = (posted: readonly { readonly message: unknown }[]): unknown[] =>
  posted.map(({ message }) => (message as { readonly type: unknown }).type);

/** The versions of the `snapshot` copies the game was given. */
const versions = (posted: readonly { readonly message: unknown }[]): number[] =>
  posted.flatMap(({ message }) => {
    const { type, snapshot: copy } = message as {
      type: string;
      snapshot?: { version: number };
    };
    return type === "snapshot" && copy !== undefined ? [copy.version] : [];
  });

const versioned = (
  version: number,
  roundId?: string,
): ReturnType<typeof snapshot> => ({
  ...snapshot("resolving", roundId === undefined ? {} : { roundId }),
  version,
});

describe("the overlap capability in the hello (ADR-018)", () => {
  it("accepts `overlap` alone or with the others, and still refuses an unknown one", () => {
    for (const capabilities of [
      ["overlap"],
      ["inset", "turbo", "overlap"],
      ["overlap", "inset"],
    ]) {
      const hello = { ...HELLO, capabilities };
      expect(parseGameMessage(hello)).toEqual({
        kind: "hello",
        message: hello,
      });
    }
    for (const capabilities of [["Overlap"], ["overlap", "overlap"]]) {
      expect(parseGameMessage({ ...HELLO, capabilities }).kind).not.toBe(
        "hello",
      );
    }
  });
});

describe("the rounds message (ADR-018 decision 3)", () => {
  it("goes once, right after the snapshot due at the hello: snapshot, layout, settings, rounds", () => {
    const game = createFakeGame({
      insetBottom: () => 64,
      depth: () => 8,
    });
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("resolving"));
    game.send({ ...HELLO, capabilities: ["inset", "turbo", "overlap"] });
    expect(types(game.posted)).toEqual([
      "snapshot",
      "layout",
      "settings",
      "rounds",
    ]);
    expect(game.posted.at(-1)?.message).toEqual({
      schema: CONTROLLER_SCHEMA,
      type: "rounds",
      depth: 8,
    });
    // A second `hello` is ignored: the depth does not change on a page.
    game.send({ ...HELLO, capabilities: ["overlap"] });
    expect(types(game.posted)).toHaveLength(4);
  });

  it("with no Snapshot at the hello, layout and settings go at once and rounds follows the first snapshot", () => {
    const game = createFakeGame({ insetBottom: () => 64, depth: () => 8 });
    const bridge = mount(game);
    game.send({ ...HELLO, capabilities: ["overlap", "turbo", "inset"] });
    expect(types(game.posted)).toEqual(["layout", "settings"]);
    bridge.sendSnapshot(snapshot("resolving"));
    bridge.sendSnapshot(versioned(9));
    expect(types(game.posted)).toEqual([
      "layout",
      "settings",
      "snapshot",
      "rounds",
      "snapshot",
    ]);
  });

  it("goes once the session has its first validated Snapshot, with no `snapshot` message given (W-38 may withhold it)", () => {
    const game = createFakeGame({ depth: () => 8 });
    const bridge = mount(game);
    game.send({ ...HELLO, capabilities: ["overlap"] });
    expect(types(game.posted)).toEqual([]);
    bridge.presented();
    bridge.presented();
    expect(types(game.posted)).toEqual(["rounds"]);
  });

  it("goes at the hello, last, when the session already has a Snapshot the game was not given", () => {
    const game = createFakeGame({
      insetBottom: () => 64,
      depth: () => 8,
      presented: () => true,
    });
    mount(game);
    game.send({ ...HELLO, capabilities: ["inset", "turbo", "overlap"] });
    expect(types(game.posted)).toEqual(["layout", "settings", "rounds"]);
  });

  it("keeps the per-round rule after the game's fallback, a plain hello", () => {
    const game = createFakeGame({ depth: () => 8 });
    const bridge = mount(game);
    bridge.sendSnapshot(versioned(7, OTHER_ROUND_ID));
    game.send({ ...HELLO, capabilities: ["overlap"] });
    game.send(HELLO);
    bridge.sendSnapshot(versioned(3));
    expect(versions(game.posted)).toEqual([7, 3]);
  });

  it("carries 1 without a depth, and never goes to a game without `overlap`", () => {
    const plain = createFakeGame({ depth: () => 8 });
    mount(plain);
    plain.send({ ...HELLO, capabilities: ["turbo"] });
    expect(types(plain.posted)).not.toContain("rounds");
    const game = createFakeGame();
    mount(game).sendSnapshot(snapshot("resolving"));
    game.send({ ...HELLO, capabilities: ["overlap"] });
    expect(game.posted.at(-1)?.message).toEqual({
      schema: CONTROLLER_SCHEMA,
      type: "rounds",
      depth: 1,
    });
  });

  it("sends no depth the closed schema refuses", () => {
    expect(roundsMessageOf(0)).toBeUndefined();
    expect(roundsMessageOf(1.5)).toBeUndefined();
    expect(roundsMessageOf(Number.NaN)).toBeUndefined();
    const game = createFakeGame({ depth: () => 0 });
    mount(game).sendSnapshot(snapshot("resolving"));
    game.send({ ...HELLO, capabilities: ["overlap"] });
    expect(types(game.posted)).not.toContain("rounds");
  });
});

/** A round id numbered `n`. */
const idOf = (n: number): string =>
  `01927c5e-8b3a-7f21-9c4d-${String(n).padStart(12, "0")}`;

describe("the version rule per round (RFC-011 section G)", () => {
  it("for a game that declared `overlap`: a lower version of another round is given, of the same round ignored", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    game.send({ ...HELLO, capabilities: ["overlap"] });
    bridge.sendSnapshot(versioned(9));
    bridge.sendSnapshot(versioned(4, OTHER_ROUND_ID));
    bridge.sendSnapshot(versioned(8));
    expect(versions(game.posted)).toEqual([9, 4]);
  });

  it("remembers the latest `ROUNDS_KEPT` rounds only, so its memory is bounded", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    game.send({ ...HELLO, capabilities: ["overlap"] });
    for (let n = 0; n <= ROUNDS_KEPT; n += 1) {
      bridge.sendSnapshot(versioned(10, idOf(n)));
    }
    // The newest rounds are ruled as before: a lower copy is ignored.
    bridge.sendSnapshot(versioned(9, idOf(ROUNDS_KEPT)));
    bridge.sendSnapshot(versioned(9, idOf(1)));
    expect(versions(game.posted).slice(ROUNDS_KEPT + 1)).toEqual([]);
    // The oldest left: it is ruled afresh.
    bridge.sendSnapshot(versioned(9, idOf(0)));
    expect(versions(game.posted).slice(ROUNDS_KEPT + 1)).toEqual([9]);
  });

  it("for any other game: W-29's rule across rounds, unchanged", () => {
    const game = createFakeGame();
    const bridge = mount(game);
    game.send(HELLO);
    bridge.sendSnapshot(versioned(9));
    bridge.sendSnapshot(versioned(4, OTHER_ROUND_ID));
    expect(versions(game.posted)).toEqual([9]);
  });
});
