// The Wrapper's side of a game-owned HUD, wired to a scripted session
// (fixtures/fake-session.ts): the grant's ports reach the mount only for a
// session that holds it (W-104), the bar hides while the grant is in effect
// (W-108), an armed stake is sent before the game is answered (W-107), the
// confirm of a raised stake makes the frame inert (W-106, W-109), an accepted
// start moves the baseline, and the SDK gate's block shows its cover (W-110).

import type {
  ActivationWindow,
  HudOptions,
  LogFields,
  Money,
  Status,
} from "@intraverse/se-client-shell";
import { beforeEach, describe, expect, it } from "vitest";

import { coverHeading } from "./fixtures/app.ts";
import { v2Read } from "./fixtures/autoplay-reads.ts";
import { installDialog } from "./fixtures/fake-delegation.ts";
import { MOUNT_SENDS } from "./fixtures/fake-mount.ts";
import {
  FAKE_GAME_ORIGIN,
  type FakeSession,
  snapshotRead,
} from "./fixtures/fake-session.ts";
import { gamePlayable, type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

beforeEach(() => {
  installDialog();
});

const activation: ActivationWindow = {
  navigator: {},
  document: globalThis.document,
  setTimeout: () => 0,
  clearTimeout: () => {},
};

type Granted = Wired & {
  readonly hud: () => HudOptions;
  readonly money: Money[];
  readonly statuses: Status[];
  readonly logs: [string, LogFields | undefined][];
  readonly blocked: () => void;
};

const granted = async (
  grant = true,
  prepare: (fake: FakeSession) => void = () => {},
  denyOrigins?: readonly string[],
): Promise<Granted> => {
  const money: Money[] = [];
  const statuses: Status[] = [];
  const logs: [string, LogFields | undefined][] = [];
  const ui = await wired(
    fake => {
      fake.reads.push(snapshotRead("coinflip-idle"));
      fake.setControls(grant);
      fake.setMount(() => ({
        ok: true,
        gameOrigin: FAKE_GAME_ORIGIN,
        gamePath: "/",
        ...MOUNT_SENDS,
        money: next => {
          money.push(next);
        },
        status: next => {
          statuses.push(next);
        },
        layout: () => {},
        settings: () => {},
      }));
      prepare(fake);
    },
    {
      activation,
      ...(denyOrigins === undefined ? {} : { denyOrigins }),
      logger: {
        warn: (event, fields) => {
          logs.push([event, fields]);
        },
        error: () => {},
      },
    },
  );
  const options = () => ui.fake.mounts[0];
  return {
    ...ui,
    money,
    statuses,
    logs,
    hud: () => options()?.hud ?? expect.fail("no hud"),
    blocked: () => options()?.onBlocked?.(),
  };
};

const hudShown = (ui: Wired): boolean =>
  ui.host.querySelector("main")?.dataset["hud"] !== undefined;

describe("the grant (W-104)", () => {
  it("mounts a granted game once the first Snapshot gave its mode, unit, and decimals", async () => {
    const ui = await granted();
    expect(ui.fake.mounts).toHaveLength(1);
    expect(ui.hud()).toMatchObject({ mode: "real", unit: "EUR", decimals: 2 });
  });

  it("gives no HUD ports to a session without the grant", async () => {
    const ui = await granted(false);
    expect(ui.fake.mounts[0]?.hud).toBeUndefined();
  });

  it("refuses the grant to a game origin on the deny-list: under the bar, no cover (S1)", async () => {
    const ui = await granted(true, () => {}, [FAKE_GAME_ORIGIN]);
    expect(ui.fake.mounts).toHaveLength(1);
    expect(ui.fake.mounts[0]?.hud).toBeUndefined();
    expect(ui.fake.mounts[0]?.onBlocked).toBeTypeOf("function");
    expect(coverHeading(ui.host)).toBe("");
  });

  it("grants a game whose origin is not on the deny-list", async () => {
    const ui = await granted(true, () => {}, ["https://other.example"]);
    expect(ui.hud()).toMatchObject({ mode: "real" });
  });

  it("hides the bar while the grant is in effect, and shows it once withdrawn", async () => {
    const ui = await granted();
    expect(hudShown(ui)).toBe(false);
    ui.hud().onGrant?.("effective", "wrapper");
    expect(hudShown(ui)).toBe(true);
    ui.hud().onGrant?.("withdrawn", "wrapper");
    expect(hudShown(ui)).toBe(false);
  });

  it("gives a steps game its policy's start gap with stepsAutoplay off", async () => {
    // `context-autoplay-on`: a steps game whose policy states 1500 ms.
    const ui = await granted(true, fake => {
      fake.reads[0] = v2Read("context-autoplay-on");
    });
    expect(ui.hud().state().minIntervalMs).toBe(1500);
  });

  it("reloads the frame without the HUD once the grant is withdrawn, the SDK gate kept (D6)", async () => {
    const ui = await granted();
    ui.hud().onGrant?.("effective", "wrapper");
    ui.hud().onGrant?.("withdrawn", "wrapper", "self-check");
    expect(ui.fake.mounts).toHaveLength(2);
    expect(ui.fake.mounts[1]?.hud).toBeUndefined();
    expect(ui.fake.mounts[1]?.onBlocked).toBeTypeOf("function");
    expect(ui.host.querySelectorAll("iframe")).toHaveLength(1);
  });

  it("logs running counts of grants, withdrawals by why, and refusals by reason, never an amount (D14)", async () => {
    const ui = await granted();
    ui.hud().onGrant?.("effective", "wrapper");
    ui.hud().onRefused?.("not_now");
    ui.hud().onRefused?.("insufficient");
    ui.hud().onRefused?.("not_now");
    ui.hud().onGrant?.("withdrawn", "wrapper", "late-ack");
    expect(ui.logs).toEqual([
      ["hud.granted", { code: "grant:1" }],
      ["hud.refused", { code: "not_now:1" }],
      ["hud.refused", { code: "insufficient:1" }],
      ["hud.refused", { code: "not_now:2" }],
      ["hud.withdrawn", { code: "late-ack:1" }],
    ]);
  });
});

/** The open confirm's lines under its heading. */
const lines = (): (string | null)[] =>
  [...globalThis.document.querySelectorAll(".se-raise__detail")].map(
    line => line.textContent,
  );

/** Cancel, or Stop, in the open confirm. */
const cancel = (): void => {
  globalThis.document
    .querySelector<HTMLButtonElement>(
      '.se-raise [data-focus-key="raise-cancel"]',
    )
    ?.click();
};

describe("the confirm's questions (S3, S5, D5)", () => {
  it("shows the player's last bet beside a raised stake, once there is one", async () => {
    const ui = await granted(true, fake => {
      fake.answerStart(snapshotRead("coinflip-starting"));
    });
    ui.hud().onGrant?.("effective", "wrapper");
    void ui.hud().confirm({ value: "1000", formatted: "€10.00" });
    expect(lines()).toEqual([m["hud.confirmDetail"]]);
    cancel();
    await ui.hud().start("500");
    void ui.hud().confirm({ value: "1000", formatted: "€10.00" });
    expect(lines()).toEqual([
      m["hud.confirmDetail"],
      `${m["hud.lastBet"]} €5.00`,
    ]);
  });

  it("asks Keep playing at the stake, and answers no on Stop", async () => {
    const ui = await granted();
    ui.hud().onGrant?.("effective", "wrapper");
    const answer = ui.hud().keepPlaying({ value: "100", formatted: "€1.00" });
    expect(globalThis.document.querySelector(".se-raise h2")?.textContent).toBe(
      `${m["hud.keepHeading"]} €1.00?`,
    );
    expect(gamePlayable(ui)).toBe(false);
    cancel();
    await expect(answer).resolves.toBe(false);
  });

  it("sends confirming while the confirm is open, and the status before it after", async () => {
    const ui = await granted();
    ui.hud().onGrant?.("effective", "game");
    const before = ui.statuses.at(-1);
    const answer = ui.hud().confirm({ value: "1000", formatted: "€10.00" });
    expect(ui.statuses.at(-1)).toBe("confirming");
    cancel();
    await answer;
    expect(ui.statuses.at(-1)).toBe(before);
  });
});

describe("the armed stake (W-107, W-108)", () => {
  it("is sent to the game before arm returns, and shown on the chip", async () => {
    const ui = await granted();
    ui.hud().onGrant?.("effective", "game");
    const before = ui.money.length;
    ui.hud().arm("500");
    expect(ui.money.slice(before).at(-1)?.armed).toEqual({
      value: "500",
      formatted: "€5.00",
    });
    expect(ui.host.querySelector(".se-stake-chip")?.textContent).toBe(
      `${m["hud.stake"]} €5.00`,
    );
  });
});

describe("a raised stake and the baseline (W-106, W-109)", () => {
  it("starts at the default bet, and moves to the stake of an accepted start", async () => {
    const ui = await granted(true, fake => {
      fake.answerStart(snapshotRead("coinflip-starting"));
    });
    expect(ui.hud().state().baseline).toBe("100");
    await expect(ui.hud().start("500")).resolves.toBe(true);
    expect(ui.fake.starts.at(-1)?.value).toBe("500");
    expect(ui.hud().state().baseline).toBe("500");
  });

  it("makes the frame inert while its confirm is open, and live after Cancel", async () => {
    const ui = await granted();
    ui.hud().onGrant?.("effective", "wrapper");
    expect(gamePlayable(ui)).toBe(true);
    const answer = ui.hud().confirm({ value: "1000", formatted: "€10.00" });
    expect(gamePlayable(ui)).toBe(false);
    expect(ui.hud().state().live).toBe(false);
    globalThis.document
      .querySelector<HTMLButtonElement>(
        '.se-raise [data-focus-key="raise-cancel"]',
      )
      ?.click();
    await expect(answer).resolves.toBe(false);
    expect(gamePlayable(ui)).toBe(true);
  });
});

describe("autoplay asked by a granted game (W-111)", () => {
  it("is answered cancelled where the Snapshot states no policy", async () => {
    const ui = await granted();
    await expect(ui.hud().autoplay({ rounds: 10 })).resolves.toBe("cancelled");
    expect(globalThis.document.querySelector(".se-hud-autoplay[open]")).toBe(
      null,
    );
  });
});

describe("the SDK version gate (W-110)", () => {
  it("covers a blocked game with its update notice", async () => {
    const ui = await granted();
    ui.blocked();
    await ui.settle();
    expect(coverHeading(ui.host)).toBe(m["state.gameUpdate"]);
    expect(gamePlayable(ui)).toBe(false);
  });
});
