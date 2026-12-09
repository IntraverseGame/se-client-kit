// The shared cases of the Wrapper's optional `autoplay` field (RFC-005, W-61):
// its counts and interval, its `requireLossLimit`, and its rules per operator,
// run through both validators by `tools/config-parity.test.ts` with the other
// shared documents (V-3). A name starting "valid" is accepted by both.

import {
  type ConfigCase,
  configDocument,
  OWN_ORIGIN,
} from "./config-documents.ts";

const DOCUMENTS: readonly (readonly [string, unknown])[] = [
  [
    "valid, autoplay turned on",
    configDocument({
      autoplay: { counts: [10, 25, 50, 100], minIntervalMs: 2500 },
    }),
  ],
  [
    "valid, autoplay at its bounds",
    configDocument({
      autoplay: { counts: [1, 2, 3, 4, 5, 6, 7, 1000], minIntervalMs: 0 },
    }),
  ],
  [
    "valid, autoplay per operator, a loss limit required",
    configDocument({
      autoplay: {
        counts: [10],
        minIntervalMs: 2500,
        requireLossLimit: true,
        operators: {
          "https://operator.example": {
            counts: [5, 10],
            minIntervalMs: 5000,
            requireLossLimit: false,
          },
        },
      },
    }),
  ],
  [
    "valid, autoplay off for an operator",
    configDocument({
      autoplay: {
        counts: [10],
        minIntervalMs: 2500,
        operators: { "https://operator.example": false },
      },
    }),
  ],
  ...(
    [
      ["not an object", [10]],
      ["no counts", { minIntervalMs: 2500 }],
      ["an extra field", { counts: [10], minIntervalMs: 2500, turbo: true }],
      ["no count", { counts: [], minIntervalMs: 2500 }],
      [
        "nine counts",
        { counts: [1, 2, 3, 4, 5, 6, 7, 8, 9], minIntervalMs: 0 },
      ],
      ["a count of 0", { counts: [0, 10], minIntervalMs: 2500 }],
      ["a count over 1000", { counts: [1001], minIntervalMs: 2500 }],
      ["a fractional count", { counts: [2.5], minIntervalMs: 2500 }],
      ["a count as text", { counts: ["10"], minIntervalMs: 2500 }],
      ["counts not ascending", { counts: [25, 10], minIntervalMs: 2500 }],
      ["a repeated count", { counts: [10, 10], minIntervalMs: 2500 }],
      ["a negative interval", { counts: [10], minIntervalMs: -1 }],
      ["an interval over 600 000", { counts: [10], minIntervalMs: 600_001 }],
      ["a fractional interval", { counts: [10], minIntervalMs: 2.5 }],
      ["a null value", null],
      [
        "requireLossLimit not a boolean",
        { counts: [10], minIntervalMs: 2500, requireLossLimit: "yes" },
      ],
      [
        "an operator not in operatorOrigins",
        {
          counts: [10],
          minIntervalMs: 2500,
          operators: { "https://other.example": false },
        },
      ],
      [
        "an operator key that is not the serialized origin",
        {
          counts: [10],
          minIntervalMs: 2500,
          operators: { "https://operator.example/": false },
        },
      ],
      [
        "an operator turned on with true",
        {
          counts: [10],
          minIntervalMs: 2500,
          operators: { "https://operator.example": true },
        },
      ],
      [
        "an operator rule out of bounds",
        {
          counts: [10],
          minIntervalMs: 2500,
          operators: {
            "https://operator.example": { counts: [0], minIntervalMs: 0 },
          },
        },
      ],
      [
        "an operator rule with operators of its own",
        {
          counts: [10],
          minIntervalMs: 2500,
          operators: {
            "https://operator.example": {
              counts: [10],
              minIntervalMs: 0,
              operators: {},
            },
          },
        },
      ],
      [
        "operators not an object",
        { counts: [10], minIntervalMs: 2500, operators: [] },
      ],
    ] as const
  ).map(([name, autoplay]): readonly [string, unknown] => [
    `autoplay with ${name}`,
    configDocument({ autoplay }),
  ]),
];

/** The autoplay field's shared cases. */
export const AUTOPLAY_DOCUMENTS: readonly ConfigCase[] = DOCUMENTS.map(
  ([name, document]) => ({ name, document, ownOrigin: OWN_ORIGIN }),
);
