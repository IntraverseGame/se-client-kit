// A granted game's start goes the bar's way (W-105, W-100; D, 2026-12-18): one
// start in flight, through the overlap wiring for an `overlap` game, and its
// outcome shown as the bar's is. While the bar's own controls are held (a
// start, cash-out, or "Check again" in flight, or every place taken) the
// frame does not count as live for the game's commands, so its `start` is
// answered `not_now` (W-105 step 1), never `failed`.

import type { ActivationWindow, HudOptions } from "@intraverse/se-client-shell";
import { beforeEach, describe, expect, it } from "vitest";

import { installDialog } from "./fixtures/fake-delegation.ts";
import { MOUNT_SENDS } from "./fixtures/fake-mount.ts";
import {
  FAKE_GAME_ORIGIN,
  type FakeSession,
  snapshotRead,
} from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";

beforeEach(() => {
  installDialog();
});

const activation: ActivationWindow = {
  navigator: {},
  document: globalThis.document,
  setTimeout: () => 0,
  clearTimeout: () => {},
};

/** A call that never answers: it stays in flight. */
const pending = (): Promise<never> => new Promise(() => {});

const granted = async (
  prepare: (fake: FakeSession) => void = () => {},
): Promise<Wired & { readonly hud: () => HudOptions }> => {
  const ui = await wired(
    fake => {
      fake.reads.push(snapshotRead("coinflip-idle"));
      fake.setControls(true);
      fake.setMount(() => ({
        ok: true,
        gameOrigin: FAKE_GAME_ORIGIN,
        gamePath: "/",
        ...MOUNT_SENDS,
        layout: () => {},
        settings: () => {},
      }));
      prepare(fake);
    },
    { activation },
  );
  const hud = (): HudOptions => ui.fake.mounts[0]?.hud ?? expect.fail("no hud");
  hud().onGrant?.("effective", "wrapper");
  return { ...ui, hud };
};

describe("a granted game's start while the bar's controls are held (W-105 step 1)", () => {
  it("is live at rest", async () => {
    const ui = await granted();
    expect(ui.hud().state().live).toBe(true);
  });

  it("is not live while a call (a cash-out, as a Check again) is in flight", async () => {
    const ui = await granted(fake => {
      Object.assign(fake.session, { cashOut: pending });
    });
    void ui.hud().cashOut();
    expect(ui.hud().state().live).toBe(false);
  });

  it("is not live while its own start is in flight: one at a time", async () => {
    const ui = await granted(fake => {
      Object.assign(fake.session, { start: pending });
    });
    void ui.hud().start("100");
    expect(ui.hud().state().live).toBe(false);
  });
});

describe("a granted overlap game's start (W-100)", () => {
  it("is not live while every place is taken", async () => {
    const ui = await granted(fake => {
      fake.overlap.setDepth(2);
      fake.overlap.setInFlight(["round-a", "round-b"]);
    });
    expect(ui.hud().state().live).toBe(false);
  });

  it("goes through the overlap wiring: one in flight, then live again", async () => {
    const ui = await granted(fake => {
      fake.overlap.setDepth(8);
      fake.answerStart(snapshotRead("coinflip-starting"));
    });
    const answer = ui.hud().start("100");
    expect(ui.hud().state().live).toBe(false);
    await expect(answer).resolves.toBe(true);
    expect(ui.fake.starts.at(-1)?.value).toBe("100");
    expect(ui.hud().state().live).toBe(true);
  });

  it("shows a refused start as the bar's would, and answers it failed", async () => {
    const ui = await granted(fake => {
      fake.overlap.setDepth(8);
      Object.assign(fake.session, {
        start: () => Promise.reject(new Error("offline")),
      });
    });
    await expect(ui.hud().start("100")).resolves.toBe(false);
    expect(ui.app.state().refused).toBe(true);
  });
});
