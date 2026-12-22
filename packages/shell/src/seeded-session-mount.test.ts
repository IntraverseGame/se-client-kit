// The game's mount through the open session (W-37): D comes from the redeem
// answer, with its `gamePath`; no game is mounted once the session ended, and D
// is checked against the allow-list, the Wrapper's own origin, and the
// configuration's environment that the session was opened with, never ones the
// UI gives.

import { describe, expect, it } from "vitest";

import { createFakeGame, mountOf } from "./fixtures/fake-game.ts";
import {
  GAME,
  NOW,
  open,
  redeemed,
  SE_ORIGIN,
  sessionOf,
} from "./fixtures/play-session.ts";
import { sessionConfig } from "./fixtures/session-config.ts";
import type { GameMountOptions } from "./game-mount-types.ts";

describe("the game's mount", () => {
  it("mounts the game at the redeem answer's gamePath on D, still checked by D alone (W-37)", async () => {
    const session = sessionOf(
      await open({ redeem: redeemed(() => NOW, GAME, "/coin-flip/") }),
    );
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game))).toEqual({
      ok: true,
      gameOrigin: GAME,
      gamePath: "/coin-flip/",
      layout: expect.any(Function),
      settings: expect.any(Function),
      sound: expect.any(Function),
      answerSound: expect.any(Function),
    });
  });

  it("mounts no game once the session ended (W-37)", async () => {
    const session = sessionOf(await open());
    session.end();
    expect(session.mountGame(mountOf(createFakeGame()))).toEqual({
      ok: false,
      refusal: "session-ended",
    });
  });

  it("checks D against the allow-list it was opened with, never one the UI gives (W-37)", async () => {
    const session = sessionOf(
      await open({ gameOrigins: ["https://other.example.net"] }),
    );
    const game = createFakeGame();
    // A caller that slips in its own list and origin past the type.
    const widened = {
      ...mountOf(game),
      gameOrigins: [GAME],
      ownOrigin: "https://elsewhere.example",
    } as GameMountOptions;
    expect(session.mountGame(widened)).toEqual({
      ok: false,
      refusal: "origin-not-allowed",
    });
  });

  it("checks D against its own origin, fixed at open (W-37)", async () => {
    const session = sessionOf(
      await open({ gameOrigin: SE_ORIGIN, gameOrigins: [SE_ORIGIN] }),
    );
    expect(session.mountGame(mountOf(createFakeGame()))).toEqual({
      ok: false,
      refusal: "same-origin",
    });
  });

  it("applies W-37's registrable-domain rule with the configuration's environment (ADR-007)", async () => {
    const loopback = {
      gameOrigin: "http://localhost:5174",
      gameOrigins: ["http://localhost:5174"],
      ownOrigin: "http://localhost:5173",
    };
    const local = sessionOf(
      await open({
        ...loopback,
        config: sessionConfig({ environment: "local" }),
      }),
    );
    expect(local.mountGame(mountOf(createFakeGame())).ok).toBe(true);
    const elsewhere = await Promise.all(
      (["preview", "production"] as const).map(async environment =>
        sessionOf(
          await open({
            ...loopback,
            config: sessionConfig({ environment }),
          }),
        ),
      ),
    );
    // A caller that slips in another environment past the type.
    const widened = {
      ...mountOf(createFakeGame()),
      environment: "local",
    } as GameMountOptions;
    for (const session of elsewhere) {
      expect(session.mountGame(widened)).toEqual({
        ok: false,
        refusal: "same-site",
      });
    }
  });
});
