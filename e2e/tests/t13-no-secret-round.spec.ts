// T-13 over a played round (AC4, W-3, W-4, W-11, W-12, W-85): the session's key
// is the scripted one (the vectors' public action key, player-seed-play.ts),
// the commitment passes its check, the player's move is signed and sent, the
// result shows, and the page reloads. The scan treats the scripted key as the
// action key it is (every 32-byte draw is a secret): the recorded draws hold it,
// so the scan looks for it, and finds it, the launch code, and the play tokens
// in no channel it reads: a signed move carries a signature and the typed data,
// never the key, and the evidence the tab keeps is W-85's closed list.

import { expect, test } from "./harness/player-seed-play.ts";
import { checkMove, evidenceOf, toPlay } from "./harness/player-seed-ui.ts";
import { KEY_DRAW_BYTES } from "./harness/random-stub.ts";
import { callTails } from "./harness/round-play.ts";
import { storageViolation } from "./harness/storage-rule.ts";
import { coverHeading, statusHeading, TEXT } from "./harness/wrapper-page.ts";

test.describe("T-13: no secret, over a played round", () => {
  test("after a signed move, the result, and a reload", async ({
    page,
    fakePlayApi,
    engine,
    round,
    secretScan,
    randomDraws,
  }) => {
    await toPlay(page, fakePlayApi, secretScan);
    checkMove(fakePlayApi, engine, round);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    await randomDraws.settled();
    expect(
      randomDraws.draws().some(draw => draw.length === KEY_DRAW_BYTES),
    ).toBe(true);
    // The scan's secrets are the recorded draws, the key among them (a
    // boolean, never the key): the evidence the tab kept holds the round's
    // public values only, and each entry passes the storage rule.
    expect(await evidenceOf(page, round.roundId)).toMatchObject({
      kind: round.gameKind,
      secret: round.secret,
    });
    const entries = await page.evaluate(() =>
      Object.entries(sessionStorage).map(([key, value]) => `${key}=${value}`),
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(storageViolation("session-storage", entry)).toBeUndefined();
    }
    await page.reload();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    await secretScan.expectClean();
  });
});
