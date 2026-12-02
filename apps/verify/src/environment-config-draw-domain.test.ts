// W-75: `drawRegistryDomain` in the page's validator, optional, under the rule
// of `registryDomain`; and in `earlierPins` (V-3b), part of what makes two pairs
// the same. No check reads it yet. An issue names a field, never a value.

import { describe, expect, it } from "vitest";

import {
  accepted,
  environmentDocument,
  issues,
} from "./fixtures/environment.ts";

const DRAW = {
  chainId: 84532,
  verifyingContract: "0xC3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3C3",
};

const PAIR = {
  registryDomain: {
    chainId: 127,
    verifyingContract: "0xc4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4",
  },
  runtimeSigner: "0x4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f",
};

describe("drawRegistryDomain (W-75)", () => {
  it("is absent from the config when the document has none", () => {
    expect(accepted(environmentDocument())).not.toHaveProperty(
      "drawRegistryDomain",
    );
  });

  it("exposes it typed, its address lowercase", () => {
    expect(
      accepted(environmentDocument({ drawRegistryDomain: DRAW }))
        .drawRegistryDomain,
    ).toEqual({
      chainId: 84532n,
      verifyingContract: DRAW.verifyingContract.toLowerCase(),
    });
  });

  it.each<[string, unknown]>([
    ["null", null],
    [
      "the zero contract",
      { ...DRAW, verifyingContract: `0x${"0".repeat(40)}` },
    ],
    ["chain id 0", { ...DRAW, chainId: 0 }],
    ["chain id above 2^53 - 1", { ...DRAW, chainId: 2 ** 53 }],
  ])("refuses %s at the field", (_, value) => {
    expect(issues(environmentDocument({ drawRegistryDomain: value }))).toEqual([
      { code: "invalid-domain", field: "drawRegistryDomain" },
    ]);
  });

  it("reads an earlier pair's draw domain", () => {
    const config = accepted(
      environmentDocument({
        earlierPins: [PAIR, { ...PAIR, drawRegistryDomain: DRAW }],
      }),
    );
    expect(config.earlierPins.map(pair => pair.drawRegistryDomain)).toEqual([
      undefined,
      {
        chainId: 84532n,
        verifyingContract: DRAW.verifyingContract.toLowerCase(),
      },
    ]);
  });

  it("refuses an earlier entry equal to the current pair, its draw domain included", () => {
    const document = environmentDocument({ drawRegistryDomain: DRAW });
    const current = {
      registryDomain: document["registryDomain"],
      runtimeSigner: document["runtimeSigner"],
    };
    expect(
      issues({
        ...document,
        earlierPins: [
          { ...current, drawRegistryDomain: DRAW },
          current,
          { ...PAIR, drawRegistryDomain: DRAW },
          { ...PAIR, drawRegistryDomain: { ...DRAW, name: "x" } },
        ],
      }),
    ).toEqual([
      { code: "invalid-earlier-pins", field: "earlierPins.0" },
      {
        code: "invalid-earlier-pins",
        field: "earlierPins.3",
      },
    ]);
  });
});
