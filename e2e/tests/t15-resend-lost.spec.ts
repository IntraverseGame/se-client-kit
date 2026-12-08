// T-15, the resend of a move lost offline (AC5, W-16, W-43). The player's move
// is signed and sent while the browser is offline: every attempt (the
// transport's retries) fails, so the send is lost. When the connection returns,
// the Snapshot is read first, and that read decides (W-16's one resend):
//
// - it shows the move not applied (the round still `active`, at the step before
//   the move: the engine's own read): the shell sends the same signed
//   bytes with the same `idempotencyKey` once more, and only once, and its
//   answer (the round `won`) is what the Wrapper and the game show;
// - it shows the move applied (`won`): nothing is sent again;
// - the resend is lost too: nothing more is sent, so the move went out twice,
//   every attempt the one signed move, and the round shows the move not
//   confirmed.
//
// What the page sent is read from the harness's `sent`, which sees every
// attempt in every project; the fake's own records agree where its route sees
// an offline request (Chromium and WebKit, not Playwright's Firefox:
// `OFFLINE_ROUTED`, network.spec.ts). The fake refuses, as an unexpected call
// that fails the test, any move after the read that is not the first
// attempt's body field for field, and any move it was not scripted to take.
//
// The not-confirmed state itself (its texts, "check again" and the background
// read sending no move, its audit) is t15-unconfirmed.spec.ts. The player's own
// resend sharing the one resend is the shell's unit test
// (round-resend-lost.test.ts): the Wrapper calls no `resend`. Every other
// state shown passes the accessibility audit here. The Wrapper's timers (the
// transport's retries) run on the page's clock.

import { auditAccessibility } from "./harness/accessibility.ts";
import {
  keyOf,
  loseMoveOffline,
  movesSent,
  noMove,
  routedMoves,
  sameMoveAs,
  servedSince,
} from "./harness/lost-move.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { seededDocument } from "./harness/player-seed-ui.ts";
import { advanceUntil, gameFrame } from "./harness/round-play.ts";
import {
  servedFor,
  statusHeading,
  alertPanel,
  TEXT,
} from "./harness/wrapper-page.ts";

test.describe("T-15: the resend of a move lost offline (W-16)", () => {
  test("the read shows the move not applied: the same signed move is sent once more", async ({
    page,
    fakePlayApi,
    engine,
    round,
    network,
    browserName,
  }) => {
    const attempts = await loseMoveOffline(
      page,
      fakePlayApi,
      round,
      network,
      browserName,
    );
    const [first] = attempts;
    // The read is the engine's own (`active`, the round before the move). The resend is answered with the move applied; a third send would
    // be refused.
    fakePlayApi.answer("continueRound", {
      ...engine.continueRound,
      expect: sameMoveAs(first),
    });
    fakePlayApi.answerEvery("continueRound", {
      ...engine.continueRound,
      expect: noMove("a third send of the move"),
    });
    const before = fakePlayApi.served.length;
    await network.goOnline();
    await advanceUntil(page, movesSent(network, attempts.length + 1));
    const sent = network.sent("continueRound");
    expect(sent).toHaveLength(attempts.length + 1);
    const resend = sent.at(-1);
    // The same signed bytes, signature, round, and idempotency key.
    expect(resend).toEqual(first);
    expect(keyOf(resend)).toBe(keyOf(first));
    // The resend's answer is what the Wrapper and the game show.
    await advanceUntil(
      page,
      async () => (await statusHeading(page).textContent()) === TEXT.won,
    );
    await expect(gameFrame(page).locator("#rg-heading")).toHaveText(TEXT.won);
    // The fake's record, read only now: it records a call before it answers
    // it, and "You won" is the resend's answer, so the record is complete
    // (the page's `sent` sees a request before the fake's route records it).
    // The Snapshot is read before the move is sent again, and the move is sent
    // once. Only reads come before the resend, at least one: the shell resends
    // only from a read it validated (W-16), and a read can come twice, when
    // the browser is online again a moment before the fake is restored
    // (`goOnline`), so the fake fails the first and the transport repeats it
    // (W-43; seen in WebKit on CI). The resend is the last call: its answer
    // ends the round.
    // The grants read after the round ended (W-74) is not a move.
    const since = servedSince(fakePlayApi, before).filter(
      id => id !== "listGrants",
    );
    const resendAt = since.indexOf("continueRound");
    expect(resendAt).toBeGreaterThan(0);
    expect(since.slice(0, resendAt).every(id => id === "getSnapshot")).toBe(
      true,
    );
    expect(since.filter(id => id === "continueRound")).toHaveLength(1);
    expect(resendAt).toBe(since.length - 1);
    // Every move the fake saw is the one signed move.
    await expect
      .poll(() => servedFor(fakePlayApi, "continueRound").length)
      .toBe(routedMoves(browserName, attempts.length, 1));
    for (const call of servedFor(fakePlayApi, "continueRound")) {
      expect(call.body).toEqual(first);
    }
    // Only once: more time on the clock sends nothing more.
    await page.clock.runFor(30_000);
    expect(network.sent("continueRound")).toHaveLength(attempts.length + 1);
    await expect(alertPanel(page)).not.toContainText(TEXT.connection);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("the read shows the move applied: nothing is resent", async ({
    page,
    fakePlayApi,
    engine,
    round,
    network,
    browserName,
  }) => {
    const attempts = await loseMoveOffline(
      page,
      fakePlayApi,
      round,
      network,
      browserName,
    );
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot-document",
      document: seededDocument(round, "won", engine.version() + 1),
    });
    fakePlayApi.answerEvery("continueRound", {
      ...engine.continueRound,
      expect: noMove("a resend after a read that shows the move applied"),
    });
    const before = fakePlayApi.served.length;
    await network.goOnline();
    await advanceUntil(
      page,
      async () => (await statusHeading(page).textContent()) === TEXT.won,
    );
    expect(servedSince(fakePlayApi, before)[0]).toBe("getSnapshot");
    await page.clock.runFor(30_000);
    expect(servedSince(fakePlayApi, before)).not.toContain("continueRound");
    expect(network.sent("continueRound")).toHaveLength(attempts.length);
    await expect(alertPanel(page)).not.toContainText(TEXT.connection);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("the resend is lost too: the move is sent twice, never a third time", async ({
    page,
    fakePlayApi,
    round,
    network,
    browserName,
  }) => {
    const attempts = await loseMoveOffline(
      page,
      fakePlayApi,
      round,
      network,
      browserName,
    );
    const [first] = attempts;
    // Every attempt of the resend gets no answer either.
    fakePlayApi.answerEvery("continueRound", {
      kind: "network-failure",
      expect: sameMoveAs(first),
    });
    const before = fakePlayApi.served.length;
    await network.goOnline();
    // The resend is one send: its attempts are the transport's, as many as the
    // first send's, each the same signed move.
    await advanceUntil(page, movesSent(network, 2 * attempts.length));
    expect(servedSince(fakePlayApi, before)[0]).toBe("getSnapshot");
    await page.clock.runFor(30_000);
    const sent = network.sent("continueRound");
    expect(sent).toHaveLength(2 * attempts.length);
    for (const move of sent) expect(move).toEqual(first);
    // The state the move is left in (audited in t15-unconfirmed.spec.ts). It
    // shows once the resend's last attempt failed, which the fake records
    // before it fails it, so the fake's record is complete only from here.
    await expect(statusHeading(page)).toHaveText(TEXT.moveUnconfirmed);
    await expect
      .poll(() => servedFor(fakePlayApi, "continueRound").length)
      .toBe(routedMoves(browserName, attempts.length, attempts.length));
    for (const call of servedFor(fakePlayApi, "continueRound")) {
      expect(call.body).toEqual(first);
    }
  });
});
