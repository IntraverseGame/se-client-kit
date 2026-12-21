// W-100: with overlapping book rounds "Play" stays offered beside rounds in
// flight, so presses in quick succession could send bets in quick succession.
// The Wrapper lets one bet through per `START_THROTTLE_MS` (80 ms): the first
// press goes on, a press inside the window is dropped, never queued, and the
// window counts from the last bet that went on. A rate limit, not a debounce.
// A game that did not declare `overlap` is not throttled: its start control is busy while a bet is in flight (W-31).

import { describe, expect, it } from "vitest";

import { START_THROTTLE_MS } from "./app-extras.ts";
import { mount } from "./fixtures/app.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { amountText } from "./round-amounts.ts";
import type { RoundCheck } from "./round-input.ts";
import type { OverlapView } from "./view-options.ts";

const READY: RoundCheck = {
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
};

const OVERLAP: OverlapView = {
  full: false,
  fullForFree: false,
  recent: () => [],
};

/** The UI at idle with its bet offered, and the bets the page sent. */
const idle = async (overlapping: boolean) => {
  const ui = mount();
  const sent: string[] = [];
  ui.app.connect({
    readSnapshot: () => new Promise(() => {}),
    intents: {
      start: bet => {
        sent.push(amountText(bet));
      },
    },
  });
  ui.app.accept(
    {
      kind: "snapshot",
      snapshot: snapshotVector("book-lifecycle-idle"),
      check: READY,
    },
    "poll",
  );
  if (overlapping) ui.app.overlap(OVERLAP);
  await ui.settle();
  const press = (): void => {
    ui.host
      .querySelector<HTMLButtonElement>(
        'button.se-start[data-focus-key="start"]',
      )
      ?.click();
  };
  return { ui, sent, press };
};

describe("the throttle on Play with overlapping rounds (W-100)", () => {
  it("is 80 ms", () => {
    expect(START_THROTTLE_MS).toBe(80);
  });

  it("sends one bet for two presses inside the window", async () => {
    const { ui, sent, press } = await idle(true);
    press();
    ui.timers.advance(START_THROTTLE_MS - 1);
    press();
    expect(sent).toHaveLength(1);
  });

  it("sends the next bet once the window has passed", async () => {
    const { ui, sent, press } = await idle(true);
    press();
    ui.timers.advance(START_THROTTLE_MS);
    press();
    expect(sent).toHaveLength(2);
  });

  it("counts from the last bet that went on, not from a press it dropped", async () => {
    const { ui, sent, press } = await idle(true);
    press();
    ui.timers.advance(50);
    press();
    expect(sent).toHaveLength(1);
    ui.timers.advance(START_THROTTLE_MS - 50);
    press();
    expect(sent).toHaveLength(2);
  });

  it("never queues a dropped press", async () => {
    const { ui, sent, press } = await idle(true);
    press();
    press();
    press();
    ui.timers.advance(5_000);
    expect(sent).toHaveLength(1);
  });

  it("does not throttle a game that did not declare overlap", async () => {
    const { sent, press } = await idle(false);
    press();
    press();
    expect(sent).toHaveLength(2);
  });
});
