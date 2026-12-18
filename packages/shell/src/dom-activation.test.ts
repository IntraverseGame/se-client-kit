// T-96's shell half, W-106's platform port: the consumers in order, each only
// where it exists, every synchronous throw and rejection caught, the
// self-check deciding; the Wrapper's own trusted presses marking the
// activation, its consumption after its own handling (a tap's at its `click`,
// or after 1 s) or as a held press leaves onto the game's frame, the mark's
// 6 s expiry, the count of presses, and the permissions policy.

import { describe, expect, it } from "vitest";

import { MARK_EXPIRY_MS, TOUCH_CLICK_WAIT_MS } from "./dom-activation.ts";
import { createWindow, port } from "./fixtures/activation-window.ts";

describe("available (W-104)", () => {
  it("needs userActivation and one consumer", () => {
    expect(port(createWindow({ share: "consumes" })).available()).toBe(true);
    expect(port(createWindow({ payment: "consumes" })).available()).toBe(true);
    expect(port(createWindow({})).available()).toBe(false);
    const missing = createWindow({ payment: "consumes" });
    missing.user = undefined;
    expect(port(missing).available()).toBe(false);
  });

  it.each([
    [["payment"], { payment: "consumes" }, true],
    [["web-share"], { share: "consumes" }, true],
    [["web-share"], { payment: "consumes" }, false],
    [["payment"], { share: "consumes" }, false],
    [[], { payment: "consumes", share: "consumes" }, false],
  ] as const)(
    "needs a consumer the permissions policy allows (%j)",
    (allowed, consumers, available) => {
      const win = createWindow({ ...consumers, allowed });
      expect(port(win).available()).toBe(available);
    },
  );
});

describe("consume and the self-check (W-106)", () => {
  it("tries payment first and stops once it consumed", () => {
    const win = createWindow({ payment: "consumes", share: "consumes" });
    expect(port(win).consume()).toBe(true);
    expect(win.calls).toEqual(["new basic-card", "show"]);
  });

  it("falls to share past a payment throw or a payment that keeps it", () => {
    for (const payment of ["throws", "keeps"] as const) {
      const win = createWindow({ payment, share: "consumes" });
      expect(port(win).consume()).toBe(true);
      expect(win.calls.at(-1)).toBe("share");
    }
  });

  it("fails the self-check when nothing clears it, catching every throw", async () => {
    for (const share of ["throws", "rejects", "keeps"] as const) {
      const win = createWindow({ payment: "rejects", share });
      expect(port(win).consume()).toBe(false);
    }
    // Rejections are handled: no unhandled rejection reaches the test.
    await Promise.resolve();
  });
});

describe("the Wrapper's own presses (W-106)", () => {
  it.each(["keydown", "keyup", "pointerdown", "mousedown", "touchend"])(
    "a trusted %s marks the activation until it is gone",
    type => {
      const win = createWindow({ share: "consumes" });
      const activation = port(win);
      win.fire(type, false);
      expect(activation.marked()).toBe(false);
      win.fire(type);
      expect(activation.marked()).toBe(true);
      win.user = { isActive: false };
      expect(activation.marked()).toBe(false);
    },
  );

  it.each(["click", "keydown", "keyup", "pointerup", "pointercancel"])(
    "consumes after the handling of %s",
    type => {
      const failed: string[] = [];
      const win = createWindow({ share: "consumes" });
      port(win, failed);
      win.fire(type);
      expect(win.user?.isActive).toBe(true);
      win.runTimers();
      expect(win.user?.isActive).toBe(false);
      expect(failed).toEqual([]);
    },
  );

  it("clears the mark once its own press is consumed, so a game press is the game's", () => {
    const win = createWindow({ share: "consumes" });
    const activation = port(win);
    win.fire("pointerdown");
    win.fire("pointerup");
    win.runTimers();
    // A press in the game's frame activates the page again.
    win.user = { isActive: true };
    expect(activation.marked()).toBe(false);
  });

  it("clears the mark of a keydown that gave no activation (Escape, or Shift in some engines)", () => {
    const win = createWindow({ share: "consumes" });
    win.user = { isActive: false };
    const activation = port(win);
    win.fire("keydown");
    win.runTimers();
    win.user = { isActive: true };
    expect(activation.marked()).toBe(false);
    expect(win.calls).toEqual([]);
  });

  it("reports a consumption of its own that fails the self-check", () => {
    const failed: string[] = [];
    const win = createWindow({ share: "keeps" });
    port(win, failed);
    win.fire("pointerup");
    win.runTimers();
    expect(failed).toEqual(["failed"]);
  });

  it("keeps the mark after a failed self-check until the activation lapses", () => {
    const win = createWindow({ share: "keeps" });
    const activation = port(win);
    win.fire("pointerdown");
    win.fire("pointerup");
    win.runTimers();
    expect(activation.marked()).toBe(true);
    win.user = { isActive: false };
    expect(activation.marked()).toBe(false);
  });

  it("stops listening once disposed", () => {
    // The drag's exit included.
    const win = createWindow({ share: "consumes" });
    const activation = port(win);
    activation.dispose();
    win.fire("pointerdown");
    win.fire("click");
    win.fire("pointerout", true, { buttons: 1, relatedTarget: FRAME });
    win.runTimers();
    expect(activation.marked()).toBe(false);
    expect(win.user?.isActive).toBe(true);
    expect(win.calls).toEqual([]);
    expect(activation.available()).toBe(false);
  });

  it("consumes nothing after dispose for a press released just before it", () => {
    const failed: string[] = [];
    const win = createWindow({ share: "keeps" });
    const activation = port(win, failed);
    win.fire("pointerdown");
    win.fire("pointerup");
    activation.dispose();
    win.runTimers();
    expect(win.calls).toEqual([]);
    expect(failed).toEqual([]);
  });
});

/** The game's frame, as a `pointerout`'s `relatedTarget`. */
const FRAME = { tagName: "IFRAME" };

describe("a press dragged off the Wrapper (W-106)", () => {
  it.each([
    ["pointerout", "the game's frame", FRAME],
    ["mouseout", "the game's frame", FRAME],
    ["pointerout", "off the page", null],
  ])(
    "consumes at once on a held %s onto %s, so a game press is the game's",
    (type, _where, relatedTarget) => {
      const failed: string[] = [];
      const win = createWindow({ share: "consumes" });
      const activation = port(win, failed);
      win.fire("pointerdown");
      win.fire(type, true, { buttons: 1, relatedTarget });
      expect(win.user?.isActive).toBe(false);
      // The release lands in the frame: the Wrapper hears no pointerup.
      win.user = { isActive: true };
      expect(activation.marked()).toBe(false);
      expect(failed).toEqual([]);
    },
  );

  it("consumes nothing for a pointer that leaves with no button down", () => {
    const win = createWindow({ share: "consumes" });
    const activation = port(win);
    win.fire("pointerdown");
    win.fire("pointerout", true, { buttons: 0, relatedTarget: FRAME });
    expect(win.calls).toEqual([]);
    expect(activation.marked()).toBe(true);
  });

  it("consumes nothing for a held pointer moving within the Wrapper", () => {
    const win = createWindow({ share: "consumes" });
    const activation = port(win);
    win.fire("pointerdown");
    win.fire("pointerout", true, {
      buttons: 1,
      relatedTarget: { tagName: "BUTTON" },
    });
    expect(win.calls).toEqual([]);
    expect(activation.marked()).toBe(true);
  });

  it("consumes nothing with no mark, or for an untrusted event", () => {
    const win = createWindow({ share: "consumes" });
    port(win);
    win.fire("pointerout", true, { buttons: 1, relatedTarget: FRAME });
    win.fire("pointerdown");
    win.fire("pointerout", false, { buttons: 1, relatedTarget: FRAME });
    expect(win.calls).toEqual([]);
  });

  it("reports a drag's consumption that fails the self-check", () => {
    const failed: string[] = [];
    const win = createWindow({ share: "keeps" });
    port(win, failed);
    win.fire("pointerdown");
    win.fire("pointerout", true, { buttons: 1, relatedTarget: FRAME });
    expect(failed).toEqual(["failed"]);
  });
});

describe("the mark's expiry (W-106)", () => {
  it("ends 6 s after the Wrapper's last press, though presses keep it active", () => {
    expect(MARK_EXPIRY_MS).toBe(6000);
    const win = createWindow({ share: "keeps" });
    const activation = port(win);
    win.fire("pointerdown");
    // No release ever reaches the Wrapper; the game's presses keep isActive.
    win.now = MARK_EXPIRY_MS - 1;
    expect(activation.marked()).toBe(true);
    win.now = MARK_EXPIRY_MS;
    expect(activation.marked()).toBe(false);
  });

  it("restarts with each press of the Wrapper", () => {
    const win = createWindow({ share: "keeps" });
    const activation = port(win);
    win.fire("pointerdown");
    win.now = 4000;
    win.fire("keydown");
    win.now = 4000 + MARK_EXPIRY_MS - 1;
    expect(activation.marked()).toBe(true);
    win.now = 4000 + MARK_EXPIRY_MS;
    expect(activation.marked()).toBe(false);
  });
});

describe("a tap's release (S8)", () => {
  it.each([
    ["touchend", ["touchend"], {}],
    ["pointerup", ["pointerdown", "pointerup"], { pointerType: "touch" }],
  ] as const)(
    "waits for the click after %s, the mark holding the game off",
    (_name, fired, event) => {
      const win = createWindow({ share: "consumes" });
      const activation = port(win);
      for (const type of fired) win.fire(type, true, event);
      win.runTimers();
      expect(win.user?.isActive).toBe(true);
      expect(activation.marked()).toBe(true);
      win.fire("click");
      win.runTimers();
      expect(win.user?.isActive).toBe(false);
      expect(activation.marked()).toBe(false);
    },
  );

  it("consumes 1 s after a release with no click, on the clock", () => {
    const win = createWindow({ share: "consumes" });
    const activation = port(win);
    win.fire("touchend");
    win.now = TOUCH_CLICK_WAIT_MS - 1;
    win.runTimers();
    expect(activation.marked()).toBe(true);
    win.now = TOUCH_CLICK_WAIT_MS;
    win.runTimers();
    expect(win.user?.isActive).toBe(false);
    expect(activation.marked()).toBe(false);
  });

  it("counts the Wrapper's trusted pointer presses, never a key's", () => {
    const win = createWindow({ share: "consumes" });
    const activation = port(win);
    win.fire("pointerdown");
    win.fire("pointerdown", false);
    win.fire("keydown");
    win.fire("touchend");
    win.fire("pointerdown", true, { pointerType: "touch" });
    expect(activation.presses()).toBe(2);
  });
});
