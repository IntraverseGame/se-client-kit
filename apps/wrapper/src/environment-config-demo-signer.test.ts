import { describe, expect, it } from "vitest";

import { buildPagesConfigs, type PagesConfigInputs } from "../pages-config.ts";
import { validateEnvironmentConfig } from "./environment-config.ts";
import { environmentDocument, SE_ORIGIN } from "./fixtures/environment.ts";

// `demoSigner` (Fun Mode, ADR-021): optional, validated by the shell, a chain
// pin of the Pages sites' documents, and never a part of an `earlierPins` pair.

const DEMO = "0xDe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5ADe5A";

const PINS = {
  environment: "preview",
  runtimeSigner: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
  registryDomain: {
    chainId: 31337,
    verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
  },
};

const inputs = (
  pins: Readonly<Record<string, unknown>>,
): PagesConfigInputs => ({
  PAGES_WRAPPER_ORIGIN: "https://wrapper.example",
  PAGES_VERIFIER_ORIGIN: "https://verifier.example",
  PAGES_CHAIN_PINS: JSON.stringify(pins),
  PAGES_GAME_ORIGINS: "https://game.example",
  PAGES_OPERATOR_ORIGINS: "https://operator.example",
});

/** The issues of the pins, or the documents when they are accepted. */
const built = (pins: Readonly<Record<string, unknown>>) => {
  const result = buildPagesConfigs(inputs(pins));
  return result.ok
    ? {
        issues: "",
        documents: [result.configs.wrapper, result.configs.verifier],
      }
    : { issues: result.issues.join("\n"), documents: [] as string[] };
};

describe("demoSigner in the Wrapper's validator", () => {
  it("is read, lowercase, into the session config", () => {
    const result = validateEnvironmentConfig(
      environmentDocument({ demoSigner: DEMO }),
      SE_ORIGIN,
    );
    expect(result).toMatchObject({
      ok: true,
      config: { session: { demoSigner: DEMO.toLowerCase() } },
    });
  });

  it.each(["0x12", `0x${"0".repeat(40)}`, 5, null])(
    "refuses %j, naming the field only",
    value => {
      expect(
        validateEnvironmentConfig(
          environmentDocument({ demoSigner: value }),
          SE_ORIGIN,
        ),
      ).toEqual({
        ok: false,
        issues: [{ code: "invalid-signer", field: "demoSigner" }],
      });
    },
  );
});

describe("demoSigner in the Pages sites' documents", () => {
  it("writes it to both documents, right after runtimeSigner", () => {
    const { issues, documents } = built({ ...PINS, demoSigner: DEMO });
    expect(issues).toBe("");
    expect(documents).toHaveLength(2);
    expect(
      documents.map(text => {
        const fields = Object.keys(JSON.parse(text) as object);
        return fields[fields.indexOf("runtimeSigner") + 1];
      }),
    ).toEqual(["demoSigner", "demoSigner"]);
  });

  it("refuses a malformed one in both documents", () => {
    expect(built({ ...PINS, demoSigner: "0x12" }).issues).toBe(
      [
        "wrapper document: invalid-signer at demoSigner",
        "verifier document: invalid-signer at demoSigner",
      ].join("\n"),
    );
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
    expect(built({ ...PINS, earlierPins: [pair] }).issues).toContain(
      "earlierPins",
    );
  });
});
