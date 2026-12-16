import { describe, expect, it } from "vitest";

import {
  accepted,
  configDocument,
  issueCodes,
  issuesOf,
  REGISTRY,
  SIGNER,
} from "./fixtures/session-config.ts";

describe("validateSessionConfig", () => {
  it("accepts a production document and returns it typed and frozen", () => {
    const config = accepted(configDocument());
    expect(config.environment).toBe("production");
    expect(config.runtimeSigner).toBe(SIGNER);
    expect(config.registryDomain).toEqual({
      chainId: 31337n,
      verifyingContract: REGISTRY,
    });
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.registryDomain)).toBe(true);
  });

  it("lowercases the pinned addresses", () => {
    const config = accepted(
      configDocument({
        runtimeSigner: SIGNER.replace("0x5e", "0x5E"),
        registryDomain: {
          chainId: 1,
          verifyingContract: `0x${REGISTRY.slice(2).toUpperCase()}`,
        },
      }),
    );
    expect(config.runtimeSigner).toBe(SIGNER);
    expect(config.registryDomain.verifyingContract).toBe(REGISTRY);
  });

  it("reads an optional demoSigner, lowercased, and refuses a malformed one", () => {
    const DEMO = "0xDe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5A";
    expect(accepted(configDocument()).demoSigner).toBeUndefined();
    expect(accepted(configDocument({ demoSigner: DEMO })).demoSigner).toBe(
      DEMO.toLowerCase(),
    );
    for (const demoSigner of ["0x1234", `0x${"0".repeat(40)}`, 7, undefined]) {
      expect(issuesOf(configDocument({ demoSigner }))).toEqual([
        { code: "invalid-signer", field: "demoSigner" },
      ]);
    }
  });

  it("ignores the fields of the document it does not read", () => {
    expect(issueCodes(configDocument({ gameOrigins: "anything" }))).toEqual([]);
  });

  it.each([
    [{ environment: "staging" }, "invalid-environment"],
    [{ environment: undefined }, "invalid-environment"],
    [{ runtimeSigner: "0x1234" }, "invalid-signer"],
    [{ runtimeSigner: `0x${"0".repeat(40)}` }, "invalid-signer"],
    [{ runtimeSigner: `0x${"g".repeat(40)}` }, "invalid-signer"],
    [{ registryDomain: undefined }, "invalid-domain"],
    [
      { registryDomain: { chainId: 0, verifyingContract: REGISTRY } },
      "invalid-domain",
    ],
    [
      { registryDomain: { chainId: "1", verifyingContract: REGISTRY } },
      "invalid-domain",
    ],
    [
      {
        registryDomain: {
          chainId: 1,
          verifyingContract: `0x${"0".repeat(40)}`,
        },
      },
      "invalid-domain",
    ],
  ] as const)("refuses %j with %s", (overrides, code) => {
    expect(issueCodes(configDocument(overrides))).toEqual([code]);
  });

  it("does not read an inherited property as a field", () => {
    const document = Object.create(configDocument()) as object;
    expect(issueCodes(document)).toContain("invalid-environment");
  });

  it("reports every issue of a document that is not an object", () => {
    expect(issueCodes(null)).toEqual([
      "invalid-environment",
      "invalid-signer",
      "invalid-domain",
    ]);
  });

  it("never echoes a value in an issue", () => {
    const document = configDocument({ runtimeSigner: "secret-looking-text" });
    expect(JSON.stringify(issuesOf(document))).not.toContain(
      "secret-looking-text",
    );
  });
});
