// The game frame's resolved permissions (W-49h, RFC-013 decision 97): a
// feature works in the game's frame only if the Wrapper's own
// `Permissions-Policy` allows it to the game's origin, the frame's `allow`
// delegates it, and the game site's own `Permissions-Policy` does not turn it
// off. `autoplay` is the only feature delegated: `payment` (the Wrapper's
// silent consumer of an activation, W-106) and `web-share` never reach a game,
// granted the HUD or not. The game site's headers are the deploy's rewrite of
// the Wrapper's (tools/pages-game-site.test.ts holds the workflow to the same
// rewrite).

import type { ActivationWindow } from "@intraverse/se-client-shell";
import { expect, it } from "vitest";

import {
  EMBEDDED_PERMISSIONS_POLICY,
  PERMISSIONS_POLICY,
} from "../release-headers.ts";
import { MOUNT_SENDS } from "./fixtures/fake-mount.ts";
import { FAKE_GAME_ORIGIN, snapshotRead } from "./fixtures/fake-session.ts";
import { wired } from "./fixtures/wired.ts";

const activation: ActivationWindow = {
  navigator: {},
  document: globalThis.document,
  setTimeout: () => 0,
  clearTimeout: () => {},
};

/** A `Permissions-Policy` header as feature → allowlist. */
const policyOf = (header: string): ReadonlyMap<string, string> =>
  new Map(
    header.split(", ").map(entry => {
      const [feature = "", allowlist = ""] = entry.split("=");
      return [feature, allowlist];
    }),
  );

it("delegates autoplay alone to a granted game's frame: never payment or web-share", async () => {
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
    { activation },
  );
  expect(ui.fake.mounts[0]?.hud).toBeDefined();
  // The frame's `allow`: exactly one delegated feature.
  expect(ui.host.querySelector("iframe")?.getAttribute("allow")).toBe(
    "autoplay",
  );
  // The Wrapper's own: `payment` to its own origin only, no wildcard, and no
  // `web-share` entry (its default allowlist is the Wrapper's own origin).
  const wrapper = policyOf(PERMISSIONS_POLICY);
  expect(wrapper.get("payment")).toBe("(self)");
  expect(wrapper.has("web-share")).toBe(false);
  expect(PERMISSIONS_POLICY).not.toContain("*");
  // The game site's: both off, whatever a frame would delegate.
  const game = policyOf(EMBEDDED_PERMISSIONS_POLICY);
  expect(game.get("payment")).toBe("()");
  expect(game.get("web-share")).toBe("()");
});
