// T-95, the vertical controller's Manual / Auto switch (W-104, W-61; decided
// by the human, 2026-12-18): only in the vertical controller and only where
// autoplay is offered, in place of the bar's autoplay segment; Manual places
// one bet; Auto shows the run's settings in the column, one count chosen, and
// the start control begins a run of it with the chosen bet and the policy's
// interval; a limit that does not read is flagged and nothing is sent; the
// mode and the count are kept across a rebuild of the controls; the switch is
// locked while a run goes, with the run's stop in the start control.

import type { SessionRead } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { bookRead } from "./fixtures/autoplay-reads.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

/**
 * A wired book session whose game named `controller` in its `hello`; `null`, a
 * game that named none.
 */
const atBook = async (
  controller: string | null = "vertical",
  read: SessionRead = bookRead(),
): Promise<Wired> => {
  const ui = await wired(fake => {
    fake.reads.push(read);
  });
  ui.app.gameCapable([], controller === null ? {} : { controller });
  return ui;
};

const one = <E extends Element>(ui: Wired, selector: string): E => {
  const found = ui.host.querySelector<E>(selector);
  if (found === null) throw new Error(`no ${selector}`);
  return found;
};

const options = (ui: Wired): HTMLButtonElement[] => [
  ...ui.host.querySelectorAll<HTMLButtonElement>(".se-mode__option"),
];

const pressed = (buttons: readonly Element[]): (string | null)[] =>
  buttons.map(button => button.getAttribute("aria-pressed"));

const counts = (ui: Wired): HTMLButtonElement[] => [
  ...ui.host.querySelectorAll<HTMLButtonElement>(".se-auto-panel .se-count"),
];

const toAuto = (ui: Wired): void => {
  options(ui)[1]?.click();
};

describe("the Manual / Auto switch (W-104)", () => {
  it("takes the autoplay segment's place in the vertical controller", async () => {
    const ui = await atBook();
    expect(options(ui).map(option => option.textContent)).toEqual([
      m["autoplay.manual"],
      m["autoplay.auto"],
    ]);
    expect(one(ui, ".se-mode").getAttribute("aria-label")).toBe(
      m["autoplay.mode"],
    );
    expect(ui.host.querySelector(".se-autoplay")).toBeNull();
  });

  it.each([null, "side-2"])(
    "is not in the bar under the game, which keeps its segment (controller %s)",
    async controller => {
      const ui = await atBook(controller);
      expect(ui.host.querySelector(".se-mode")).toBeNull();
      expect(ui.host.querySelector(".se-autoplay")).not.toBeNull();
    },
  );

  it.each([
    ["without the Snapshot's policy", bookRead("book-lifecycle-idle", null)],
    ["on a steps game", snapshotRead("coinflip-idle")],
  ])("is not offered %s", async (_name, read) => {
    const ui = await atBook("vertical", read);
    expect(ui.host.querySelector(".se-mode")).toBeNull();
  });

  it("starts in Manual: the settings hidden, and the start control places one bet", async () => {
    const ui = await atBook();
    expect(pressed(options(ui))).toEqual(["true", "false"]);
    expect(one<HTMLElement>(ui, ".se-auto-panel").hidden).toBe(true);
    expect(one(ui, ".se-start__label").textContent).toBe(m["action.placeBet"]);
    one<HTMLButtonElement>(ui, ".se-start").click();
    expect(ui.fake.autoplays).toEqual([]);
    expect(ui.fake.starts).toHaveLength(1);
  });

  it("in Auto shows the run's settings, the first count chosen, and the start control names the run", async () => {
    const ui = await atBook();
    toAuto(ui);
    expect(pressed(options(ui))).toEqual(["false", "true"]);
    expect(one<HTMLElement>(ui, ".se-auto-panel").hidden).toBe(false);
    expect(counts(ui).map(count => count.textContent)).toEqual(["10", "25"]);
    expect(pressed(counts(ui))).toEqual(["true", "false"]);
    expect(one(ui, ".se-start__label").textContent).toBe(m["autoplay.start"]);
  });

  it("choosing a count begins nothing; the start control begins the run of it", async () => {
    const ui = await atBook();
    toAuto(ui);
    counts(ui)[1]?.click();
    expect(pressed(counts(ui))).toEqual(["false", "true"]);
    expect(ui.fake.autoplays).toEqual([]);
    one<HTMLButtonElement>(ui, ".se-start").click();
    const [request] = ui.fake.autoplays;
    expect(request?.count).toBe(25);
    expect(request?.minIntervalMs).toBe(2500);
    expect(request?.bet).toMatchObject({ unit: expect.any(String) });
    expect(ui.fake.starts).toEqual([]);
  });

  it("flags a limit that does not read, and sends nothing", async () => {
    const ui = await atBook();
    toAuto(ui);
    const loss = one<HTMLInputElement>(ui, "#se-autoplay-loss");
    loss.value = "abc";
    loss.dispatchEvent(new Event("input", { bubbles: true }));
    one<HTMLButtonElement>(ui, ".se-start").click();
    expect(loss.getAttribute("aria-invalid")).toBe("true");
    expect(one(ui, ".se-limits__note").textContent).toContain(
      m["autoplay.limitInvalid"],
    );
    expect(ui.fake.autoplays).toEqual([]);
    expect(ui.fake.starts).toEqual([]);
  });

  it("goes back to Manual, keeping the count for the next time", async () => {
    const ui = await atBook();
    toAuto(ui);
    counts(ui)[1]?.click();
    options(ui)[0]?.click();
    expect(one<HTMLElement>(ui, ".se-auto-panel").hidden).toBe(true);
    expect(one(ui, ".se-start__label").textContent).toBe(m["action.placeBet"]);
    toAuto(ui);
    expect(pressed(counts(ui))).toEqual(["false", "true"]);
  });

  it("locks the switch while a run goes, on Auto, with the run's stop in the start control", async () => {
    const ui = await atBook();
    toAuto(ui);
    one<HTMLButtonElement>(ui, ".se-start").click();
    ui.fake.runState({ kind: "running", count: 10, left: 9 });
    expect(pressed(options(ui))).toEqual(["false", "true"]);
    expect(options(ui).map(option => option.disabled)).toEqual([true, true]);
    const stop = one<HTMLButtonElement>(ui, ".se-autoplay--running");
    expect(stop.getAttribute("aria-label")).toContain(m["autoplay.stop"]);
    // The settings give way to the run.
    expect(
      ui.host.querySelector<HTMLElement>(".se-auto-panel")?.hidden,
    ).not.toBe(false);
  });
});
