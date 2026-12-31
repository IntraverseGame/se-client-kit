// T-67, a config round under `player-seed` (RFC-009, W-82 to W-88, W-98) in the
// release bundle, against the fake Play API's engine answering from the
// vendored `round-commitment/v1`, `player-start/v2`, and `round-seed` vectors
// (player-seed-round.ts says what that proves): the seed is made before the
// bet and only its hash is sent, the commitment passes W-84 before anything is
// signed, one start goes out with no `Authorization` and no cookie and is
// answered with the vendored receipt, the signer opens on the commitment's
// record hash and the answer's `seedHash`, the move ends the round, the
// revealed `s` passes the reveal check, the tab holds exactly the evidence keys,
// and the verify link carries the evidence in its fragment, which no request
// carries (W-98).

import { auditAccessibility } from "./harness/accessibility.ts";
import { recordMarks } from "./harness/play-marks.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import {
  collectUrls,
  evidenceOf,
  startCalls,
  storageKeys,
  toPlay,
} from "./harness/player-seed-ui.ts";
import { callTails } from "./harness/round-play.ts";
import {
  launch,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const FRAGMENT_PREFIX = "se.evidence.v1.";

test.describe("T-67: a config round under player-seed", () => {
  test("opens the board and takes the first pick while the read is held", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 100);
    const readsBefore = servedFor(fakePlayApi, "getSnapshot").length;
    fakePlayApi.answer("getSnapshot", { kind: "hang" });
    const marks = await recordMarks(page);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    expect(await marks()).toEqual([
      "se.play.press",
      "se.play.game",
      "se.play.bar",
    ]);
    await callTails(page);
    await expect
      .poll(() => servedFor(fakePlayApi, "continueRound").length)
      .toBe(1);
    expect(servedFor(fakePlayApi, "getSnapshot")).toHaveLength(readsBefore + 1);
  });

  test("is bet, checked, started, played, revealed, and kept as evidence", async ({
    page,
    context,
    fakePlayApi,
    engine,
    round,
    secretScan,
  }) => {
    const urls = collectUrls(context);
    await toPlay(page, fakePlayApi, secretScan);

    // W-83: the bet carries the seed's hash and nothing else of the seed.
    const [bet, ...moreBets] = engine.bets();
    expect(moreBets).toEqual([]);
    expect(bet).toMatchObject({ playerSeedHash: round.playerSeedHash });
    expect(JSON.stringify(bet)).not.toContain(round.fresh);

    // W-86: one start, after the bet, of the vendored commitment, the vendored
    // `fresh`, and no typed text, with nothing that authorizes or identifies.
    const starts = startCalls(fakePlayApi);
    expect(starts).toHaveLength(1);
    expect(fakePlayApi.served.map(call => call.operationId)).toEqual(
      expect.arrayContaining(["startRound", "submitPlayerStart"]),
    );
    const [start] = starts;
    expect(start).toMatchObject({
      method: "post",
      authorized: false,
      hasAuthorization: false,
      hasCookie: false,
    });
    expect(new URL(start?.url ?? "").pathname).toBe(
      `/play/v1/rounds/${round.roundId}/start`,
    );
    expect(start?.body).toMatchObject({
      commitment: round.commitmentDigest,
      fresh: round.fresh,
      typed: "0x",
    });
    const order = fakePlayApi.served.map(call => call.operationId);
    expect(order.indexOf("startRound")).toBeLessThan(
      order.indexOf("submitPlayerStart"),
    );

    // W-85: the tab holds the index and this round's record, nothing else.
    expect(await storageKeys(page)).toEqual([
      "se.evidence.index.v1",
      `se.evidence.v1.${round.roundId}`,
    ]);
    const before = await evidenceOf(page, round.roundId);
    expect(Object.keys(before ?? {}).toSorted()).toEqual([
      "commitment",
      "fresh",
      "kind",
      "receipt",
      "roundId",
      "start",
      "typed",
    ]);

    // The move ends the round; the reveal passes W-87 (a wrong one fails it).
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);
    const after = await evidenceOf(page, round.roundId);
    expect(after).toMatchObject({ secret: round.secret, kind: "config" });

    // W-98: the evidence is on the link, after the `#`, and in no request.
    await openReceipt(page);
    const link = page.getByRole("link", { name: "Verify this round" });
    const href = (await link.getAttribute("href")) ?? "";
    const [path = "", fragment = ""] = href.split("#");
    expect(path).toBe(`https://verify.e2e.test/rounds/${round.roundId}`);
    expect(fragment.startsWith(FRAGMENT_PREFIX)).toBe(true);
    const carried: unknown = JSON.parse(
      Buffer.from(fragment.slice(FRAGMENT_PREFIX.length), "base64url").toString(
        "utf8",
      ),
    );
    // The closed list (W-85, W-98): no token, key, or other member.
    expect(
      Object.keys(carried as object).every(key =>
        [
          "roundId",
          "fresh",
          "typed",
          "commitment",
          "start",
          "receipt",
          "secret",
        ].includes(key),
      ),
    ).toBe(true);
    expect(carried).toMatchObject({
      roundId: round.roundId,
      secret: round.secret,
    });
    for (const url of urls) {
      expect(url).not.toContain("se.evidence");
      expect(url).not.toContain("#");
    }
    for (const call of fakePlayApi.served) {
      expect(call.url).not.toContain(
        fragment.slice(FRAGMENT_PREFIX.length, 40),
      );
    }

    await auditAccessibility(page);
    await secretScan.expectClean();
  });
});
