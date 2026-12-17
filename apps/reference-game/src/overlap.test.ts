// The game's side of overlapping book rounds (RFC-011, ADR-018 decision 2):
// from the `hello` that declared `overlap`, for the life of the page, the game
// compares `version` only within one round, so a later round's copy shows at a
// lower version too; within one round a lower version is still ignored; and it
// keys its playback by `roundId`, so a round played to its end is never played
// again, a late copy of it ignored. Whether or not a `rounds` came.

import type { GamePlaybackSnapshot } from "@intraverse/se-client-game-sdk-ts";
import { describe, expect, it } from "vitest";

import { BOOK } from "./fixtures/book-playback.ts";
import { snapshotMessage } from "./fixtures/snapshots.ts";
import { fakeWrapper, PARENT_ORIGIN, send } from "./fixtures/wrapper.ts";
import { createGame, type Game } from "./game.ts";
import { createVersions, ROUNDS_KEPT } from "./round-versions.ts";

const OTHER_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d";

/** The game, framed, after the Wrapper's `rounds` of `depth` if given. */
const started = async (depth?: number) => {
  const wrapper = fakeWrapper();
  const game = await createGame({
    connect: wrapper.connect,
    parentOrigin: PARENT_ORIGIN,
    onView: () => {},
  });
  if (depth !== undefined) wrapper.send({ type: "rounds", depth });
  return { wrapper, game };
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
const shownStatus = (game: Game): string => {
  const view = game.view();
  return view.kind === "book" ? view.round.status : view.kind;
};

describe("overlapping book rounds in the game (RFC-011, ADR-018)", () => {
  it("shows a later round's copy at a lower version", async () => {
    const { wrapper, game } = await started(8);
    send(wrapper, snapshotMessage(copyOf(BOOK.won, "round-a", 9)));
    expect(shownStatus(game)).toBe("won");
    send(wrapper, snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
    expect(shownStatus(game)).toBe("lost");
  });

  it("still ignores a lower version within one round", async () => {
    const { wrapper, game } = await started(8);
    send(wrapper, snapshotMessage(copyOf(BOOK.won, "round-a", 9)));
    send(wrapper, snapshotMessage(copyOf(BOOK.starting, "round-a", 4)));
    expect(shownStatus(game)).toBe("won");
  });

  it("rules each round by its own last version: A, then B, then a lower A is ignored", async () => {
    const { wrapper, game } = await started(8);
    send(wrapper, snapshotMessage(copyOf(BOOK.starting, "round-a", 9)));
    send(wrapper, snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
    expect(shownStatus(game)).toBe("lost");
    send(wrapper, snapshotMessage(copyOf(BOOK.starting, "round-a", 7)));
    expect(shownStatus(game)).toBe("lost");
    send(wrapper, snapshotMessage(copyOf(BOOK.won, "round-a", 10)));
    expect(shownStatus(game)).toBe("won");
  });

  it("never plays a round again: a late read that shows a played round over is ignored", async () => {
    const { wrapper, game } = await started(8);
    send(wrapper, snapshotMessage(copyOf(BOOK.won, "round-a", 10)));
    send(wrapper, snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
    send(wrapper, snapshotMessage(copyOf(BOOK.won, "round-a", 12)));
    expect(shownStatus(game)).toBe("lost");
  });

  it.each([undefined, 1])(
    "keeps the promises from its hello, with no rounds message or a depth of 1 (%s)",
    async depth => {
      const { wrapper, game } = await started(depth);
      send(wrapper, snapshotMessage(copyOf(BOOK.won, "round-a", 9)));
      send(wrapper, snapshotMessage(copyOf(BOOK.lost, OTHER_ROUND, 5)));
      expect(shownStatus(game)).toBe("lost");
    },
  );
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
