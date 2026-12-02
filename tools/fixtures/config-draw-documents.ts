// The shared cases of the draw registry's domain (W-75, RFC-008):
// `drawRegistryDomain`, optional, under `registryDomain`'s rule, and in an
// `earlierPins` entry, run through both validators and the Pages tool by
// `tools/config-parity.test.ts` with the other shared documents (V-3, V-3b). A
// name starting "valid" is accepted by both.

import {
  type ConfigCase,
  configDocument,
  CURRENT_PAIR,
  EARLIER_PAIR,
  OWN_ORIGIN,
} from "./config-documents.ts";

/** A draw registry domain, on its own chain and contract. */
const DRAW = {
  chainId: 84532,
  verifyingContract: "0xc3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3",
};

const ZERO = `0x${"0".repeat(40)}`;

const withDraw = (drawRegistryDomain: unknown): Record<string, unknown> =>
  configDocument({ drawRegistryDomain });

export const DRAW_DOMAIN_DOCUMENTS: readonly ConfigCase[] = (
  [
    ["valid, with a drawRegistryDomain", withDraw(DRAW)],
    [
      "valid, a drawRegistryDomain chain id of 2^53 - 1",
      withDraw({ ...DRAW, chainId: 2 ** 53 - 1 }),
    ],
    ["drawRegistryDomain null", withDraw(null)],
    ["drawRegistryDomain without a contract", withDraw({ chainId: 84532 })],
    [
      "drawRegistryDomain the zero contract",
      withDraw({ ...DRAW, verifyingContract: ZERO }),
    ],
    ["drawRegistryDomain chain id 0", withDraw({ ...DRAW, chainId: 0 })],
    [
      "drawRegistryDomain chain id above 2^53 - 1",
      withDraw({ ...DRAW, chainId: 2 ** 53 }),
    ],
    [
      "drawRegistryDomain chain id as text",
      withDraw({ ...DRAW, chainId: "84532" }),
    ],
  ] as const
).map(([name, document]) => ({ name, document, ownOrigin: OWN_ORIGIN }));

/** `earlierPins` values with a draw domain, for the page and the Pages tool. */
export const DRAW_DOMAIN_EARLIER_PINS_CASES: readonly {
  readonly name: string;
  readonly earlierPins: unknown;
}[] = [
  {
    name: "valid, a pair with a draw domain",
    earlierPins: [{ ...EARLIER_PAIR, drawRegistryDomain: DRAW }],
  },
  {
    name: "valid, the current pair with a draw domain the document lacks",
    earlierPins: [{ ...CURRENT_PAIR, drawRegistryDomain: DRAW }],
  },
  {
    name: "a draw domain with another field",
    earlierPins: [
      { ...EARLIER_PAIR, drawRegistryDomain: { ...DRAW, name: "x" } },
    ],
  },
  {
    name: "the zero draw contract",
    earlierPins: [
      {
        ...EARLIER_PAIR,
        drawRegistryDomain: { ...DRAW, verifyingContract: ZERO },
      },
    ],
  },
  {
    name: "a repeated pair with a draw domain",
    earlierPins: [
      { ...EARLIER_PAIR, drawRegistryDomain: DRAW },
      { ...EARLIER_PAIR, drawRegistryDomain: DRAW },
    ],
  },
];
