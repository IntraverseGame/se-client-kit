// W-75: the optional `drawRegistryDomain` in the shell's validator, under
// `registryDomain`'s rule: absent stays absent (no start is signed), a valid
// one is kept with its address lowercase, a malformed one refuses the document
// at its field.

import { describe, expect, it } from "vitest";

import {
  accepted,
  configDocument,
  issuesOf,
} from "./fixtures/session-config.ts";

const DRAW = {
  chainId: 84_532,
  verifyingContract: "0xC3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3C3",
};

describe("drawRegistryDomain (W-75)", () => {
  it("is absent when the document has none", () => {
    expect(accepted(configDocument())).not.toHaveProperty("drawRegistryDomain");
  });

  it("is kept typed, its address lowercase, up to 2^53 - 1", () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(
      accepted(
        configDocument({ drawRegistryDomain: { ...DRAW, chainId: max } }),
      ).drawRegistryDomain,
    ).toEqual({
      chainId: BigInt(max),
      verifyingContract: DRAW.verifyingContract.toLowerCase(),
    });
  });

  it.each([
    ["not an object", "84532"],
    ["a chain id of 0", { ...DRAW, chainId: 0 }],
    ["a chain id past 2^53 - 1", { ...DRAW, chainId: 2 ** 53 }],
    ["a chain id as text", { ...DRAW, chainId: "84532" }],
    ["the zero address", { ...DRAW, verifyingContract: `0x${"0".repeat(40)}` }],
    ["a short address", { ...DRAW, verifyingContract: "0xc3c3" }],
    ["null", null],
  ])("refuses %s at its field", (_, value) => {
    expect(issuesOf(configDocument({ drawRegistryDomain: value }))).toEqual([
      { code: "invalid-domain", field: "drawRegistryDomain" },
    ]);
  });
});
