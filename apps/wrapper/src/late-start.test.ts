// RFC-011 decision 21 (decided 2026-12-14), W-86, on a page without overlap:
// after a start deadline with no receipt the round is read first. W-86's refund
// line shows only for a signed late receipt or a read that shows the round
// cancelled; a read that failed, or showed the round not over, with no receipt,
// shows decision 19's state ("Round over"), its round id and verify link, no
// amount, and the balance as updating. The session is a scripted stand-in.

import type {
  RoundState,
  SessionRead,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { allText, receiptRoundId, statusHeading } from "./fixtures/app.ts";
import { validSnapshot } from "./fixtures/fake-session.ts";
import { activeId, round, wired } from "./fixtures/wired.ts";
import { messagesFor } from "./messages.ts";

const m = messagesFor("en").messages;

/** A round of `kind` refused as late (W-86), with `more` of its seed state. */
const refused = (
  kind: "book" | "config",
  more: Partial<NonNullable<RoundState["seeded"]>> = {},
  state: Partial<RoundState> = {},
): RoundState =>
  round({
    seeded: {
      ruleSet: "player-seed",
      kind,
      stage: "refused",
      refusal: "late",
      revealChecked: false,
      ...more,
    },
    ...state,
  });

/** The read of the shown round at vector `name`'s Snapshot. */
const readOf = (name: string): SessionRead => ({
  kind: "snapshot",
  snapshot: { ...validSnapshot(name), roundId: activeId } as ValidSnapshotV2,
});

const balanceText = (host: HTMLElement): string =>
  host.querySelector(".se-balance")?.textContent ?? "";

const shown = async (state: RoundState, read: SessionRead) => {
  const ui = await wired(fake => {
    fake.setRound(state);
    fake.reads.push(read);
  });
  return ui.host;
};

describe("a start deadline with no receipt, without overlap (RFC-011 decision 21, W-86)", () => {
  it.each(["book", "config"] as const)(
    "%s: a signed late receipt claims the refund",
    async kind => {
      const host = await shown(
        refused(kind, { receipt: { result: 2, receivedAt: 1 } } as never),
        readOf("coinflip-active"),
      );
      expect(allText(host)).toContain(m["round.refusedLate"]);
    },
  );

  it('book: a deadline read that showed the session idle: "Round over", no refund claimed', async () => {
    // The shell ended the round with no result; its last copy stays shown.
    const host = await shown(
      refused("book", {}, { endedAtReceipt: true }),
      readOf("coinflip-starting"),
    );
    expect(statusHeading(host)).toBe(m["status.endedAtReceipt"]);
    expect(allText(host)).not.toContain(m["round.refusedLate"]);
  });

  it("config: a read that shows the round cancelled claims the refund", async () => {
    const host = await shown(
      refused("config", {}, { over: true }),
      readOf("coinflip-canceled"),
    );
    expect(statusHeading(host)).toBe(m["status.canceled"]);
    expect(allText(host)).toContain(m["round.refusedLate"]);
  });

  it.each([
    ["book", "a read that failed: the round's last copy", "coinflip-starting"],
    [
      "config",
      "a read that failed: the round's last copy",
      "coinflip-starting",
    ],
    ["book", "a read that shows it not over", "coinflip-active"],
    ["config", "a read that shows it not over", "coinflip-active"],
  ] as const)(
    '%s, %s: "Round over", no refund claimed, its verify link, the balance updating',
    async (kind, _, name) => {
      const host = await shown(
        refused(kind, {}, { endedAtReceipt: true }),
        readOf(name),
      );
      expect(statusHeading(host)).toBe(m["status.endedAtReceipt"]);
      expect(allText(host)).toContain(m["detail.endedAtReceipt"]);
      expect(allText(host)).not.toContain(m["round.refusedLate"]);
      expect(host.querySelector(".se-amount")).toBeNull();
      expect(balanceText(host)).toContain(m["label.balanceUpdating"]);
      expect(receiptRoundId(host)).toBe(activeId);
    },
  );

  it("with no receipt and no read that settles it, never claims the refund", async () => {
    const host = await shown(refused("config"), readOf("coinflip-active"));
    expect(allText(host)).not.toContain(m["round.refusedLate"]);
  });
});
