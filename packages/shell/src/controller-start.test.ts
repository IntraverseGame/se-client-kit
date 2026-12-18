// A granted game's `start` past its checks (W-105, W-106): the confirm of a
// raised stake before `insufficient`, a Cancel holding every raised stake
// `cancelled` with no dialog for 30 s or until a start at or below the
// baseline goes ahead (arming one is not enough), the "Keep playing"
// check after 25 starts since the player's last Wrapper press (one dialog per
// start: a raise confirm due stands for it), one start in
// flight even for an `overlap` game, and each refusal's reason told to the
// Wrapper. Every timer runs on the manual clock.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import {
  CANCEL_HOLD_MS,
  KEEP_PLAYING_STARTS,
  START_GAP_FLOOR_MS,
} from "./controller-start.ts";
import { mount } from "./fixtures/fake-game.ts";
import {
  amount,
  controlsHello,
  createHudGame,
  flush,
  granted,
  type HudGame,
  messages,
  MONEY,
} from "./fixtures/fake-hud.ts";

const S = CONTROLLER_SCHEMA;
const start = (id: string, value = "100"): unknown => ({
  schema: S,
  type: "start",
  id,
  amount: value,
});
const stake = (id: string, value: string): unknown => ({
  schema: S,
  type: "stake",
  id,
  amount: value,
});
const reject = (id: string, reason: string): unknown => ({
  schema: S,
  type: "reject",
  id,
  reason,
});

/** A press in the game, the gap passed, then a start the shell accepts. */
const play = async (
  game: HudGame,
  id: string,
  value = "100",
): Promise<void> => {
  game.clock.advance(START_GAP_FLOOR_MS);
  game.activation.active = true;
  game.send(start(id, value));
  game.starts.at(-1)?.resolve(true);
  await flush();
};

/** `count` accepted starts, one after another. */
const playMany = (game: HudGame, count: number): Promise<void> =>
  Array.from({ length: count }, (_, n) => n).reduce<Promise<void>>(
    (previous, n) => previous.then(() => play(game, `s${n}`)),
    Promise.resolve(),
  );

/** Arms 200, above the baseline of 100. */
const raised = (): ReturnType<typeof granted> => {
  const game = granted();
  game.bridge.money({ ...MONEY, armed: amount("200") });
  game.posted.length = 0;
  return game;
};

describe("the confirm and the Cancel's hold (W-106)", () => {
  it("asks the confirm before the balance check", async () => {
    const game = raised();
    game.state.balance = "150";
    game.send(start("a", "200"));
    expect(game.confirms).toHaveLength(1);
    game.confirms[0]?.resolve(true);
    await flush();
    expect(messages(game)).toEqual([reject("a", "insufficient")]);
  });

  it("answers a cancelled stake cancelled with no dialog, for 30 s", async () => {
    const game = raised();
    game.send(start("a", "200"));
    game.confirms[0]?.resolve(false);
    await flush();
    game.clock.advance(CANCEL_HOLD_MS - 1);
    game.activation.active = true;
    game.send(start("b", "200"));
    expect(game.confirms).toHaveLength(1);
    expect(game.activation.consumed).toBe(1);
    game.clock.advance(1);
    game.send(start("c", "200"));
    expect(game.confirms).toHaveLength(2);
    expect(messages(game)).toEqual([
      reject("a", "cancelled"),
      reject("b", "cancelled"),
    ]);
  });

  it("starts nothing when the grant ended while the confirm was open", async () => {
    const game = raised();
    game.send(start("a", "200"));
    game.bridge.withdrawGrant();
    game.confirms[0]?.resolve(true);
    await flush();
    expect(game.starts).toHaveLength(0);
  });

  it("holds every raised stake, the baseline armed in between included", async () => {
    const game = raised();
    game.send(start("a", "200"));
    game.confirms[0]?.resolve(false);
    await flush();
    game.send(stake("k", "500"));
    game.activation.active = true;
    game.send(start("b", "500"));
    game.send(stake("l", "100"));
    game.send(stake("m", "200"));
    game.send(start("c", "200"));
    expect(game.confirms).toHaveLength(1);
    expect(messages(game)).toContainEqual(reject("b", "cancelled"));
    expect(messages(game)).toContainEqual(reject("c", "cancelled"));
  });

  it("ends the hold at a start at or below the baseline", async () => {
    const game = raised();
    game.send(start("a", "200"));
    game.confirms[0]?.resolve(false);
    await flush();
    game.send(stake("k", "100"));
    await play(game, "b");
    game.send(stake("l", "200"));
    await play(game, "c", "200");
    expect(game.starts).toHaveLength(1);
    expect(game.confirms).toHaveLength(2);
  });
});

describe("the Keep playing check (S3)", () => {
  it("asks after 25 starts since the last Wrapper press; No is cancelled", async () => {
    const game = granted();
    await playMany(game, KEEP_PLAYING_STARTS);
    expect(game.keepPlays).toHaveLength(0);
    await play(game, "no");
    expect(game.keepPlays).toHaveLength(1);
    game.keepPlays[0]?.resolve(false);
    await flush();
    expect(messages(game).at(-1)).toEqual(reject("no", "cancelled"));
    expect(game.starts).toHaveLength(KEEP_PLAYING_STARTS);
    await play(game, "yes");
    game.keepPlays[1]?.resolve(true);
    await flush();
    expect(game.starts).toHaveLength(KEEP_PLAYING_STARTS + 1);
  });

  it("asks only the raise confirm when both are due, its Confirm counting again", async () => {
    const game = granted();
    await playMany(game, KEEP_PLAYING_STARTS);
    game.bridge.money({ ...MONEY, armed: amount("200") });
    await play(game, "raised", "200");
    expect(game.confirms).toHaveLength(1);
    expect(game.keepPlays).toHaveLength(0);
    game.confirms[0]?.resolve(true);
    await flush();
    game.starts.at(-1)?.resolve(true);
    await flush();
    game.state.baseline = "200";
    await play(game, "next", "200");
    expect(game.keepPlays).toHaveLength(0);
    expect(game.starts).toHaveLength(KEEP_PLAYING_STARTS + 2);
  });

  it("keeps the count past the check's own Stop press: the next start asks again", async () => {
    const game = granted();
    await playMany(game, KEEP_PLAYING_STARTS);
    await play(game, "stop");
    game.activation.pressed += 1;
    game.keepPlays[0]?.resolve(false);
    await flush();
    await play(game, "again");
    expect(game.keepPlays).toHaveLength(2);
    expect(game.starts).toHaveLength(KEEP_PLAYING_STARTS);
  });

  it("counts again from a press in the Wrapper", async () => {
    const game = granted();
    await playMany(game, KEEP_PLAYING_STARTS);
    game.activation.pressed += 1;
    await play(game, "after");
    expect(game.keepPlays).toHaveLength(0);
    expect(game.starts).toHaveLength(KEEP_PLAYING_STARTS + 1);
  });
});

describe("one start in flight, and the refusals told (D14)", () => {
  it("answers too_soon to a second start of an overlap game", () => {
    const game = createHudGame({ depth: () => 3 });
    const bridge = mount(game);
    bridge.money(MONEY);
    game.send(controlsHello(undefined, ["overlap", "reveal", "controls"]));
    game.send({ schema: S, type: "controlsAck" });
    game.posted.length = 0;
    game.send(start("a"));
    game.activation.active = true;
    game.send(start("b"));
    game.send(start("c", "200"));
    expect(messages(game)).toEqual([
      reject("b", "too_soon"),
      reject("c", "stale"),
    ]);
    expect(game.refused).toEqual(["too_soon", "stale"]);
  });
});
