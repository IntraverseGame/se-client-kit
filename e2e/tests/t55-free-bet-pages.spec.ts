// T-55 (W-74): a player with more grants than a page is offered all of them.
// The Wrapper's release bundle reads `listGrants` a page at a time against the
// fake Play API, which pages as the document says: the picker lists every
// grant, read in two requests, the second with the first's `nextPageToken`. A
// player whose second page fails is still offered the first page's grants.

import type { Page } from "@playwright/test";

import type { FakePlayApi } from "./harness/fake-play-types.ts";
import { manyGrants } from "./harness/free-bet-grants.ts";
import { expect, snapshotAnswer, test } from "./harness/round-play.ts";
import { launch, servedFor } from "./harness/wrapper-page.ts";

const GRANTS = manyGrants(130);

/** The `grantId`s the picker's select offers, in its order. */
const offered = (page: Page): Promise<readonly string[]> =>
  page
    .getByRole("combobox", { name: "Free bet to use" })
    .locator("option")
    .evaluateAll(options =>
      options.map(option => (option as HTMLOptionElement).value),
    );

const queries = (fake: FakePlayApi): readonly unknown[] =>
  servedFor(fake, "listGrants").map(entry => entry.query);

test.describe("T-55: a player with more grants than a page", () => {
  test("is offered every grant, read page by page", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("listGrants", { kind: "grants", grants: GRANTS });
    fakePlayApi.answerEvery("getSnapshot", snapshotAnswer("coinflip-idle"));
    await launch(page, fakePlayApi);
    await expect(
      page.getByRole("switch", { name: /^Free bet/u }),
    ).toBeVisible();
    expect(await offered(page)).toEqual(GRANTS.map(({ grantId }) => grantId));
    expect(queries(fakePlayApi)).toEqual([
      { pageSize: "100" },
      { pageSize: "100", pageToken: expect.any(String) },
    ]);
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });

  test("keeps the first page's grants when the second page fails", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answer(
      "listGrants",
      { kind: "grants", grants: GRANTS },
      { kind: "own-problem", code: "INTERNAL", status: 500 },
    );
    fakePlayApi.answerEvery("getSnapshot", snapshotAnswer("coinflip-idle"));
    await launch(page, fakePlayApi);
    await expect(
      page.getByRole("switch", { name: /^Free bet/u }),
    ).toBeVisible();
    expect(await offered(page)).toEqual(
      GRANTS.slice(0, 100).map(({ grantId }) => grantId),
    );
    expect(servedFor(fakePlayApi, "listGrants")).toHaveLength(2);
    // The failed page is a document status (500), not an unscripted call.
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });
});
