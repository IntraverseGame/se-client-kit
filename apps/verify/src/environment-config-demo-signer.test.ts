// ADR-021: `demoSigner` in the page's validator, optional, a non-zero address,
// and never a part of an `earlierPins` entry. An issue names a field only.

import { describe, expect, it } from "vitest";

import {
  accepted,
  environmentDocument,
  issues,
} from "./fixtures/environment.ts";
import { DEMO_CHAIN_ID, demoPins } from "./pin-pairs.ts";

const DEMO = "0xDe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5A";

describe("demoSigner (ADR-021)", () => {
  it("is absent from the config when the document has none", () => {
    expect(accepted(environmentDocument())).not.toHaveProperty("demoSigner");
  });

  it("is exposed lowercase", () => {
    expect(accepted(environmentDocument({ demoSigner: DEMO })).demoSigner).toBe(
      DEMO.toLowerCase(),
    );
  });

  it.each<[string, unknown]>([
    ["short", "0x12"],
    ["the zero address", `0x${"0".repeat(40)}`],
    ["a number", 5],
    ["null", null],
  ])("refuses one that is %s, naming the field only", (_, value) => {
    expect(issues(environmentDocument({ demoSigner: value }))).toEqual([
      { code: "invalid-signer", field: "demoSigner" },
    ]);
  });

  it("refuses an earlier pair that carries one", () => {
    const pair = {
      registryDomain: {
        chainId: 127,
        verifyingContract: "0xc4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4",
      },
      runtimeSigner: "0x4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f",
      demoSigner: DEMO,
    };
    expect(issues(environmentDocument({ earlierPins: [pair] }))).toEqual([
      { code: "invalid-earlier-pins", field: "earlierPins.0" },
    ]);
  });
});

describe("the demo pins", () => {
  it("derive the domain from the demo signer: the demo chain, the signer as the contract", () => {
    const signer = DEMO.toLowerCase() as `0x${string}`;
    expect(DEMO_CHAIN_ID).toBe(1_145_392_463n);
    expect(demoPins(signer)).toEqual({
      runtimeSigner: signer,
      registryDomain: { chainId: DEMO_CHAIN_ID, verifyingContract: signer },
      drawRegistryDomain: { chainId: DEMO_CHAIN_ID, verifyingContract: signer },
    });
  });

  it("are built on the zero address without a demo signer, matching nothing", () => {
    expect(demoPins().runtimeSigner).toBe(`0x${"0".repeat(40)}`);
  });
});
