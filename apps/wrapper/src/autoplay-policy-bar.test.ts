// T-31's Wrapper half for the operator's autoplay policy (W-61): the latest
// validated Snapshot's `context.autoplay` (`se.snapshot/2`, book rounds, its
// counts strictly ascending) is the only source of autoplay. Without it, on a
// `se.snapshot/1` Snapshot, or with counts out of order, no
// segment (fail closed), whatever the environment document's deprecated
// `autoplay` field says; the popover offers the policy's counts, its interval,
// and its loss-limit gate; and a later Snapshot that changes or removes the
// policy takes effect at once. The run's stop when the policy no longer allows
// it is the shell's (packages/shell/src/autoplay-run.test.ts).

import type { AutoplayPolicy } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import {
  AUTOPLAY_POLICY,
  bookRead,
  v2Read,
  withAutoplay,
} from "./fixtures/autoplay-reads.ts";
import { environmentDocument } from "./fixtures/environment.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;
/** A version above the vectors' own: a later read (W-29). */
const LATER = 100;
/** The deprecated environment field, in its released shape: ignored. */
const WITH_FIELD = environmentDocument({
  autoplay: { counts: [10, 25], minIntervalMs: 2500 },
});
const OWN: AutoplayPolicy = {
  counts: [5],
  minIntervalMs: 4000,
  requireLossLimit: true,
};

const at = (
  read = bookRead(),
  document?: Readonly<Record<string, unknown>>,
): Promise<Wired> =>
  wired(
    fake => {
      fake.reads.push(read);
    },
    document === undefined ? {} : { document },
  );

const segment = (ui: Wired): HTMLButtonElement | null =>
  ui.host.querySelector<HTMLButtonElement>(".se-autoplay");

/** Opens the popover: the counts it offers. */
const offered = (ui: Wired): string[] => {
  segment(ui)?.click();
  return [...ui.host.querySelectorAll(".se-count")].map(
    count => count.textContent ?? "",
  );
};

const loss = (ui: Wired): HTMLInputElement | null =>
  ui.host.querySelector<HTMLInputElement>("#se-autoplay-loss");

const typeLoss = (ui: Wired, text: string): void => {
  const field = loss(ui);
  if (field === null) throw new Error("no loss field");
  field.value = text;
  field.dispatchEvent(new Event("input"));
};

const firstCount = (ui: Wired): void => {
  ui.host.querySelector<HTMLButtonElement>(".se-count")?.click();
};

describe("the Snapshot's policy turns autoplay on (W-61)", () => {
  it("offers the vendored policy vector's counts as they are", async () => {
    expect(offered(await at(v2Read("context-autoplay-book")))).toEqual([
      "10",
      "25",
      "50",
      "100",
    ]);
  });

  it("offers the policy's counts, interval, and loss-limit gate", async () => {
    const ui = await at(bookRead("book-lifecycle-idle", OWN));
    expect(offered(ui)).toEqual(["5"]);
    expect(loss(ui)?.getAttribute("aria-required")).toBe("true");
    typeLoss(ui, "3");
    firstCount(ui);
    expect(ui.fake.autoplays).toEqual([
      expect.objectContaining({
        count: 5,
        minIntervalMs: 4000,
        lossLimit: "300",
      }),
    ]);
  });

  it("requires a loss limit only where the policy does", async () => {
    const ui = await at(
      bookRead("book-lifecycle-idle", { ...OWN, requireLossLimit: false }),
    );
    expect(offered(ui)).toEqual(["5"]);
    expect(loss(ui)?.hasAttribute("aria-required")).toBe(false);
    firstCount(ui);
    expect(ui.fake.autoplays).toEqual([
      expect.not.objectContaining({ lossLimit: expect.anything() }),
    ]);
  });
});

describe("autoplay off, fail closed (W-61)", () => {
  it("offers none without the policy, even with the environment document's deprecated field", async () => {
    const none = bookRead("book-lifecycle-idle", null);
    expect(segment(await at(none))).toBeNull();
    expect(segment(await at(none, WITH_FIELD))).toBeNull();
  });

  it("ignores the deprecated field when the Snapshot states a policy", async () => {
    const ui = await at(bookRead("book-lifecycle-idle", OWN), WITH_FIELD);
    expect(offered(ui)).toEqual(["5"]);
  });

  it("offers none on a se.snapshot/1 Snapshot, even with a policy", async () => {
    const v1 = withAutoplay(
      snapshotRead("book-lifecycle-idle"),
      AUTOPLAY_POLICY,
    );
    expect(segment(await at(v1))).toBeNull();
  });

  it("offers it on a steps game whose Snapshot states a policy (RFC-010 D)", async () => {
    // `context-autoplay-on`: a steps game with the operator's policy; its
    // strategy is autoplay-strategy-bar.test.ts's.
    const document = environmentDocument({ stepsAutoplay: true });
    expect(offered(await at(v2Read("context-autoplay-on"), document))).toEqual([
      "10",
      "25",
      "50",
      "100",
    ]);
  });

  it("offers none on a steps game while the configuration's stepsAutoplay is off", async () => {
    const off = environmentDocument({ stepsAutoplay: false });
    expect(segment(await at(v2Read("context-autoplay-on")))).toBeNull();
    expect(segment(await at(v2Read("context-autoplay-on"), off))).toBeNull();
  });

  it.each([
    ["descending", [25, 10]],
    ["repeated", [10, 10]],
  ])("offers none when the counts are %s", async (_, counts) => {
    const ui = await at(
      bookRead("book-lifecycle-idle", { ...AUTOPLAY_POLICY, counts }),
    );
    expect(segment(ui)).toBeNull();
  });
});

describe("a later Snapshot's policy (W-61)", () => {
  it("offers a changed policy's counts in the popover", async () => {
    const ui = await at();
    ui.fake.change(
      bookRead(
        "book-lifecycle-idle",
        { ...AUTOPLAY_POLICY, counts: [5, 50] },
        LATER,
      ),
      "autoplay",
    );
    await ui.settle();
    expect(offered(ui)).toEqual(["5", "50"]);
  });

  it("takes a changed loss-limit gate at once", async () => {
    const ui = await at(
      bookRead("book-lifecycle-idle", { ...OWN, requireLossLimit: false }),
    );
    ui.fake.change(bookRead("book-lifecycle-idle", OWN, LATER), "autoplay");
    await ui.settle();
    expect(offered(ui)).toEqual(["5"]);
    firstCount(ui);
    expect(ui.fake.autoplays).toEqual([]);
    expect(ui.host.querySelector("#se-autoplay-limits-note")?.textContent).toBe(
      `${m["autoplay.lossLabel"]}: ${m["autoplay.lossRequired"]}`,
    );
  });

  it("offers no autoplay, and begins no run, once the policy is removed", async () => {
    const ui = await at(bookRead("book-lifecycle-idle", OWN));
    ui.fake.change(bookRead("book-lifecycle-idle", null, LATER), "autoplay");
    await ui.settle();
    expect(segment(ui)).toBeNull();
    expect(ui.app.autoplayRule(5)).toBeUndefined();
  });
});
