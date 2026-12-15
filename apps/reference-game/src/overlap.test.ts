// The game's side of overlapping book rounds (RFC-011, ADR-018 decision 2):
// from the `hello` that declared `overlap`, for the life of the page, the game
// compares `version` only within one round, so a later round's copy shows at a
// lower version too; within one round a lower version is still ignored; and it
// keys its playback by `roundId`, so a round played to its end is never played
// again, a late copy of it ignored. Whether or not a `rounds` came.

import type { GamePlaybackSnapshot } from "@intraverse/se-client-shell/controller";
import { describe, expect, it } from "vitest";

import { BOOK } from "./fixtures/book-playback.ts";
import { fakeParent, PARENT_ORIGIN } from "./fixtures/parent.ts";
import { snapshotMessage } from "./fixtures/snapshots.ts";
import { createGame } from "./game.ts";
import { SCHEMA } from "./protocol.ts";
import { createVersions, ROUNDS_KEPT } from "./round-versions.ts";

const OTHER_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d";

/** The game, framed, after the Wrapper's `rounds` of `depth` if given. */
const started = (depth?: number) => {
  const parent = fakeParent();
  const game = createGame({
    parent: parent.window,
    parentOrigin: PARENT_ORIGIN,
    listen: parent.listen,
    onView: () => {},
  });
  if (depth !== undefined)
    parent.send({ schema: SCHEMA, type: "rounds", depth });
  return { parent, game };
};

/** The round id of the `n`th round. */
const roundIdAt = (n: number): string =>
  `01927c61-${n.toString(16).padStart(4, "0")}-7f6a-9b7c-8d9e0f1a2b3c`;

/** `snapshot` as round `roundId`'s at `version`. */
const copyOf = (
  snapshot: GamePlaybackSnapshot,
  roundId: string,
  version: number,
): GamePlaybackSnapshot => ({ ...snapshot, roundId, version });

/** The status of the book round the game shows. */
const shownStatus = (game: ReturnType<typeof createGame>): string => {
  const view = game.view();
  return view.kind === "book" ? view.round.status : view.kind;
};

describe("overlapping book rounds in the game (RFC-011, ADR-018)", () => {
  it("shows a later round's copy at a lower version", () => {
    const { parent, game } = started(8);
    parent.send(snapshotMessage(copyOf(BOOK.won, "round-a", 9)));
    expect(shownStatus(game)).toBe("won");
    parent.send(snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
    expect(shownStatus(game)).toBe("lost");
  });

  it("still ignores a lower version within one round", () => {
    const { parent, game } = started(8);
    parent.send(snapshotMessage(copyOf(BOOK.won, "round-a", 9)));
    parent.send(snapshotMessage(copyOf(BOOK.starting, "round-a", 4)));
    expect(shownStatus(game)).toBe("won");
  });

  it("rules each round by its own last version: A, then B, then a lower A is ignored", () => {
    const { parent, game } = started(8);
    parent.send(snapshotMessage(copyOf(BOOK.starting, "round-a", 9)));
    parent.send(snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
    expect(shownStatus(game)).toBe("lost");
    parent.send(snapshotMessage(copyOf(BOOK.starting, "round-a", 7)));
    expect(shownStatus(game)).toBe("lost");
    parent.send(snapshotMessage(copyOf(BOOK.won, "round-a", 10)));
    expect(shownStatus(game)).toBe("won");
  });

  it("never plays a round again: a late read that shows a played round over is ignored", () => {
    const { parent, game } = started(8);
    parent.send(snapshotMessage(copyOf(BOOK.won, "round-a", 10)));
    parent.send(snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
    parent.send(snapshotMessage(copyOf(BOOK.won, "round-a", 12)));
    expect(shownStatus(game)).toBe("lost");
  });

  it("keeps the promises from its hello, with no rounds message or a depth of 1", () => {
    for (const depth of [undefined, 1]) {
      const { parent, game } = started(depth);
      parent.send(snapshotMessage(copyOf(BOOK.won, "round-a", 9)));
      parent.send(snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
      expect(shownStatus(game)).toBe("lost");
    }
  });
});

describe("the version rule (round-versions.ts)", () => {
  it("says whether a copy advanced past the last of its round", () => {
    const versions = createVersions();
    expect(versions.admit("round-a", 3, "starting")).toEqual({
      take: true,
      advanced: true,
    });
    expect(versions.admit("round-a", 3, "starting")).toEqual({
      take: true,
      advanced: false,
    });
    expect(versions.admit("round-b", 1, "starting")).toEqual({
      take: true,
      advanced: true,
    });
    expect(versions.admit("round-b", 0, "starting")).toEqual({
      take: false,
      advanced: false,
    });
    expect(versions.admit("round-b", 2, "won").take).toBe(true);
    expect(versions.admit("round-b", 3, "won").take).toBe(false);
    expect(versions.admit(undefined, 4, "idle").take).toBe(true);
    expect(versions.admit(undefined, 2, "idle").take).toBe(false);
  });

  it("remembers the latest ROUNDS_KEPT rounds only, and takes a forgotten one as new", () => {
    const versions = createVersions();
    for (let n = 0; n <= ROUNDS_KEPT; n += 1) {
      versions.admit(roundIdAt(n), 5, "won");
    }
    // The newest rounds are still played: none plays again.
    expect(versions.admit(roundIdAt(ROUNDS_KEPT), 6, "won").take).toBe(false);
    expect(versions.admit(roundIdAt(1), 6, "won").take).toBe(false);
    // The oldest left the memory: a copy of it is taken as a new round's
    // (decided 2026-12-14; the Wrapper's per-round order rule guards it).
    expect(versions.admit(roundIdAt(0), 6, "won")).toEqual({
      take: true,
      advanced: true,
    });
  });
});
