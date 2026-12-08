// T-69, `refuseOldRuleStarts` (RFC-009, W-97) in the release bundle: with the
// environment document's flag on, a `block` start answer (the old rule set, the
// round the vendored `coinflip` vectors give) is refused with "This game is not
// available right now.", nothing is signed or sent for it, and the round is
// left to the engine's deadline; with it off (the default, and spelt out), the
// same round is played as before. The `block` case is also T-8's, T-39 to
// T-42's, and T-61's (the amended specs run as they were, unamended, in the
// rest of this suite).

import { auditAccessibility } from "./harness/accessibility.ts";
import {
  roundEnvironmentConfig,
  serveEnvironmentConfig,
} from "./harness/environment-config.ts";
import {
  callTails,
  expect,
  scriptRound,
  test,
  toReady,
} from "./harness/round-play.ts";
import { pickCheck, ROUND_PINS } from "./harness/round-vector.ts";
import {
  launchAndStart,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const NOT_AVAILABLE = "This game is not available right now.";

test.describe("T-69: refuseOldRuleStarts", () => {
  test("on: a block start answer is refused, signs and sends nothing", async ({
    page,
    browserName,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    await serveEnvironmentConfig(context, {
      ...roundEnvironmentConfig(playApiBaseUrl, ROUND_PINS),
      refuseOldRuleStarts: true,
    });
    scriptRound(fakePlayApi);
    await launchAndStart(page, fakePlayApi);
    await expect(page.getByText(NOT_AVAILABLE)).toBeVisible();
    await expect(page.getByText(TEXT.active)).toHaveCount(0);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(0);
    expect(servedFor(fakePlayApi, "submitStart")).toHaveLength(0);
    // Firefox: the bet control was located by `getByRole` with a name, which
    // reads `ariaLabelledByElements` and then crashes axe's own read of it
    // (testing-and-ci.md, the accessibility audit); Chromium and WebKit audit.
    if (browserName !== "firefox") await auditAccessibility(page);
  });

  test("off, spelt out: the block round is played as before", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    await serveEnvironmentConfig(context, {
      ...roundEnvironmentConfig(playApiBaseUrl, ROUND_PINS),
      refuseOldRuleStarts: false,
    });
    await toReady(page, fakePlayApi);
    fakePlayApi.answer("continueRound", {
      kind: "snapshot",
      vector: "coinflip-won-payout",
      expect: pickCheck,
    });
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    await expect(page.getByText(NOT_AVAILABLE)).toHaveCount(0);
  });
});
