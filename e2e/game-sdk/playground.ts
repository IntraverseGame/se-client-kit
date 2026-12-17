// The SDK playground (`pnpm dev:playground`, apps/wrapper/playground/) as the
// examples' smoke and the walkthrough drive it: its server, its page for a
// studio's game URL, and its message panel, where every message both ways is
// one line (RFC-013 decisions 31, 46; ADR-025).

import { join } from "node:path";

import {
  devices,
  expect,
  type FrameLocator,
  type Locator,
  type Page,
  type PlaywrightTestConfig,
} from "@playwright/test";

export const REPO_ROOT = join(import.meta.dirname, "..", "..");

const PLAYGROUND = "http://localhost:5181/playground/";

const onCi = process.env["CI"] !== undefined && process.env["CI"] !== "";

type WebServer = {
  readonly command: string;
  readonly cwd: string;
  readonly url: string;
  readonly reuseExistingServer: boolean;
  readonly timeout: number;
};

/** A local server for `webServer`: started by the run, or reused off CI. */
export const server = (
  command: string,
  cwd: string,
  url: string,
): WebServer => ({
  command,
  cwd,
  url,
  reuseExistingServer: !onCi,
  timeout: 60_000,
});

export const PLAYGROUND_SERVER = server(
  "pnpm dev:playground",
  REPO_ROOT,
  PLAYGROUND,
);

/**
 * Chromium, where only `localhost` resolves: the playground's Play API is a
 * stub inside the page, so nothing else is reached.
 */
export const BROWSER: NonNullable<PlaywrightTestConfig["use"]> = {
  ...devices["Desktop Chrome"],
  launchOptions: {
    args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"],
  },
  trace: "off",
};

/** The playground's page framing the game at `gameUrl`, with its `options`. */
export const playgroundUrl = (gameUrl: string, options = ""): string =>
  `${PLAYGROUND}?game=${encodeURIComponent(gameUrl)}${options}`;

export type Playground = {
  readonly frame: FrameLocator;
  /** The panel's lines of `type`, sent to the game or by it. */
  readonly toGame: (type: string) => Locator;
  readonly fromGame: (type: string) => Locator;
  /** The `id` of the game's last command of `type`, from the panel. */
  readonly lastId: (type: string) => Promise<string>;
};

export const openPlayground = async (
  page: Page,
  gameUrl: string,
  options = "",
): Promise<Playground> => {
  await page.goto(playgroundUrl(gameUrl, options));
  const panel = page.getByRole("list", { name: "Messages" });
  const line = (direction: string, type: string): Locator =>
    panel.locator(`li[data-direction="${direction}"][data-type="${type}"]`);
  const fromGame = (type: string): Locator => line("from-game", type);
  return {
    frame: page.frameLocator('iframe[title="Game"]'),
    toGame: type => line("to-game", type),
    fromGame,
    lastId: async type => {
      const text = (await fromGame(type).last().textContent()) ?? "";
      const message = JSON.parse(text.slice(text.indexOf("{"))) as {
        readonly id?: unknown;
      };
      if (typeof message.id !== "string") throw new TypeError(`no id: ${text}`);
      return message.id;
    },
  };
};

/** The Wrapper granted the HUD and accepted the game's `controlsAck`. */
export const expectGranted = async (playground: Playground): Promise<void> => {
  await expect(playground.toGame("controls").first()).toContainText(
    '"granted":true',
  );
  await expect(playground.fromGame("controlsAck")).toHaveCount(1);
  await expect(playground.toGame("money").first()).toBeAttached();
};

/** The Wrapper answered the game's last command of `type` with `ok`. */
export const expectOk = async (
  playground: Playground,
  type: string,
): Promise<void> => {
  await expect(playground.fromGame(type)).not.toHaveCount(0);
  const id = await playground.lastId(type);
  await expect(
    playground.toGame("ok").filter({ hasText: `"id":"${id}"` }),
  ).toHaveCount(1);
};

/** A round settled, and the game said `revealed` for it. */
export const expectSettledAndRevealed = async (
  playground: Playground,
): Promise<void> => {
  await expect(
    playground
      .toGame("snapshot")
      .filter({ hasText: /"status":"(?:won|lost)"/u })
      .first(),
  ).toBeAttached();
  await expect(playground.fromGame("revealed").first()).toBeAttached();
};
