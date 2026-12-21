// T-54 (W-74): the free-bet picker in the bar. The switch shows only with a
// usable grant; on, the bet is the grant's stake (the stepper gives way, the
// bar reads "Free bet · n left") and the start sends the stake with the
// grant's id; the select shows only with two or more grants; autoplay is off
// while it is on; the grants are read at connect, once after each round, and
// after a refused free-bet start, which shows the grant can no longer be used;
// the switch is a labelled, keyboard-operable control and its change is
// announced.

import { readFileSync } from "node:fs";

import type { FreeBetGrant, SessionRead } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { alertText, liveText } from "./fixtures/app.ts";
import { bookRead } from "./fixtures/autoplay-reads.ts";
import { type FakeSession, snapshotRead } from "./fixtures/fake-session.ts";
import { type Wired, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { amountText } from "./round-amounts.ts";

const m = messagesFor("en").messages;

const grant = (id: string, units: string, left: number): FreeBetGrant => ({
  grantId: `01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0${id}`,
  stake: {
    value: units,
    decimals: 2,
    unit: "EUR",
    formatted: `€0.${units}`,
  },
  usesRemaining: left,
  usesTotal: 5,
  expiresAt: "2026-12-01T00:00:00Z",
});
/** A start voided: the grant cannot be used (the Play API's 422). */
// A new object per answer: a free-bet start is marked by the problem's identity.
const failedPrecondition = (): SessionRead => ({
  kind: "problem",
  problem: {
    type: "about:blank",
    title: "Failed precondition",
    status: 422,
    code: "FAILED_PRECONDITION",
    retryable: false,
    requestId: "req_fake",
  },
});
const FIRST = grant("d", "20", 2);
const SECOND = grant("e", "50", 3);

const at = (
  grants: readonly (readonly FreeBetGrant[])[],
  name = "coinflip-idle",
  document?: Readonly<Record<string, unknown>>,
): Promise<Wired> =>
  wired(
    (fake: FakeSession) => {
      fake.reads.push(snapshotRead(name));
      fake.grantAnswers.push(...grants);
    },
    document === undefined ? {} : { document },
  );

const switchOf = (ui: Wired): HTMLButtonElement | null =>
  ui.host.querySelector<HTMLButtonElement>('[role="switch"]');
const selectOf = (ui: Wired): HTMLSelectElement | null =>
  ui.host.querySelector<HTMLSelectElement>(".se-freebet__select");
/** The select's option texts, and its value. */
const optionsOf = (ui: Wired): readonly (string | null)[] =>
  [...(selectOf(ui)?.options ?? [])].map(option => option.textContent);

/** The player chooses `grantId` in the select. */
const choose = (ui: Wired, grantId: string): void => {
  const select = selectOf(ui);
  if (select === null) throw new Error("no select");
  select.value = grantId;
  select.dispatchEvent(new Event("change"));
};

/** The text describing the autoplay segment. */
const describedText = (ui: Wired): string | null | undefined => {
  const id = ui.host
    .querySelector(".se-autoplay")
    ?.getAttribute("aria-describedby");
  return ui.host.querySelector(`#${id}`)?.textContent;
};

const stepper = (ui: Wired): Element | null =>
  ui.host.querySelector('[role="spinbutton"]');
const startButton = (ui: Wired): HTMLButtonElement | null =>
  ui.host.querySelector<HTMLButtonElement>('button[data-focus-key="start"]');

describe("the free-bet switch (W-74)", () => {
  it.each([
    ["no usable grant", [[]]],
    ["a failed read (the shell answers none)", [[]]],
  ])("shows nothing for %s, and the stepper stays", async (_name, grants) => {
    const ui = await at(grants);
    expect(switchOf(ui)).toBeNull();
    expect(selectOf(ui)).toBeNull();
    expect(stepper(ui)).not.toBeNull();
  });

  it("is a labelled switch, off at first, with no select for one grant", async () => {
    const ui = await at([[FIRST]]);
    const control = switchOf(ui);
    expect(control?.tagName).toBe("BUTTON");
    expect(control?.getAttribute("aria-checked")).toBe("false");
    expect(control?.textContent).toBe(m["freeBet.label"]);
    expect(selectOf(ui)).toBeNull();
    expect(stepper(ui)).not.toBeNull();
  });

  it("is a 2.75rem target like the bar's other controls", () => {
    const css = readFileSync(`${import.meta.dirname}/styles.css`, "utf8");
    expect(css).toMatch(
      /\.se-freebet__switch,\s*\.se-freebet__select \{[^}]*min-height: var\(--ds-control-h\);/u,
    );
  });

  it("on, fixes the bet to the stake, reads 'Free bet · n left', and starts with the grant", async () => {
    const ui = await at([[FIRST]]);
    switchOf(ui)?.click();
    expect(switchOf(ui)?.getAttribute("aria-checked")).toBe("true");
    expect(switchOf(ui)?.textContent).toBe("Free bet · 2 left");
    expect(stepper(ui)).toBeNull();
    expect(ui.host.querySelector(".se-bet--free")?.textContent).toContain(
      amountText(FIRST.stake),
    );
    startButton(ui)?.click();
    await ui.settle();
    expect(ui.fake.starts).toEqual([{ value: "20", unit: "EUR", decimals: 2 }]);
    expect(ui.fake.startGrants).toEqual([FIRST.grantId]);
  });

  it("off again, brings the stepper back and starts from the balance", async () => {
    const ui = await at([[FIRST]]);
    switchOf(ui)?.click();
    switchOf(ui)?.click();
    expect(stepper(ui)).not.toBeNull();
    startButton(ui)?.click();
    await ui.settle();
    expect(ui.fake.startGrants).toEqual([undefined]);
  });

  it("shows a select only with two or more grants, the first listed chosen", async () => {
    const ui = await at([[FIRST, SECOND]]);
    const select = selectOf(ui);
    expect(select?.getAttribute("aria-label")).toBe(m["freeBet.choose"]);
    expect(optionsOf(ui)).toEqual(["0.20 EUR · 2 left", "0.50 EUR · 3 left"]);
    expect(select?.value).toBe(FIRST.grantId);
  });

  it("a chosen grant changes the stake, the count, and the grant sent", async () => {
    const ui = await at([[FIRST, SECOND]]);
    switchOf(ui)?.click();
    choose(ui, SECOND.grantId);
    expect(switchOf(ui)?.textContent).toBe("Free bet · 3 left");
    expect(ui.host.querySelector(".se-bet--free")?.textContent).toContain(
      amountText(SECOND.stake),
    );
    startButton(ui)?.click();
    await ui.settle();
    expect(ui.fake.startGrants).toEqual([SECOND.grantId]);
    expect(ui.fake.starts[0]?.value).toBe("50");
  });

  it("turns the autoplay segment off while it is on (W-61)", async () => {
    // The Snapshot's policy turns autoplay on (W-61).
    const ui = await wired((fake: FakeSession) => {
      fake.reads.push(bookRead());
      fake.grantAnswers.push([FIRST]);
    });
    const segment = (): HTMLButtonElement | null =>
      ui.host.querySelector<HTMLButtonElement>(".se-autoplay");
    expect(segment()?.disabled).toBe(false);
    switchOf(ui)?.click();
    // Kept in the tab order, with its reason read, and it opens nothing.
    expect(segment()?.getAttribute("aria-disabled")).toBe("true");
    expect(describedText(ui)).toBe(m["autoplay.freeBet"]);
    segment()?.click();
    expect(ui.host.querySelector(".se-autoplay-panel")).toBeNull();
    switchOf(ui)?.click();
    expect(segment()?.disabled).toBe(false);
    expect(segment()?.hasAttribute("aria-describedby")).toBe(false);
  });

  it("is disabled while a start is in flight", async () => {
    const ui = await at([[FIRST, SECOND]]);
    ui.app.callInFlight(true);
    expect(switchOf(ui)?.disabled).toBe(true);
    expect(selectOf(ui)?.disabled).toBe(true);
    ui.app.callInFlight(false);
    expect(switchOf(ui)?.disabled).toBe(false);
  });

  it("announces on and off politely, and keeps the focus on the switch (W-45, W-46)", async () => {
    const ui = await at([[FIRST]]);
    switchOf(ui)?.focus();
    switchOf(ui)?.click();
    expect(liveText(ui.host)).toBe(m["freeBet.on"]);
    expect(document.activeElement).toBe(switchOf(ui));
    switchOf(ui)?.click();
    expect(liveText(ui.host)).toBe(m["freeBet.off"]);
    expect(document.activeElement).toBe(switchOf(ui));
  });
});

describe("the grants reads (W-74)", () => {
  it("reads once when the session is wired", async () => {
    const ui = await at([[FIRST]]);
    expect(ui.fake.grantReads()).toBe(1);
  });

  it("reads once after a round ends, however often the result is shown, and not on a poll", async () => {
    const ui = await at([[FIRST], [FIRST, SECOND]], "coinflip-active");
    expect(ui.fake.grantReads()).toBe(1);
    ui.fake.change(snapshotRead("coinflip-won-payout"));
    await ui.settle();
    expect(ui.fake.grantReads()).toBe(2);
    expect(selectOf(ui)).not.toBeNull();
    await ui.step(60_000);
    ui.fake.change(snapshotRead("coinflip-won-payout"));
    await ui.settle();
    expect(ui.fake.grantReads()).toBe(2);
  });

  it("does not read again for a round the page found already over", async () => {
    const ui = await at([[FIRST]], "coinflip-won-payout");
    await ui.step(60_000);
    expect(ui.fake.grantReads()).toBe(1);
  });

  it("keeps the chosen grant and the switch across a read that still lists it", async () => {
    const ui = await at(
      [
        [FIRST, SECOND],
        [SECOND, FIRST],
      ],
      "coinflip-idle",
    );
    switchOf(ui)?.click();
    ui.fake.change(snapshotRead("coinflip-won-payout"));
    await ui.settle();
    // FIRST is still listed (second in the list): still chosen and on.
    expect(switchOf(ui)?.getAttribute("aria-checked")).toBe("true");
    expect(switchOf(ui)?.textContent).toBe("Free bet · 2 left");
  });

  it("answers a refused free-bet start with the grant's words, reads again, and drops the gone grant", async () => {
    const ui = await at([[FIRST], []]);
    ui.fake.answerStart(failedPrecondition());
    switchOf(ui)?.click();
    startButton(ui)?.click();
    await ui.settle();
    expect(ui.fake.grantReads()).toBe(2);
    expect(alertText(ui.host)).toContain(m["freeBet.unusable"]);
    expect(switchOf(ui)).toBeNull();
    expect(stepper(ui)).not.toBeNull();
  });

  it("words a FAILED_PRECONDITION of a start paid from the balance as any other error", async () => {
    const ui = await at([[FIRST]]);
    ui.fake.answerStart(failedPrecondition());
    startButton(ui)?.click();
    await ui.settle();
    expect(alertText(ui.host)).not.toContain(m["freeBet.unusable"]);
    expect(ui.fake.grantReads()).toBe(1);
  });
});
