// The reload after a withdrawn HUD grant (D6): the withdrawn mount leaves
// nothing behind, neither its dialogs on the page nor its listeners on the
// layout, the UI's updates, or the tab's visibility; only the new frame's stay.

import type { ActivationWindow, HudOptions } from "@intraverse/se-client-shell";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";

import { installDialog } from "./fixtures/fake-delegation.ts";
import { MOUNT_SENDS } from "./fixtures/fake-mount.ts";
import { FAKE_GAME_ORIGIN, snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import type { StageLayout } from "./stage-layout.ts";

beforeEach(() => {
  installDialog();
});

const activation: ActivationWindow = {
  navigator: {},
  document: globalThis.document,
  setTimeout: () => 0,
  clearTimeout: () => {},
};

const hudOf = (ui: Wired): HudOptions => {
  const hud = ui.fake.mounts[0]?.hud;
  if (hud === undefined) throw new Error("no hud");
  return hud;
};

/** A session the redeem answer grants the HUD, over the page's one window. */
const grantedSession = (): Promise<Wired> =>
  wired(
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
    },
    { activation },
  );

it("gives a new session after a withdrawal and close its own activation port", async () => {
  const first = await grantedSession();
  hudOf(first).onGrant?.("effective", "wrapper");
  hudOf(first).onGrant?.("withdrawn", "wrapper", "self-check");
  // The withdrawn session stays ungranted: its frame mounts with no `hud`.
  expect(first.fake.mounts[1]?.hud).toBeUndefined();
  // The shell disposes a port on every close (ADR-022): a new session must
  // never get the old one.
  const second = await grantedSession();
  expect(hudOf(second).activation).not.toBe(hudOf(first).activation);
});

it("removes the withdrawn mount's dialogs and listeners on the reload (D6)", async () => {
  const insets = new Set<(value: number) => void>();
  const layout: StageLayout = {
    measure: () => 0,
    minimum: () => 0,
    onInset: listener => {
      insets.add(listener);
      return () => insets.delete(listener);
    },
  };
  const removed = vi.spyOn(document, "removeEventListener");
  onTestFinished(() => {
    removed.mockRestore();
  });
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
    },
    { activation, layout },
  );
  const dialogs = document.querySelectorAll(".se-dialog").length;
  hudOf(ui).onGrant?.("effective", "wrapper");
  hudOf(ui).onGrant?.("withdrawn", "wrapper", "self-check");
  // The raise confirm and the autoplay dialog leave the page.
  expect(document.querySelectorAll(".se-dialog")).toHaveLength(dialogs - 2);
  // Only the reloaded frame follows the layout and the tab's visibility.
  expect(ui.fake.mounts).toHaveLength(2);
  expect(insets.size).toBe(1);
  expect(removed).toHaveBeenCalledWith(
    "visibilitychange",
    expect.any(Function),
  );
});
