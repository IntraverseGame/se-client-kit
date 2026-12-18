// The shared cases of the game SDK version gate's policy (W-110, ADR-026):
// `gameSdk`, optional, its emergency switch `gameSdkDenyOrigins` (S1),
// optional, and of the steps autoplay rollout guard,
// `stepsAutoplay`, optional, run through both validators by
// `tools/config-parity.test.ts` with the other shared documents (V-3). A name
// starting "valid" is accepted by both.

import {
  type ConfigCase,
  configDocument,
  OWN_ORIGIN,
} from "./config-documents.ts";

const SDK = "@intraverse/se-client-game-sdk-ts";
const RANGE = [{ from: "1.0.0", below: "1.2.0" }];

const withSdk = (gameSdk: unknown): Record<string, unknown> =>
  configDocument({ gameSdk });

const withDeny = (gameSdkDenyOrigins: unknown): Record<string, unknown> =>
  configDocument({ gameSdkDenyOrigins });

export const GAME_SDK_DOCUMENTS: readonly ConfigCase[] = (
  [
    ["valid, an empty gameSdk", withSdk({})],
    ["valid, a minimum", withSdk({ [SDK]: { minimum: "1.4.3" } })],
    [
      "valid, a floor per major",
      withSdk({ [SDK]: { minimum: { "1": "1.4.3", "2": "2.0.0-rc.1" } } }),
    ],
    [
      "valid, blocked and deprecated with advisories",
      withSdk({
        [SDK]: {
          blocked: [
            { range: [{ below: "0.9.0" }] },
            { range: RANGE, advisory: "GHSA-2c2c-3f3f-4g4g" },
          ],
          deprecated: [
            {
              range: [{ from: "1.2.0", below: "1.3.0" }],
              requiredFrom: "2027-02-28",
              advisory: "/docs/game-sdk/security/1-2",
            },
          ],
        },
      }),
    ],
    [
      "valid, a deny-list of game origins beside a policy (S1)",
      configDocument({
        gameSdk: { [SDK]: { minimum: "1.0.0" } },
        gameSdkDenyOrigins: ["https://game.example", "https://other.example"],
      }),
    ],
    ["valid, a deny-list with no policy", withDeny(["https://game.example"])],
    ["valid, an empty deny-list", withDeny([])],
    // The old place, inside `gameSdk`, is an SDK name with no valid entry.
    [
      "gameSdk with a denyOrigins key",
      withSdk({ denyOrigins: ["https://game.example"] }),
    ],
    ["valid, stepsAutoplay on", configDocument({ stepsAutoplay: true })],
    ["valid, stepsAutoplay off", configDocument({ stepsAutoplay: false })],
    ["stepsAutoplay a string", configDocument({ stepsAutoplay: "true" })],
    ["stepsAutoplay null", configDocument({ stepsAutoplay: null })],
    ["gameSdkDenyOrigins not a list", withDeny("https://game.example")],
    ["gameSdkDenyOrigins null", withDeny(null)],
    [
      "gameSdkDenyOrigins a URL with a path",
      withDeny(["https://game.example/play"]),
    ],
    ["gameSdkDenyOrigins plain http", withDeny(["http://game.example"])],
    [
      "gameSdkDenyOrigins twice the same",
      withDeny(["https://a.example", "https://a.example"]),
    ],
    ["gameSdkDenyOrigins a number", withDeny([1])],
    ["gameSdk null", withSdk(null)],
    ["gameSdk a list", withSdk([])],
    ["gameSdk an empty name", withSdk({ "": {} })],
    ["gameSdk a name over 64", withSdk({ ["x".repeat(65)]: {} })],
    ["gameSdk an unknown key", withSdk({ [SDK]: { latest: "1.0.0" } })],
    ["gameSdk a minimum not semver", withSdk({ [SDK]: { minimum: "1.4" } })],
    [
      "gameSdk a floor of another major",
      withSdk({ [SDK]: { minimum: { "1": "2.0.0" } } }),
    ],
    [
      "gameSdk a major with a leading zero",
      withSdk({ [SDK]: { minimum: { "01": "1.0.0" } } }),
    ],
    [
      "gameSdk an empty range",
      withSdk({ [SDK]: { blocked: [{ range: [] }] } }),
    ],
    [
      "gameSdk a bound without below",
      withSdk({ [SDK]: { blocked: [{ range: [{ from: "1.0.0" }] }] } }),
    ],
    [
      "gameSdk free text as advisory",
      withSdk({
        [SDK]: { blocked: [{ range: RANGE, advisory: "update now" }] },
      }),
    ],
    [
      "gameSdk deprecated without requiredFrom",
      withSdk({ [SDK]: { deprecated: [{ range: RANGE }] } }),
    ],
    [
      "gameSdk deprecated with an impossible date",
      withSdk({
        [SDK]: { deprecated: [{ range: RANGE, requiredFrom: "2027-02-30" }] },
      }),
    ],
  ] as const
).map(([name, document]) => ({ name, document, ownOrigin: OWN_ORIGIN }));
