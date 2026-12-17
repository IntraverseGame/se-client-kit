// A game granted the HUD while the session's own run of autoplay goes (W-111):
// the session's run counts as a run for the game's commands, whatever the
// Wrapper's `HudState.autoplayRunning` says, so the game's start is `not_now`.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { POLICY } from "./fixtures/autoplay.ts";
import { mountOf } from "./fixtures/fake-game.ts";
import { controlsHello, createHudGame, messages } from "./fixtures/fake-hud.ts";
import { deferred, type Responder } from "./fixtures/fake-play.ts";
import { GAME, NOW, redeemed } from "./fixtures/play-session.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

/** The fixture's redeem answer, granting the HUD (`controls`, ADR-023). */
const granting: Responder = async request => {
  const answer = await redeemed(() => NOW)(request);
  return {
    ...answer,
    body: { ...(answer.body as Record<string, unknown>), controls: {} },
  };
};

describe("a granted game during the session's run (W-111)", () => {
  it("answers the game's start not_now while the Wrapper says no run goes", async () => {
    const { opened, session, engine } = await seededSession({
      kind: "book",
      engine: { autoplay: POLICY },
      session: { redeem: granting },
    });
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    const game = createHudGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send({ ...controlsHello(), presentations: ["steps", "playback"] });
    game.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
    expect(game.grants).toEqual(["effective"]);
    // The run's first start stays in flight.
    opened.play.answer("startRound", deferred().responder);
    expect(session.autoplay({ count: 2, bet: BET, minIntervalMs: 0 })).toEqual({
      ok: true,
    });
    expect(game.state.autoplayRunning).toBe(false);
    game.posted.length = 0;
    game.send({
      schema: CONTROLLER_SCHEMA,
      type: "start",
      id: "s",
      amount: "100",
    });
    expect(messages(game)).toEqual([
      { schema: CONTROLLER_SCHEMA, type: "reject", id: "s", reason: "not_now" },
    ]);
  });
});
