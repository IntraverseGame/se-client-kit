// Test-only: the Snapshots the game was sent.

import type { FakeGame } from "./fake-game.ts";

export type Copy = { readonly status: unknown; readonly version: unknown };

/** The status and version of every Snapshot the game was sent, in order. */
export const copies = (game: FakeGame): Copy[] =>
  game.posted
    .map(entry => entry.message as Record<string, unknown>)
    .filter(message => message["type"] === "snapshot")
    .map(message => {
      const copy = message["snapshot"] as Record<string, unknown>;
      return { status: copy["status"], version: copy["version"] };
    });

/** The `active` copies the game was sent. */
export const activeCopies = (game: FakeGame): Copy[] =>
  copies(game).filter(copy => copy.status === "active");
