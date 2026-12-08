// The scan's storage rule (T-13, T-56; W-85), directly (harness/storage-rule.ts):
// the evidence store's two kinds of key with a value of the closed list pass;
// any other sessionStorage key, an evidence value with a member outside the
// list, a localStorage entry, a cookie, and any entry in IndexedDB, Cache
// Storage, the origin private file system, or a service-worker registration
// fail; and a token in an allowed key or value is still found by the scan.

import { expect, test } from "./harness/fixtures.ts";
import { openLeakyPage, repeatingFindings } from "./harness/leaky-page.ts";
import { PAGES_ORIGIN } from "./harness/origins.ts";
import type { ScanChannel } from "./harness/secret-scan.ts";
import { storageViolation } from "./harness/storage-rule.ts";

test.use({ playApiBaseUrl: `${PAGES_ORIGIN}/play/v1` });

const ROUND = "0192f0c4-a1b2-7c3d-8e9f-00112233aabb";

test.describe("the storage rule", () => {
  test("allows the evidence keys with a closed-list value", () => {
    expect(
      storageViolation(
        "session-storage",
        `se.evidence.v1.${ROUND}={"roundId":"${ROUND}","kind":"config","fresh":"0x01","typed":"","secret":"0x02"}`,
      ),
    ).toBeUndefined();
    expect(
      storageViolation("session-storage", `se.evidence.index.v1=["${ROUND}"]`),
    ).toBeUndefined();
    expect(storageViolation("cookie", "")).toBeUndefined();
  });

  for (const text of [
    "t=anything",
    `se.evidence.v2.${ROUND}={}`,
    `se.evidence.v1.${ROUND}={"roundId":"${ROUND}","token":"x"}`,
    `se.evidence.v1.${ROUND}=not json`,
    `se.evidence.v1.${ROUND}=["a"]`,
    `se.evidence.index.v1={"a":1}`,
  ]) {
    test(`refuses the sessionStorage entry ${text}`, () => {
      expect(storageViolation("session-storage", text)).toBeDefined();
    });
  }

  for (const channel of [
    "local-storage",
    "indexeddb",
    "cache-storage",
    "origin-private-file-system",
    "service-worker",
  ] as const satisfies readonly ScanChannel[]) {
    test(`refuses any entry in ${channel}`, () => {
      expect(storageViolation(channel, "anything")).toBeDefined();
    });
  }

  test("refuses a cookie", () => {
    expect(storageViolation("cookie", "t=1")).toBeDefined();
  });

  for (const leak of ["evidence-key", "evidence-value"] as const) {
    test(`still finds a token in an evidence ${leak.slice(9)}`, async ({
      page,
      fakePlayApi,
      randomDraws,
      secretScan,
    }) => {
      await openLeakyPage(page, fakePlayApi, secretScan, leak, "token");
      const findings = await secretScan.findings();
      expect(findings).toContainEqual(
        expect.objectContaining({
          channel: "session-storage",
          secret: "play token 0",
        }),
      );
      expect(repeatingFindings(findings, fakePlayApi, randomDraws)).toEqual([]);
    });
  }
});
