// T-56b, the Wrapper's half (W-40a, #247; OQ-12 to OQ-15, OQ-17, OQ-18): the
// round the redeem answer named is a note at `idle`, worded from its status as
// of the launch and led by "As of launch", with the shortened round id, its
// copy control, and the verify page's link (W-39); a launch that names none
// shows none; it goes once a round of this page shows; the page writes no
// storage but the evidence store's named keys (W-85).

import {
  EVIDENCE_INDEX_KEY,
  EVIDENCE_KEY_PREFIX,
} from "@intraverse/se-client-shell";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  allText,
  buttonNamed,
  linkNamed,
  mount,
  statusHeading,
} from "./fixtures/app.ts";
import { type PreviousRound, snapshotRead } from "./fixtures/fake-session.ts";
import { snapshotVector, withFields } from "./fixtures/vectors.ts";
import { wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

const ROUND_ID = "01927c5e-3a4b-7c8d-9e0f-1a2b3c4d5e6f";
const payout = (value: string, formatted: string) => ({
  value,
  decimals: 2,
  unit: "EUR",
  formatted,
});

const earlier = (
  status: PreviousRound["status"],
  more: Partial<PreviousRound> = {},
): PreviousRound => ({ roundId: ROUND_ID, status, ...more });

/** The UI wired to a session whose redeem named `round`, on its `idle` read. */
const launched = (round?: PreviousRound) =>
  wired(fake => {
    fake.setPreviousRound(round);
    fake.reads.push(snapshotRead("coinflip-idle"));
  });

/** The earlier round's words: the note line's. */
const noteOf = (host: HTMLElement): string =>
  host.querySelector(".se-note")?.textContent ?? "";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("what the idle bar says of an earlier round (W-40a, OQ-13)", () => {
  it.each([
    ["starting", "starting"],
    ["active", "in play"],
    ["resolving", "resolving"],
  ] as const)(
    "a round %s at the launch says '%s', as of launch",
    async (status, word) => {
      const ui = await launched(earlier(status));
      expect(noteOf(ui.host)).toBe(
        `A round of yours was in progress when you left. As of launch: ${word}. Verify it here.`,
      );
    },
  );

  it.each([
    ["won", {}, ""],
    ["lost", {}, ""],
    ["won", { payout: payout("0", "€0.00") }, " Payout: 0.00 EUR"],
    ["lost", { payout: payout("0", "€0.00") }, " Payout: 0.00 EUR"],
    ["won", { payout: payout("194", "€1.94") }, " Payout: 1.94 EUR"],
    ["lost", { payout: payout("50", "€0.50") }, " Payout: 0.50 EUR"],
  ] as const)("a %s round with %j reads '%s'", async (status, more, words) => {
    const ui = await launched(earlier(status, more));
    expect(noteOf(ui.host)).toBe(
      `As of launch: a round of yours ended while you were away.${words}`,
    );
    expect(allText(ui.host)).not.toContain(m["status.won"]);
  });

  it("shows a payout in its own currency, as given", async () => {
    const ui = await launched(
      earlier("won", {
        payout: { ...payout("1500", "1,500 USDT"), unit: "USDT", decimals: 3 },
      }),
    );
    expect(noteOf(ui.host)).toContain("Payout: 1,500 USDT");
  });

  it("a canceled round says so and makes no claim about the bet", async () => {
    const ui = await launched(earlier("canceled"));
    expect(noteOf(ui.host)).toBe(m["earlier.canceled"]);
    expect(noteOf(ui.host)).not.toContain("bet");
  });

  it("the time limit adds its line when the round was canceled by it", async () => {
    const ui = await launched(earlier("canceled", { closeReason: "expired" }));
    expect(noteOf(ui.host)).toBe(
      `${m["earlier.canceled"]} ${m["detail.expired"]}`,
    );
  });

  it.each([
    ["won", {}, ""],
    ["lost", {}, ""],
    ["won", { payout: payout("194", "€1.94") }, " Payout: 1.94 EUR"],
    ["lost", { payout: payout("0", "€0.00") }, " Payout: 0.00 EUR"],
  ] as const)(
    "a %s round with %j closed by the time limit adds its line after '%s'",
    async (status, more, words) => {
      const ui = await launched(
        earlier(status, { ...more, closeReason: "expired" }),
      );
      expect(noteOf(ui.host)).toBe(
        `As of launch: a round of yours ended while you were away.${words} ${m["detail.expired"]}`,
      );
    },
  );

  it.each(["starting", "won", "lost", "canceled"] as const)(
    "keeps the idle heading and the next bet beside a %s round",
    async status => {
      const ui = await launched(earlier(status));
      expect(statusHeading(ui.host)).toBe(m["status.idle"]);
      expect(buttonNamed(ui.host, m["action.placeBet"])).toBeDefined();
    },
  );

  it("offers the id shortened, copies it in full, and links the verify page", async () => {
    const ui = await launched(
      earlier("won", { payout: payout("194", "€1.94") }),
    );
    const line = ui.host.querySelector(".se-round");
    expect(line?.querySelector(".se-round-id")?.getAttribute("title")).toBe(
      ROUND_ID,
    );
    expect(line?.textContent).toContain(ROUND_ID.slice(-8));
    // In the order the line shows them, so the tab order follows it (W-40a).
    expect(
      [
        ...ui.host.querySelectorAll<HTMLElement>(".se-round [data-focus-key]"),
      ].map(control => control.dataset["focusKey"]),
    ).toEqual(["copy-round-id", "verify"]);
    const link = linkNamed(ui.host, m["action.verify"]);
    expect(link?.getAttribute("href")).toBe(
      `https://verify.example/rounds/${ROUND_ID}`,
    );
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
    buttonNamed(ui.host, m["action.copyRoundId"])?.click();
    await ui.settle();
    expect(ui.copied).toEqual([ROUND_ID]);
  });

  it("is plain text: no alert, no live region, no focus moved", async () => {
    const ui = await launched(earlier("active"));
    expect(ui.host.querySelector('[role="alert"]:not(:empty)')).toBeNull();
    expect(
      ui.host.querySelector(".se-status [aria-live], .se-round [aria-live]"),
    ).toBeNull();
    expect(globalThis.document.activeElement).toBe(globalThis.document.body);
  });
});

describe("a launch that names no earlier round shows none (W-40a)", () => {
  it("has no note, no round line, and no verify link", async () => {
    const ui = await launched();
    expect(statusHeading(ui.host)).toBe(m["status.idle"]);
    expect(ui.host.querySelector(".se-note p")).toBeNull();
    expect(ui.host.querySelector(".se-round")?.textContent).toBe("");
    expect(linkNamed(ui.host, m["action.verify"])).toBeUndefined();
  });
});

describe("how long it stays (W-40a, W-40)", () => {
  const idle = snapshotVector("coinflip-idle");

  it("stays through later idle reads and a refused start", () => {
    const ui = mount();
    ui.app.earlierRound(earlier("active"));
    ui.app.accept({ kind: "snapshot", snapshot: idle }, "poll");
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: withFields(idle, { version: idle.version + 1 }),
      },
      "poll",
    );
    ui.app.accept(
      {
        kind: "problem",
        problem: {
          code: "INSUFFICIENT_FUNDS",
          retryable: false,
          requestId: "r",
        },
      },
      "player",
    );
    expect(noteOf(ui.host)).toContain("As of launch: in play");
    expect(ui.app.state().earlierRound?.roundId).toBe(ROUND_ID);
  });

  it("goes for good once a round of this page shows", () => {
    const ui = mount();
    ui.app.earlierRound(earlier("active"));
    ui.app.accept({ kind: "snapshot", snapshot: idle }, "poll");
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: withFields(snapshotVector("coinflip-starting"), {
          version: idle.version + 1,
        }),
      },
      "player",
    );
    expect(allText(ui.host)).not.toContain("As of launch");
    expect(ui.app.state().earlierRound).toBeUndefined();
    // A later `idle` read does not bring it back.
    ui.app.accept(
      {
        kind: "snapshot",
        snapshot: withFields(idle, { version: idle.version + 2 }),
      },
      "poll",
    );
    expect(allText(ui.host)).not.toContain("As of launch");
    expect(ui.host.querySelector(".se-round")?.textContent).toBe("");
  });
});

/** The keys the evidence store may write (W-85); any other key is a leak. */
const isEvidenceKey = (key: string): boolean =>
  key === EVIDENCE_INDEX_KEY || key.startsWith(EVIDENCE_KEY_PREFIX);

describe("nothing of it is stored or called (W-40a, W-3, W-85)", () => {
  it("writes no storage but the evidence store's keys, no cookie, and the session is only read", async () => {
    const local = vi.spyOn(Storage.prototype, "setItem");
    const cookie = vi.spyOn(globalThis.document, "cookie", "set");
    const ui = await launched(
      earlier("won", { payout: payout("194", "€1.94") }),
    );
    buttonNamed(ui.host, m["action.copyRoundId"])?.click();
    // The page's own writes: the evidence store's named keys at most, never a
    // key of any other name (a token or an action key has no place here).
    const keys = local.mock.calls.map(([key]) => key);
    expect(keys.filter(key => !isEvidenceKey(key))).toEqual([]);
    expect(cookie).not.toHaveBeenCalled();
    expect(globalThis.location.hash).toBe("");
    expect(ui.fake.starts).toEqual([]);
  });
});
