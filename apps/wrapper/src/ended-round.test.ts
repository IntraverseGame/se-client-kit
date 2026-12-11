// T-6 (component), W-39 and W-40: after a round ends (`won`, `lost`,
// `canceled`) the round id, a copy control, and the verify link are shown, the
// link opens with `noopener noreferrer`, and the next bet is offered beside
// them from that Snapshot's own `bet` (W-31: no separate "new round" step).
// They stay while later Snapshots arrive and through a refused start, and go
// once the round the player started from them shows. They are the round
// receipt's (W-59; decided by the human, 2026-11-13): its chip has a short
// label, its accessible name the full id, and its popover the full id, the copy
// control, and the verify link.

import { describe, expect, it } from "vitest";

import {
  buttonNamed,
  linkNamed,
  mount,
  openReceipt,
  receiptRoundId,
  statusHeading,
} from "./fixtures/app.ts";
import { snapshotVector, withFields } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { SnapshotInput } from "./round-input.ts";

const m = messagesFor("en").messages;

/** The full round id the receipt's popover names (W-39). */
const fullRoundId = receiptRoundId;

const rendered = (snapshot: SnapshotInput) => {
  const ui = mount();
  ui.app.accept({ kind: "snapshot", snapshot }, "poll");
  return ui;
};

/** `snapshot` rendered with the start intent wired; the starts it made. */
const startable = (snapshot: SnapshotInput) => {
  const ui = mount();
  const started: string[] = [];
  ui.app.connect({
    readSnapshot: () => Promise.resolve({ kind: "snapshot", snapshot }),
    intents: { start: bet => started.push(`${bet.value} ${bet.unit}`) },
  });
  ui.app.accept({ kind: "snapshot", snapshot }, "poll");
  return { ...ui, started };
};

describe("the round id and the verify link (W-39, W-40)", () => {
  it.each(["coinflip-won", "coinflip-lost", "coinflip-canceled"])(
    "%s shows the round id, a copy control, and the verify link",
    async name => {
      const snapshot = snapshotVector(name);
      const ui = rendered(snapshot);
      expect(fullRoundId(ui.host)).toBe(snapshot.roundId);
      // One click away: in the receipt's popover (W-39, 2026-11-13).
      const link = linkNamed(ui.host, m["action.verify"]);
      expect(link?.getAttribute("href")).toBe(
        `https://verify.example/rounds/${snapshot.roundId}`,
      );
      expect(link?.getAttribute("target")).toBe("_blank");
      expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
      buttonNamed(ui.host, m["action.copyRoundId"])?.click();
      await ui.settle();
      expect(ui.copied).toEqual([snapshot.roundId]);
    },
  );

  it("shows a label without the id on the receipt, names it in full, and copies it in full (W-57, W-59)", async () => {
    const snapshot = snapshotVector("coinflip-won");
    const roundId = String(snapshot.roundId);
    expect(roundId.length).toBeGreaterThan(8);
    const ui = rendered(snapshot);
    const chip = ui.host.querySelector(".se-receipt") as Element;
    expect(chip).not.toBeNull();
    expect(chip.textContent).toBe(m["receipt.fairness"]);
    expect(chip.textContent).not.toContain(roundId.slice(-8));
    // Read by an assistive technology: the full id, in the accessible name.
    expect(chip.getAttribute("aria-label")).toContain(roundId);
    // Its popover: the full id, monospace and selectable.
    openReceipt(ui.host);
    expect(
      ui.host.querySelector(".se-chip-anchor .se-receipt__id")?.textContent,
    ).toBe(roundId);
    // Copied: the full id.
    buttonNamed(ui.host, m["action.copyRoundId"])?.click();
    await ui.settle();
    expect(ui.copied).toEqual([roundId]);
  });

  it("says on the copy control whether the round id was copied (W-39)", async () => {
    const roundId = String(snapshotVector("coinflip-won").roundId);
    const ui = rendered(snapshotVector("coinflip-won"));
    openReceipt(ui.host);
    buttonNamed(ui.host, m["action.copyRoundId"])?.click();
    await ui.settle();
    const copied = buttonNamed(ui.host, m["notice.copied"]);
    expect(copied?.dataset["copied"]).toBe("yes");
    expect(copied?.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(ui.copied).toEqual([roundId]);
    // A refused write says so on the control, the id still shown to copy.
    ui.refuseCopy();
    copied?.click();
    await ui.settle();
    const refused = buttonNamed(ui.host, m["notice.notCopied"]);
    expect(refused).toBe(copied);
    expect(refused?.dataset["copied"]).toBe("no");
    expect(ui.copied).toEqual([roundId]);
    expect(fullRoundId(ui.host)).toBe(roundId);
  });

  it.each(["coinflip-idle", "coinflip-starting", "coinflip-active"])(
    "%s shows no round id panel before a round ended",
    name => {
      const ui = rendered(snapshotVector(name));
      openReceipt(ui.host);
      expect(ui.host.querySelector(".se-receipt__id")).toBeNull();
      expect(linkNamed(ui.host, m["action.verify"])).toBeUndefined();
      expect(buttonNamed(ui.host, m["action.copyRoundId"])).toBeUndefined();
    },
  );

  it("offers the next bet beside the result, from the ended round's Snapshot (W-31)", () => {
    // No stake is held here: a round without a payout of 0 words no verdict
    // (#246; W-31, changed by the human, 2026-12-09).
    const headings = {
      "coinflip-won": m["status.settled"],
      "coinflip-lost": m["status.settled"],
      "coinflip-canceled": m["status.canceled"],
    } as const;
    for (const [name, heading] of Object.entries(headings)) {
      const snapshot = snapshotVector(name);
      const ui = startable(snapshot);
      expect(statusHeading(ui.host)).toBe(heading);
      expect(fullRoundId(ui.host)).toBe(snapshot.roundId);
      expect(
        ui.host.querySelectorAll(".se-bet-slot .se-rail__mark"),
      ).toHaveLength(snapshot.bet.suggestedBets.length);
      expect(buttonNamed(ui.host, m["action.playAgain"])).toBeDefined();
    }
  });

  it("keeps them while later Snapshots arrive, until the player starts (W-40)", () => {
    const won = snapshotVector("coinflip-won");
    const ui = startable(won);
    // The read keeps showing the ended round, later with a newer balance.
    const reread = withFields(won, { version: won.version + 1 });
    ui.app.accept({ kind: "snapshot", snapshot: reread }, "poll");
    expect(statusHeading(ui.host)).toBe(m["status.settled"]);
    expect(fullRoundId(ui.host)).toBe(won.roundId);
    // A round that shows before the player starts does not replace them.
    const elsewhere = withFields(snapshotVector("coinflip-starting"), {
      version: won.version + 2,
      roundId: "01927c5e-8b3a-7f21-9c4d-000000000002",
    });
    ui.app.accept({ kind: "snapshot", snapshot: elsewhere }, "poll");
    expect(fullRoundId(ui.host)).toBe(won.roundId);
  });

  it("drops them once the round the player started shows, and not on a refused start", () => {
    const won = snapshotVector("coinflip-won");
    const ui = startable(won);
    buttonNamed(ui.host, m["action.playAgain"])?.click();
    expect(ui.started).toHaveLength(1);
    ui.app.accept(
      {
        kind: "problem",
        problem: { code: "INSUFFICIENT_FUNDS", retryable: false },
      },
      "player",
    );
    expect(fullRoundId(ui.host)).toBe(won.roundId);
    const next = withFields(snapshotVector("coinflip-starting"), {
      version: won.version + 1,
      roundId: "01927c5e-8b3a-7f21-9c4d-000000000002",
    });
    ui.app.accept({ kind: "snapshot", snapshot: next }, "player");
    expect(fullRoundId(ui.host)).toBeUndefined();
    expect(statusHeading(ui.host)).toBe(m["status.starting"]);
  });

  it("shows the new round's id once that round ends", () => {
    const won = snapshotVector("coinflip-won");
    const ui = startable(won);
    buttonNamed(ui.host, m["action.playAgain"])?.click();
    const roundId = "01927c5e-8b3a-7f21-9c4d-000000000003";
    const lost = withFields(snapshotVector("coinflip-lost"), {
      version: won.version + 3,
      roundId,
    });
    ui.app.accept({ kind: "snapshot", snapshot: lost }, "player");
    expect(fullRoundId(ui.host)).toBe(roundId);
  });
});

const describedBy = (host: HTMLElement): string[] =>
  (
    host
      .querySelector("#se-status-heading")
      ?.getAttribute("aria-describedby") ?? ""
  ).split(" ");

describe("the note line describes the status heading (W-57)", () => {
  it("names se-note as a token when the note has lines, and not when it has none", () => {
    // A canceled round's note: "Your bet was returned."
    const canceled = rendered(snapshotVector("coinflip-canceled"));
    expect(canceled.host.querySelector("#se-note")?.textContent).not.toBe("");
    expect(describedBy(canceled.host)).toContain("se-note");

    const idle = rendered(snapshotVector("coinflip-idle"));
    expect(idle.host.querySelector("#se-note")?.textContent).toBe("");
    expect(describedBy(idle.host)).not.toContain("se-note");
  });
});
