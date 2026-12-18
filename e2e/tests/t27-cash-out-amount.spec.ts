// T-27 (W-57 "The height", W-31): the cash-out control with the amount on it
// fits the bar's reserved rows on the real layout. In each of T-27's operator
// boxes a Cash or Crash round (player-seed-steps.ts) is played to its step-1
// Snapshot with `cashOutValue`; the control reads
// "Cash out" with the amount, the controls and the round line fit their rows,
// the control and its label lie inside the start slot (in the two-row bar's
// boxes 640, 720, and 760 wide too, where the slot is narrowest), and the
// document does not scroll. The rest of T-27 is t27-filling-the-box.spec.ts.

import type { Frame } from "@playwright/test";

import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import {
  FIRST_PICK,
  stakeShare,
  stepsShape,
} from "./harness/player-seed-steps.ts";
import { actionCheck, seededDocument } from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { shownAmount } from "./harness/shown-amount.ts";
import { TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

const BOXES = [
  { width: 1280, height: 720 },
  { width: 1142, height: 620 },
  { width: 800, height: 600 },
  { width: 760, height: 600 },
  { width: 720, height: 600 },
  { width: 640, height: 600 },
  { width: 400, height: 900 },
] as const;

type Fit = {
  readonly fits: boolean;
  /** The cash-out control and its label lie inside the start slot. */
  readonly inSlot: boolean;
  readonly scrollsX: boolean;
  readonly scrollsY: boolean;
};

/** Whether the rows fit and the document scrolls, measured in its iframe. */
const measure = (): Fit => {
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `frame.evaluate` serializes only `measure`
  const scrolls = (left: number, top: number): boolean => {
    globalThis.scrollTo(left, top);
    const moved = globalThis.scrollX > 0 || globalThis.scrollY > 0;
    globalThis.scrollTo(0, 0);
    return moved;
  };
  return {
    fits: [".se-controls", ".se-round"].every(selector => {
      const slot = document.querySelector(selector);
      return slot !== null && slot.scrollHeight <= slot.clientHeight;
    }),
    inSlot: (() => {
      const slot = document.querySelector(".se-start-slot");
      const control = slot?.querySelector(".se-start");
      if (
        slot === null ||
        slot === undefined ||
        control === null ||
        control === undefined
      )
        return false;
      const own = slot.getBoundingClientRect();
      const box = control.getBoundingClientRect();
      return (
        box.left >= own.left - 0.5 &&
        box.right <= own.right + 0.5 &&
        control.scrollWidth <= control.clientWidth &&
        control.scrollHeight <= control.clientHeight
      );
    })(),
    scrollsX: scrolls(50, 0),
    scrollsY: scrolls(0, 50),
  };
};

const fitOf = (frame: Frame): Promise<Fit> => frame.evaluate(measure);

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

for (const box of BOXES) {
  const size = `${String(box.width)} by ${String(box.height)}`;

  test(`fits the amount on the cash-out control in a ${size} box`, async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.shapeSnapshots(stepsShape(round, { picks: [] }));
    const quote = stakeShare(round, 1455);
    const frame = await embedWrapper(
      page,
      fakePlayApi.launchUrl(WRAPPER_PAGE),
      {
        box,
      },
    );
    const heading = frame.locator(".se-status h1");
    await expect(heading).toHaveText(TEXT.idle);
    await frame.getByRole("button", { name: TEXT.placeBet }).click();
    const game = frame.locator("iframe:not([inert])");
    await advanceUntil(page, () => game.isVisible());
    await expect(heading).toHaveText(TEXT.active);

    fakePlayApi.answer("continueRound", {
      kind: "snapshot-document",
      expect: actionCheck(round),
      document: seededDocument(
        round,
        "active",
        engine.version() + 1,
        document => {
          stepsShape(round, { picks: [FIRST_PICK], quote: 1455 })(
            document,
            "active",
          );
        },
      ),
    });
    const tile = frame
      .frameLocator("iframe")
      .getByRole("group", { name: "Row 1" })
      .getByRole("button", { name: "Tile 3" });
    await expect(tile).toHaveAttribute("aria-disabled", "false");
    await tile.click();

    await expect(frame.getByRole("button", { name: TEXT.cashOut })).toHaveText(
      `${TEXT.cashOut} ${shownAmount(quote)}`,
    );
    expect(await fitOf(frame)).toEqual({
      fits: true,
      inSlot: true,
      scrollsX: false,
      scrollsY: false,
    });
  });
}
