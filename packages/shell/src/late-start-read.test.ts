// RFC-011 decision 21 (decided 2026-12-14), W-86: after a start deadline with
// no receipt, the newest round, and the one round of a page without overlap,
// is read before anything shows. A read that shows it over settles it; a read
// that fails, or shows it not over with no receipt, proves nothing, so the
// round ends for the page with no result (`endedAtReceipt`) and no refund is
// claimed. Book and config rounds alike; with overlap and without.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { lost, type Responder } from "./fixtures/fake-play.ts";
import { overlapping } from "./fixtures/overlap.ts";
import type { Engine } from "./fixtures/seeded-engine-types.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

type Kind = "book" | "config";

/** An open session, with overlap or without, of `kind`. */
const sessionOf = (overlap: boolean, kind: Kind) =>
  overlap ? overlapping(["overlap"], { kind }) : seededSession({ kind });

/** Plays one round whose start never gets a receipt, reads answered by `read`. */
const pastDeadline = async (
  overlap: boolean,
  kind: Kind,
  read: (engine: Engine) => Responder,
) => {
  const ctx = await sessionOf(overlap, kind);
  const { opened, session, engine } = ctx;
  opened.play.answer("startRound", engine.start);
  for (let send = 0; send < 400; send += 1) {
    opened.play.answer("submitPlayerStart", lost);
  }
  for (let one = 0; one < 5; one += 1) {
    opened.play.answer("getSnapshot", read(engine));
  }
  await runClock(opened.clock, session.start(BET), 1_000);
  expect(opened.clock.now()).toBeGreaterThanOrEqual(engine.deadline() * 1000);
  return session.round();
};

const SESSIONS = [
  ["with overlap", true],
  ["without overlap", false],
] as const;

describe.each(SESSIONS)(
  "a start deadline with no receipt, %s (RFC-011 decision 21, W-86)",
  (_, overlap) => {
    it.each(["book", "config"] as const)(
      "%s: a read that fails ends the round with no result, no refund claimed",
      async kind => {
        const round = await pastDeadline(overlap, kind, () => lost);
        expect(round?.seeded).toMatchObject({
          stage: "refused",
          refusal: "late",
        });
        expect(round?.seeded?.receipt).toBeUndefined();
        expect(round?.endedAtReceipt).toBe(true);
      },
    );

    it.each(["book", "config"] as const)(
      "%s: a read that shows the round not over, with no receipt, ends it with no result",
      async kind => {
        const round = await pastDeadline(overlap, kind, engine =>
          engine.read("waiting"),
        );
        expect(round?.over).toBe(false);
        expect(round?.endedAtReceipt).toBe(true);
      },
    );

    it("config: a read that shows the round cancelled settles it: W-86's refused state", async () => {
      const round = await pastDeadline(overlap, "config", engine =>
        engine.read("canceled", { closeReason: "expired" }),
      );
      expect(round?.over).toBe(true);
      expect(round?.seeded).toMatchObject({
        stage: "refused",
        refusal: "late",
      });
      expect(round?.endedAtReceipt).toBeUndefined();
    });

    it("book: a read that shows the session idle proves nothing: the round ends with no result, as for a failed read", async () => {
      const round = await pastDeadline(overlap, "book", engine => engine.idle);
      expect(round?.seeded).toMatchObject({
        stage: "refused",
        refusal: "late",
      });
      expect(round?.seeded?.receipt).toBeUndefined();
      expect(round?.endedAtReceipt).toBe(true);
    });

    it("book: a read that shows the round over settles it, with no refund claimed by the shell", async () => {
      const round = await pastDeadline(overlap, "book", engine =>
        engine.read("won"),
      );
      expect(round?.over).toBe(true);
      expect(round?.endedAtReceipt).toBeUndefined();
    });
  },
);
