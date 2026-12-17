// The configuration's `gameSdk` (W-110, V-3): the verify page reads the same
// document as the Wrapper, so it accepts the same policy and refuses the same
// malformed one at the field, naming no SDK and no value. The page itself
// gates nothing.

import { describe, expect, it } from "vitest";

import { codes, environmentDocument, issues } from "./fixtures/environment.ts";

const SDK = "@intraverse/se-client-game-sdk-ts";
const RANGE = [{ from: "1.0.0", below: "1.2.0" }];
const document = (gameSdk: unknown) => environmentDocument({ gameSdk });

describe("gameSdk (W-110)", () => {
  it.each([
    ["absent", environmentDocument()],
    ["empty", document({})],
    [
      "a full policy",
      document({
        [SDK]: {
          minimum: { "1": "1.4.3" },
          blocked: [{ range: RANGE }],
          deprecated: [{ range: RANGE, requiredFrom: "2027-02-28" }],
        },
      }),
    ],
  ])("accepts it %s", (_name, value) => {
    expect(codes(value)).toEqual([]);
  });

  it.each([
    ["null", null],
    ["a minimum that is not semver", { [SDK]: { minimum: "1.4" } }],
    ["a floor of another major", { [SDK]: { minimum: { "1": "2.0.0" } } }],
    [
      "free text as an advisory",
      { [SDK]: { blocked: [{ range: RANGE, advisory: "update now" }] } },
    ],
    [
      "an impossible date",
      { [SDK]: { deprecated: [{ range: RANGE, requiredFrom: "2027-02-30" }] } },
    ],
  ])("refuses %s at the field only", (_name, value) => {
    expect(issues(document(value))).toEqual([
      { code: "invalid-game-sdk", field: "gameSdk" },
    ]);
  });
});
