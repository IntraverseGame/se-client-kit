// One smoke per example (ADR-025, RFC-013 decision 30): in the SDK playground,
// the Wrapper grants the HUD, the example arms a stake from its own control,
// and a press on its own Bet button places a bet that settles and is revealed.
// The examples are served from their built `dist/` (`vite preview`).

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
  /** Waits for the HUD, then presses the lowest stake. */
  readonly stake: (frame: FrameLocator) => Promise<void>;
  readonly bet: (frame: FrameLocator) => Promise<void>;
};

// The PixiJS example's layout (examples/pixi/src/main.ts): the HUD at (24, 120),
// clear of the Wrapper's top-left menu and chip; stake chips of 96 x 48 in a
// row, the bet button 60 px below them.
const PIXI_FIRST_CHIP = { x: 24 + 48, y: 120 + 24 };
const PIXI_BET = { x: 24 + 108, y: 120 + 60 + 24 };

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
];

for (const example of EXAMPLES) {
  test(`${example.name}: grant, stake, bet`, async ({ page }) => {
    const playground = await openPlayground(page, example.url);
    await expectGranted(playground);

    await example.stake(playground.frame);
    await expectOk(playground, "stake");

    await example.bet(playground.frame);
    await expectOk(playground, "start");
    await expectSettledAndRevealed(playground);
  });
}
