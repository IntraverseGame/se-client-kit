// Slice 0 of RFC-013 / RFC-012 Q1: with `allow="autoplay"` on the game frame,
// can the game start sound without a click of its own after a click on the
// Wrapper's switch, one and two frames deep? Each engine is launched here with
// its autoplay policy set explicitly (Chromium's flag, Firefox's prefs;
// WebKit has neither), and the no-click rows show the policy is in force, so the
// click rows can be trusted headless. Headless only.

import { chromium, expect, firefox, test, webkit } from "@playwright/test";

import { WRAPPER, serve } from "./harness/activation-signal-pages.ts";
import {
  WRAPPER_BUTTON,
  engineOf,
  frameOf,
  open,
  press,
  read,
  type Engine,
  type Topology,
} from "./harness/activation-signal.ts";
import {
  BLOCK_HOST_RESOLUTION,
  DEAD_PROXY,
  FIREFOX_BLOCK_PREFS,
} from "./harness/browser-flags.ts";

/**
 * Chromium's autoplay policy, as a flag (`null`: Playwright's default, which
 * behaves as `document-user-activation-required`, the desktop default: it
 * honours `allow="autoplay"`). `user-gesture-required` is the legacy strict
 * one.
 */
const CHROMIUM_POLICIES = [null, "user-gesture-required"] as const;

const launchOptions = (browserName: Engine, policy: string | null): object => {
  if (browserName === "chromium") {
    const channel = process.env["SE_E2E_BROWSER_CHANNEL"];
    return {
      args: [
        BLOCK_HOST_RESOLUTION,
        ...(policy === null ? [] : [`--autoplay-policy=${policy}`]),
      ],
      ...(channel === undefined || channel === "" ? {} : { channel }),
    };
  }
  if (browserName === "firefox") {
    return {
      proxy: DEAD_PROXY,
      firefoxUserPrefs: {
        ...FIREFOX_BLOCK_PREFS,
        "media.autoplay.default": 1,
        "media.autoplay.blocking_policy": 0,
      },
    };
  }
  return { proxy: DEAD_PROXY };
};

type AudioCase = {
  readonly label: string;
  readonly topology: Topology;
  readonly ga: string;
  readonly click: boolean;
  /** Chromium's default policy: sound needs a click and `allow` on every frame. */
  readonly chromiumPlays: boolean;
};

const AUDIO_CASES: readonly AudioCase[] = [
  {
    label: "no click, allow=autoplay",
    topology: "flat",
    ga: "autoplay",
    click: false,
    chromiumPlays: false,
  },
  {
    label: "no click, no allow",
    topology: "flat",
    ga: "",
    click: false,
    chromiumPlays: false,
  },
  {
    label: "click Wrapper, no allow",
    topology: "flat",
    ga: "",
    click: true,
    chromiumPlays: false,
  },
  {
    label: "click Wrapper, allow=autoplay",
    topology: "flat",
    ga: "autoplay",
    click: true,
    chromiumPlays: true,
  },
  {
    label: "nested: no click, allow all",
    topology: "nested-allow",
    ga: "autoplay",
    click: false,
    chromiumPlays: false,
  },
  {
    label: "nested: click Wrapper, allow all",
    topology: "nested-allow",
    ga: "autoplay",
    click: true,
    chromiumPlays: true,
  },
  {
    label: "nested: click Wrapper, game allow only",
    topology: "nested-noallow",
    ga: "autoplay",
    click: true,
    chromiumPlays: false,
  },
];

/** Whether a game frame with no click of its own can play, per engine. */
const plays = (
  engine: Engine,
  policy: string | null,
  c: AudioCase,
): boolean => {
  if (!c.click) return false;
  // Firefox: a click anywhere in the tab unlocks every frame, `allow` or not.
  if (engine === "firefox") return true;
  // WebKit: the frame needs its own gesture.
  if (engine === "webkit") return false;
  return policy === null && c.chromiumPlays;
};

for (const input of ["mouse", "touch"] as const) {
  for (const policy of CHROMIUM_POLICIES) {
    test.describe(`sound (${input}, chromium policy ${policy ?? "default"})`, () => {
      test.skip(
        ({ browserName }) => browserName !== "chromium" && policy !== null,
        "the policy flag is Chromium's",
      );
      for (const c of AUDIO_CASES) {
        test(c.label, async ({ browserName }) => {
          const browser = await { chromium, firefox, webkit }[
            browserName
          ].launch(launchOptions(engineOf(browserName), policy));
          try {
            const context = await browser.newContext({
              hasTouch: input === "touch",
            });
            await serve(context);
            const page = await context.newPage();
            await open(page, {
              topology: c.topology,
              ga: c.ga,
              wrapper: { audio: c.click ? "click" : "auto" },
            });
            if (c.click) await press(page, WRAPPER_BUTTON, input);
            await page.waitForTimeout(2500);
            const result = await read<{ ctx: string; play: string }>(
              frameOf(page, WRAPPER),
              "window.__audio",
            );
            const expected = plays(engineOf(browserName), policy, c);
            // Both ways of starting sound agree, and the no-click rows show the
            // engine's policy is in force (so the click rows can be trusted).
            expect(result.play).toBe(
              expected ? "played" : "rejected NotAllowedError",
            );
            if (!expected) {
              expect(result.ctx).toBe("suspended");
              return;
            }
            test.info().annotations.push({
              type: "recorded",
              description: `${browserName} on ${process.platform}: AudioContext ${result.ctx}`,
            });
            // Firefox's context after a click on the Wrapper: running on
            // macOS, still suspended on Linux CI (where an audio device
            // may be missing), so not asserted on any platform.
            test.skip(
              browserName === "firefox",
              `Firefox's AudioContext after a Wrapper click differs by platform (macOS running, Linux suspended); recorded on ${process.platform}: ${result.ctx}`,
            );
            expect(result.ctx).toBe("running");
          } finally {
            await browser.close();
          }
        });
      }
    });
  }
}
