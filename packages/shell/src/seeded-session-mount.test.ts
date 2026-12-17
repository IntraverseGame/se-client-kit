// The game's mount through the open session (W-37): D comes from the redeem
// answer, with its `gamePath`; no game is mounted once the session ended, and D
// is checked against the allow-list, the Wrapper's own origin, and the
// configuration's environment that the session was opened with, never ones the
// UI gives.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { createFakeGame, mountOf } from "./fixtures/fake-game.ts";
import {
  controlsHello,
  createHudGame,
  messages,
  MONEY,
} from "./fixtures/fake-hud.ts";
import type { Responder } from "./fixtures/fake-play.ts";
import {
  GAME,
  NOW,
  open,
  redeemed,
  SE_ORIGIN,
  sessionOf,
} from "./fixtures/play-session.ts";
import { sessionConfig } from "./fixtures/session-config.ts";
import type { GameMount, GameMountOptions } from "./game-mount-types.ts";

/**
 * The fixture's redeem answer, granting the HUD (`controls`, ADR-023), from a
 * server `clockOffsetMs` ahead of the Wrapper's clock (W-6).
 */
const grantingAt =
  (clockOffsetMs: number): Responder =>
  async request => {
    const answer = await redeemed(() => NOW)(request);
    return {
      ...answer,
      body: { ...(answer.body as Record<string, unknown>), controls: {} },
      clockOffsetMs,
    };
  };
const granting = grantingAt(0);
const DAY_MS = 86_400_000;

/** A mount the session made, failing the test on a refusal. */
const mountedOf = (mount: GameMount): Extract<GameMount, { ok: true }> => {
  if (!mount.ok) throw new Error(mount.refusal);
  return mount;
};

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
      money: expect.any(Function),
      autoplayPolicy: expect.any(Function),
      status: expect.any(Function),
      withdrawGrant: expect.any(Function),
    });
  });

  it("holds the HUD grant only when the redeem answer has controls (W-104)", async () => {
    expect(sessionOf(await open({ redeem: granting })).controls).toBe(true);
    expect(sessionOf(await open()).controls).toBe(false);
  });

  it("drops the mount's hud without the session's grant (W-104)", async () => {
    const session = sessionOf(await open());
    const game = createHudGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(game));
    game.send(controlsHello());
    game.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
    game.send({ schema: CONTROLLER_SCHEMA, type: "cashout", id: "c-1" });
    expect(messages(game)).toEqual([
      {
        schema: CONTROLLER_SCHEMA,
        type: "controls",
        granted: false,
        sdk: { status: "ok" },
      },
      // Played as an ordinary game at once: no Snapshot yet, its inset and turbo.
      { schema: CONTROLLER_SCHEMA, type: "layout", insetBottom: 0 },
      { schema: CONTROLLER_SCHEMA, type: "settings", turbo: false },
      {
        schema: CONTROLLER_SCHEMA,
        type: "reject",
        id: "c-1",
        reason: "not_granted",
      },
    ]);
    expect(game.grants).toEqual([]);
  });

  it("gates the SDK on the server's date, never a clock the UI gives (W-110, W-6)", async () => {
    // The Wrapper's clock reads 2026-10-16; the server's, two days on.
    const session = sessionOf(await open({ redeem: grantingAt(2 * DAY_MS) }));
    const game = createHudGame({
      gameOrigin: GAME,
      gameOrigins: [GAME],
      gameSdk: {
        now: () => NOW,
        policy: {
          "@intraverse/se-client-game-sdk-ts": {
            deprecated: [
              { range: [{ below: "1.0.0" }], requiredFrom: "2026-10-17" },
            ],
          },
        },
      },
    });
    session.mountGame(mountOf(game));
    game.send(controlsHello());
    expect(messages(game)[0]).toMatchObject({
      type: "controls",
      granted: false,
      sdk: { status: "blocked" },
    });
  });

  it("takes hud from the mount and forwards the grant's messages (W-104, W-107)", async () => {
    const session = sessionOf(await open({ redeem: granting }));
    const game = createHudGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    const mounted = mountedOf(session.mountGame(mountOf(game)));
    mounted.money(MONEY);
    game.send(controlsHello());
    game.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
    expect(game.grants).toEqual(["effective"]);
    game.posted.length = 0;
    mounted.status("settling");
    mounted.autoplayPolicy({ counts: [10], requireLossLimit: false });
    mounted.withdrawGrant();
    // The frame reloads ungranted: the game is sent nothing more (D6).
    expect(messages(game)).toEqual([
      expect.objectContaining({ type: "status", status: "settling" }),
      expect.objectContaining({ type: "autoplayPolicy", counts: [10] }),
    ]);
    expect(game.grants).toEqual(["effective", "withdrawn"]);
  });

  it("grants no later mount of the session once a grant was withdrawn (D6)", async () => {
    const session = sessionOf(await open({ redeem: granting }));
    const first = createHudGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    mountedOf(session.mountGame(mountOf(first))).money(MONEY);
    first.send(controlsHello());
    first.send({ schema: CONTROLLER_SCHEMA, type: "controlsAck" });
    first.activation.consumes = false;
    first.send({
      schema: CONTROLLER_SCHEMA,
      type: "start",
      id: "s",
      amount: "100",
    });
    expect(first.withdrawals).toEqual(["self-check"]);
    const again = createHudGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    session.mountGame(mountOf(again));
    again.send(controlsHello());
    expect(messages(again)[0]).toMatchObject({
      type: "controls",
      granted: false,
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
