// W-103: the keeper's close. It sends the one close of the session with the
// latest token, ends the session as W-7 does (signing stops, the token is
// forgotten, nothing else is sent with it), reads the answer as ended,
// unconfirmed, or failed, resends once on an unconfirmed answer unless the page
// is being left, and answers a second call with the first one's answer.

import {
  type PlayResponse,
  parseDeadline,
} from "@intraverse/se-client-play-client";
import { beforeEach, describe, expect, it } from "vitest";

import { ShellError } from "./errors.ts";
import {
  createFakePlay,
  deferred,
  type FakePlay,
  lost,
  ok,
  problem,
  type Responder,
} from "./fixtures/fake-play.ts";
import { createWallClock, type WallClock } from "./fixtures/wall-clock.ts";
import { sealSecret } from "./redaction.ts";
import { createTokenKeeper, type TokenKeeper } from "./token-keeper.ts";

const ISSUED_AT = "2026-10-16T12:00:00.000Z";
const FIRST_EXPIRES = "2026-10-16T12:15:00.000Z";
const SECOND_EXPIRES = "2026-10-16T12:30:00.000Z";

const ms = (text: string): number => parseDeadline(text) ?? Number.NaN;

type Kept = {
  readonly keeper: TokenKeeper;
  readonly play: FakePlay;
  readonly clock: WallClock;
  readonly ends: () => number;
};

const keep = (): Kept => {
  const clock = createWallClock(ms(ISSUED_AT));
  const play = createFakePlay();
  let ends = 0;
  const keeper = createTokenKeeper(
    {
      transport: play.transport,
      clock,
      onEnd: () => {
        ends += 1;
      },
    },
    {
      playToken: sealSecret("play-token", "pt_first"),
      tokenExpiresAt: FIRST_EXPIRES,
      receivedAtMs: clock.now(),
      clockOffsetMs: 0,
    },
  );
  return { keeper, play, clock, ends: () => ends };
};

/** The tokens each close was sent with: read while it is sent, not later. */
const sentWith: string[] = [];
const capture =
  (answer: Responder): Responder =>
  request => {
    sentWith.push(request.authorization?.() ?? "none");
    return answer(request);
  };
const queue = (play: FakePlay, ...answers: Responder[]): void => {
  play.answer("closeSession", ...answers.map(answer => capture(answer)));
};
const closed = ok({ status: "closed" });

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 10; turn += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each turn is one more microtask
    await Promise.resolve();
  }
};

beforeEach(() => {
  sentWith.length = 0;
});

const refreshed =
  (clock: WallClock): Responder =>
  (): PlayResponse => ({
    status: 200,
    body: { playToken: "pt_second", tokenExpiresAt: SECOND_EXPIRES },
    receivedAtMs: clock.now(),
    clockOffsetMs: undefined,
  });
/** A keeper whose refresh has been sent and is not answered yet. */
const refreshing = () => {
  const kept = keep();
  const gate = deferred();
  kept.play.answer("refreshPlayToken", gate.responder);
  kept.clock.advance(ms(FIRST_EXPIRES) - kept.clock.now() - 1);
  return { ...kept, gate };
};

describe("the close", () => {
  it("is sent with the token, and the session is over as in W-7", async () => {
    const { keeper, play, ends } = keep();
    queue(play, closed);
    const answer = keeper.close(false);
    // Sent at once, and the session ended with it.
    expect(sentWith).toEqual(["Bearer pt_first"]);
    expect(play.sent("closeSession")[0]?.keepalive).toBe(true);
    expect(keeper.ended()).toBe(true);
    expect(ends()).toBe(1);
    expect(() => keeper.authorization()).toThrow(ShellError);
    expect(await answer).toBe("ended");
  });

  it("sends no refresh afterwards, and no other call can use the token", async () => {
    const { keeper, play, clock } = keep();
    queue(play, closed);
    await keeper.close(false);
    clock.advance(ms(FIRST_EXPIRES) - clock.now() + 1);
    await settle();
    expect(play.all()).toHaveLength(1);
  });

  it("is sent with no resend when the page is left", async () => {
    const { keeper, play } = keep();
    queue(play, problem(401, "UNAUTHENTICATED"));
    expect(await keeper.close(true)).toBe("unconfirmed");
    expect(play.sent("closeSession")).toHaveLength(1);
    expect(play.sent("closeSession")[0]?.keepalive).toBe(true);
  });

  it("is sent once more after an unconfirmed answer, with the same token", async () => {
    const { keeper, play } = keep();
    queue(
      play,
      problem(401, "UNAUTHENTICATED"),
      problem(401, "UNAUTHENTICATED"),
    );
    expect(await keeper.close(false)).toBe("unconfirmed");
    expect(sentWith).toEqual(["Bearer pt_first", "Bearer pt_first"]);
  });

  it("is ended by the answer to the resend", async () => {
    const { keeper, play } = keep();
    queue(play, problem(401, "UNAUTHENTICATED"), closed);
    expect(await keeper.close(false)).toBe("ended");
  });

  it("is ended by a 401 SESSION_REVOKED on a live token", async () => {
    const { keeper, play } = keep();
    queue(play, problem(401, "SESSION_REVOKED"));
    expect(await keeper.close(false)).toBe("ended");
  });

  it("is not confirmed by a 401 SESSION_EXPIRED that arrives past the token's deadline", async () => {
    const { keeper, play, clock } = keep();
    const late = deferred();
    queue(play, late.responder);
    const answer = keeper.close(false);
    clock.advance(ms(FIRST_EXPIRES) - clock.now() + 1);
    late.release(problem(401, "SESSION_EXPIRED"));
    expect(await answer).toBe("failed");
  });

  it("fails on a lost response or a 503, once, with nothing thrown", async () => {
    const a = keep();
    queue(a.play, lost);
    expect(await a.keeper.close(false)).toBe("failed");
    expect(a.play.sent("closeSession")).toHaveLength(1);

    const b = keep();
    queue(b.play, problem(503, "UNAVAILABLE", true));
    expect(await b.keeper.close(true)).toBe("failed");
    expect(b.play.sent("closeSession")).toHaveLength(1);
  });

  it("is sent once per session: a second call gets the first one's answer", async () => {
    const { keeper, play } = keep();
    const gate = deferred();
    queue(play, gate.responder);
    const first = keeper.close(false);
    const second = keeper.close(true);
    gate.release(closed);
    expect(await first).toBe("ended");
    expect(await second).toBe("ended");
    expect(play.sent("closeSession")).toHaveLength(1);
  });

  it("goes with the latest token, after a refresh", async () => {
    const { keeper, play, clock } = keep();
    play.answer("refreshPlayToken", (): PlayResponse => ({
      status: 200,
      body: { playToken: "pt_second", tokenExpiresAt: SECOND_EXPIRES },
      receivedAtMs: clock.now(),
      clockOffsetMs: undefined,
    }));
    queue(play, closed);
    clock.advance(ms(FIRST_EXPIRES) - clock.now() - 1);
    await settle();
    await keeper.close(false);
    expect(sentWith).toEqual(["Bearer pt_second"]);
  });

  it("sends nothing for a session that had ended", async () => {
    const { keeper, play } = keep();
    keeper.end();
    expect(await keeper.close(false)).toBe("ended");
    expect(play.all()).toEqual([]);
  });

  describe("beside a refresh in flight", () => {
    it("waits for it and sends with the token it made", async () => {
      const { keeper, play, clock, gate } = refreshing();
      queue(play, closed);
      const answer = keeper.close(false);
      await settle();
      expect(sentWith).toEqual([]);
      gate.release(refreshed(clock));
      expect(await answer).toBe("ended");
      expect(sentWith).toEqual(["Bearer pt_second"]);
    });

    it("sends with the token it held when the refresh fails", async () => {
      const { keeper, play, gate } = refreshing();
      queue(play, closed);
      const answer = keeper.close(false);
      gate.release(lost);
      expect(await answer).toBe("ended");
      expect(sentWith).toEqual(["Bearer pt_first"]);
    });

    it("is not waited for by a page leave, which sends at once", () => {
      const { keeper, play } = refreshing();
      queue(play, closed);
      void keeper.close(true);
      expect(sentWith).toEqual(["Bearer pt_first"]);
    });

    it("is over at once, though the close waits for the refresh", async () => {
      const { keeper, play, ends, gate, clock } = refreshing();
      queue(play, closed);
      const answer = keeper.close(false);
      expect(keeper.ended()).toBe(true);
      expect(ends()).toBe(1);
      expect(() => keeper.authorization()).toThrow(ShellError);
      expect(sentWith).toEqual([]);
      gate.release(refreshed(clock));
      await answer;
      // No refresh follows, and the token it made went to the close alone.
      clock.advance(ms(SECOND_EXPIRES) - clock.now());
      await settle();
      expect(play.sent("refreshPlayToken")).toHaveLength(1);
    });

    it("is hurried by a page leave: keepalive, the held token, no resend, and a 401 on a replaced token is unconfirmed", async () => {
      const { keeper, play, clock, gate } = refreshing();
      const first = deferred();
      queue(play, first.responder, closed);
      const answer = keeper.close(false);
      void keeper.close(true);
      await settle();
      expect(sentWith).toEqual(["Bearer pt_first"]);
      expect(play.sent("closeSession")[0]?.keepalive).toBe(true);
      gate.release(refreshed(clock));
      await settle();
      first.release(problem(401, "SESSION_REVOKED"));
      expect(await answer).toBe("unconfirmed");
      expect(sentWith).toEqual(["Bearer pt_first"]);
    });
  });

  it("is still sent once, and resolves, when a listener of the end throws", async () => {
    const clock = createWallClock(ms(ISSUED_AT));
    const play = createFakePlay();
    const keeper = createTokenKeeper(
      {
        transport: play.transport,
        clock,
        onEnd: () => {
          throw new TypeError("a listener failed");
        },
      },
      {
        playToken: sealSecret("play-token", "pt_first"),
        tokenExpiresAt: FIRST_EXPIRES,
        receivedAtMs: clock.now(),
        clockOffsetMs: 0,
      },
    );
    queue(play, closed);
    expect(await keeper.close(false)).toBe("ended");
    expect(sentWith).toEqual(["Bearer pt_first"]);
    expect(await keeper.close(false)).toBe("ended");
    expect(play.sent("closeSession")).toHaveLength(1);
  });
});
