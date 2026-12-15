// T-66 and T-68, the Wrapper's half (W-82, W-85 to W-90, W-98, W-99): the
// failed-round state and the operator's one message, the refused states, the
// verify link's evidence and the download, the round rules before the first
// bet, and the session-ended page's kept links. The session is a scripted
// stand-in (fixtures/fake-session.ts).

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  alertText,
  allText,
  buttonNamed,
  coverHeading,
  mount,
} from "./fixtures/app.ts";
import { openMenu } from "./fixtures/delegation-ui.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { round, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";
import { showOpening } from "./session-wiring.ts";

const m = messagesFor("en").messages;
const FRAGMENT = "se.evidence.v1.abc";

const seeded = (stage: "starting" | "started" | "refused", more = {}) => ({
  ruleSet: "player-seed" as const,
  kind: "config" as const,
  stage,
  revealChecked: false,
  ...more,
});

const launched = (prepare: Parameters<typeof wired>[0] = () => {}) =>
  wired(fake => {
    fake.reads.push(snapshotRead("coinflip-idle"));
    prepare(fake);
  });

const failedRound = (failure: object) =>
  round({
    verdict: "failed",
    failure: "player-seed",
    seededFailure: failure as never,
  } as never);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the failed-round state (W-88)", () => {
  it("says the round failed its check, with what refused it as data", async () => {
    const ui = await wired(fake => {
      fake.setRound(
        failedRound({ check: "reveal", reason: "secret-mismatch" }),
      );
      fake.reads.push(snapshotRead("coinflip-active"));
    });
    expect(coverHeading(ui.host)).toBe(m["state.roundFailed"]);
    expect(allText(ui.host)).toContain(
      `${m["state.failedBy"]} reveal: secret-mismatch`,
    );
    expect(allText(ui.host)).toContain(m["state.roundFailedDetail"]);
    // No claim about fairness, and the cover is the page's alert (W-46).
    expect(allText(ui.host)).not.toMatch(/fair/iu);
    expect(ui.host.querySelector("[role=alert] .se-heading")).not.toBeNull();
  });

  it("is no failed check when the store refused a write", async () => {
    const ui = await wired(fake => {
      fake.setRound(failedRound({ check: "evidence" }));
      fake.reads.push(snapshotRead("coinflip-active"));
    });
    expect(coverHeading(ui.host)).toBe(m["state.evidenceFailed"]);
    expect(allText(ui.host)).not.toContain(m["state.failedBy"]);
  });

  it("offers the verify link with the evidence in its fragment, and the download", async () => {
    const ui = await wired(fake => {
      fake.setRound(failedRound({ check: "receipt", result: 3 }));
      fake.reads.push(snapshotRead("coinflip-active"));
    });
    const id = String(ui.app.state().snapshot?.roundId);
    ui.app.evidence({ rounds: () => [id], fragment: () => FRAGMENT });
    const link = ui.host.querySelector<HTMLAnchorElement>(
      "a[data-focus-key=verify]",
    );
    expect(link?.getAttribute("href")).toBe(
      `https://verify.example/rounds/${id}#${FRAGMENT}`,
    );
    const saved: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (saved.push(blob), "blob:x"),
      revokeObjectURL: () => {},
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    buttonNamed(ui.host, m["action.downloadEvidence"])?.click();
    expect(click).toHaveBeenCalledOnce();
    expect(await saved[0]?.text()).toBe(FRAGMENT);
  });

  it("tells the operator once per event the shell reports, carrying nothing", async () => {
    const told = vi.fn<() => void>();
    const ui = await wired(
      fake => {
        fake.reads.push(snapshotRead("coinflip-idle"));
      },
      { roundFailed: told },
    );
    ui.fake.roundFailed({
      roundId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d",
      failure: { check: "evidence" },
    });
    expect(told).toHaveBeenCalledOnce();
    expect(told).toHaveBeenCalledWith();
  });
});

describe("a late start and a reload (W-86, W-99)", () => {
  it("says the round is cancelled and the stake returned, on a signed late receipt (RFC-011 decision 21)", async () => {
    const ui = await wired(fake => {
      fake.setRound(
        round({
          seeded: seeded("refused", {
            refusal: "late",
            receipt: { result: 2, receivedAt: 1 },
          }),
        } as never),
      );
      fake.reads.push(snapshotRead("coinflip-active"));
    });
    expect(allText(ui.host)).toContain(m["round.refusedLate"]);
  });

  it("says a reload abandons a config round whose start has no receipt", async () => {
    const ui = await wired(fake => {
      fake.setRound(round({ seeded: seeded("starting") } as never));
      fake.reads.push(snapshotRead("coinflip-active"));
    });
    expect(allText(ui.host)).toContain(m["detail.reloadAbandons"]);
  });

  it("states the round rules in the menu before the first bet", async () => {
    const ui = await launched();
    const panel = openMenu(ui.host);
    for (const key of [
      "rules.start",
      "rules.reload",
      "rules.paying",
    ] as const) {
      expect(panel.textContent).toContain(m[key]);
    }
    expect(panel.textContent).not.toMatch(/backend|document/iu);
  });
});

describe("a bet the shell refused (W-82, W-85, W-88)", () => {
  it.each([
    ["evidence-full", m["error.evidenceFull"]],
    ["old-rule-refused", m["error.oldRuleRefused"]],
    ["round-failed", m["error.roundFailed"]],
  ])("%s has its own words", async (reason, words) => {
    const ui = await launched(fake => {
      fake.answerStart({ kind: "refused", reason } as never);
    });
    buttonNamed(ui.host, m["action.placeBet"])?.click();
    await ui.settle();
    expect(alertText(ui.host)).toContain(words);
  });
});

describe("a bet the engine answered with a problem (W-99)", () => {
  it.each([
    ["PREVIOUS_ROUND_SETTLING", m["error.PREVIOUS_ROUND_SETTLING"]],
    ["RECORDS_BEHIND", m["error.RECORDS_BEHIND"]],
  ])("%s has its own words", async (code, words) => {
    const ui = await launched(fake => {
      fake.answerStart({
        kind: "problem",
        problem: { code, retryable: true },
      } as never);
    });
    buttonNamed(ui.host, m["action.placeBet"])?.click();
    await ui.settle();
    expect(alertText(ui.host)).toContain(words);
  });
});

describe("the session-ended page (W-89)", () => {
  it("lists each kept round with its verify link and download", () => {
    const bare = mount();
    const ids = ["round-a", "round-b"];
    bare.app.evidence({ rounds: () => ids, fragment: () => FRAGMENT });
    showOpening(bare.app, { kind: "no-launch-code" });
    expect(allText(bare.host)).toContain(m["state.kept"]);
    const links = [...bare.host.querySelectorAll("a[data-focus-key=verify]")];
    expect(links.map(link => link.getAttribute("href"))).toEqual(
      ids.map(id => `https://verify.example/rounds/${id}#${FRAGMENT}`),
    );
    // On the card, under its heading; the bar keeps only the menu.
    expect(bare.host.querySelectorAll(".se-cover .se-kept h2")).toHaveLength(1);
    expect(
      bare.host.querySelectorAll(".se-cover .se-kept ul > li"),
    ).toHaveLength(2);
    expect(bare.host.querySelector(".se-bar .se-kept")).toBeNull();
    // After the card's message, outside its alert region (W-57).
    expect(
      bare.host.querySelector(".se-kept")?.closest('[role="alert"]'),
    ).toBeNull();
    expect(
      bare.host.querySelector('.se-cover [role="alert"] h1'),
    ).not.toBeNull();
    expect(
      bare.host.querySelector(".se-bar .se-round")?.childElementCount,
    ).toBe(0);
    expect(
      [...bare.host.querySelectorAll("button")].filter(
        button => button.textContent === m["action.downloadEvidence"],
      ),
    ).toHaveLength(2);
  });
});

describe("a resend's receipt refreshes the kept link (W-89, W-98)", () => {
  it("changes the href and the download when fragment() changes between calls", () => {
    const bare = mount();
    let fragment = "se.evidence.v1.before";
    const view = { rounds: () => ["round-a"], fragment: () => fragment };
    bare.app.evidence(view);
    showOpening(bare.app, { kind: "no-launch-code" });
    const href = () =>
      bare.host.querySelector("a[data-focus-key=verify]")?.getAttribute("href");
    expect(href()).toContain("#se.evidence.v1.before");
    fragment = "se.evidence.v1.after";
    bare.app.evidence(view);
    expect(href()).toContain("#se.evidence.v1.after");
  });
});

const popover = async (seededState: object) => {
  const ui = await wired(fake => {
    fake.setRound(round({ seeded: seededState } as never));
    fake.reads.push(snapshotRead("coinflip-active"));
  });
  ui.host.querySelector<HTMLButtonElement>(".se-chip")?.click();
  return ui.host.querySelector(".se-chip-anchor .se-popover")?.textContent;
};

describe("the receipt of a player-seed round (W-84 to W-87)", () => {
  it("lists the seeded checks with their outcomes and no chain item", async () => {
    const text = await popover(
      seeded("started", {
        receipt: { result: 1, receivedAt: 1 },
        revealChecked: true,
      }),
    );
    for (const key of [
      "pop.seedCommitment",
      "pop.seedStart",
      "pop.seedReceipt",
      "pop.seedSecret",
      "pop.seedRound",
    ] as const) {
      expect(text).toContain(`${m[key]} (${m["pop.passed"]})`);
    }
    expect(text).not.toMatch(/chain|pinned/iu);
  });

  it("marks the checks not yet run as being checked", async () => {
    const text = await popover(seeded("starting"));
    expect(text).toContain(`${m["pop.seedCommitment"]} (${m["pop.passed"]})`);
    expect(text).toContain(`${m["pop.seedSecret"]} (${m["pop.pending"]})`);
  });
});
