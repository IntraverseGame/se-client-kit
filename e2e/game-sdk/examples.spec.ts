// One smoke per example (ADR-025, RFC-013 decision 30): in the SDK playground,
// the Wrapper grants the HUD, the example arms a stake from its own control,
// and a press on its own Bet button places a bet that settles and is revealed.
// The steps example plays a steps round (Coin Flip) and settles it with a pick
// (RFC-013 D14). The examples are served from their built `dist/`
// (`vite preview`).

import { expect, test, type FrameLocator } from "@playwright/test";

import {
  expectGranted,
  expectOk,
  expectSettledAndRevealed,
  openPlayground,
} from "./playground.ts";

type Example = {
  readonly name: string;
  readonly url: string;
  /** The playground's options after `?game=`. */
  readonly options?: string;
  /** Plays the started round to its result, when a press is needed. */
  readonly play?: (frame: FrameLocator) => Promise<void>;
  /** Waits for the HUD, then presses the lowest stake. */
  readonly stake: (frame: FrameLocator) => Promise<void>;
  readonly bet: (frame: FrameLocator) => Promise<void>;
};

// The PixiJS example's layout (examples/pixi/src/main.ts): the HUD at (24, 24),
// clear of the Wrapper's band at the bottom; stake chips of 96 x 48 in a row,
// the bet button 60 px below them.
const PIXI_FIRST_CHIP = { x: 24 + 48, y: 24 + 24 };
const PIXI_BET = { x: 24 + 108, y: 24 + 60 + 24 };

const EXAMPLES: readonly Example[] = [
  {
    name: "vanilla-ts",
    url: "http://localhost:5190/",
    stake: async frame => {
      await frame
        .getByRole("group", { name: "Stake" })
        .getByRole("button")
        .first()
        .click();
    },
    bet: async frame => {
      const bet = frame.getByRole("button", { name: /^Bet /u });
      await expect(bet).toBeEnabled();
      await bet.click();
    },
  },
  {
    name: "pixi",
    url: "http://localhost:5191/",
    stake: async frame => {
      // The live region names the armed stake once the chips are drawn.
      await expect(frame.locator("#announce")).toHaveText(/^Stake /u);
      await frame.locator("canvas").click({ position: PIXI_FIRST_CHIP });
    },
    bet: async frame => {
      await frame.locator("canvas").click({ position: PIXI_BET });
    },
  },
  {
    name: "steps-ts",
    url: "http://localhost:5192/",
    options: "&rounds=steps",
    stake: async frame => {
      await frame
        .getByRole("group", { name: "Stake" })
        .getByRole("button")
        .first()
        .click();
    },
    bet: async frame => {
      const bet = frame.getByRole("button", { name: /^Bet /u });
      await expect(bet).toBeEnabled();
      await bet.click();
    },
    play: async frame => {
      const option = frame
        .getByRole("group", { name: "Pick" })
        .getByRole("button")
        .first();
      await expect(option).toBeEnabled();
      await option.click();
    },
  },
];

for (const example of EXAMPLES) {
  const steps = example.play === undefined ? "" : ", pick";
  test(`${example.name}: grant, stake, bet${steps}`, async ({ page }) => {
    const playground = await openPlayground(page, example.url, example.options);
    await expectGranted(playground);

    await example.stake(playground.frame);
    await expectOk(playground, "stake");

    await example.bet(playground.frame);
    await expectOk(playground, "start");
    if (example.play !== undefined) {
      await example.play(playground.frame);
      await expectOk(playground, "action");
    }
    await expectSettledAndRevealed(playground);
  });
}
