// The shared cases of `demoSigner` (ADR-021): optional, a non-zero address, in
// the Wrapper's validator and the page's alike, and never in an `earlierPins`
// entry. Run through both validators and the Pages tool by
// `tools/config-parity.test.ts` with the other shared documents (V-3, V-3b). A
// name starting "valid" is accepted by both.

import {
  type ConfigCase,
  configDocument,
  EARLIER_PAIR,
  OWN_ORIGIN,
} from "./config-documents.ts";

const DEMO = "0xDe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5A";

const withDemo = (demoSigner: unknown): Record<string, unknown> =>
  configDocument({ demoSigner });

export const DEMO_SIGNER_DOCUMENTS: readonly ConfigCase[] = (
  [
    ["valid, with a demoSigner", withDemo(DEMO)],
    ["demoSigner too short", withDemo("0x12")],
    ["demoSigner the zero address", withDemo(`0x${"0".repeat(40)}`)],
    ["demoSigner not text", withDemo(5)],
    ["demoSigner null", withDemo(null)],
  ] as const
).map(([name, document]) => ({ name, document, ownOrigin: OWN_ORIGIN }));

/** `earlierPins` values with a demo signer, for the page and the Pages tool. */
export const DEMO_SIGNER_EARLIER_PINS_CASES: readonly {
  readonly name: string;
  readonly earlierPins: unknown;
}[] = [
  {
    name: "a pair with a demoSigner",
    earlierPins: [{ ...EARLIER_PAIR, demoSigner: DEMO }],
  },
];
