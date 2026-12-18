// The Pages configuration tool's optional fields that both sites' documents
// carry from one secret each (specs/client-kit.md, The Pages sites'
// configuration): `gameSdkDenyOrigins` (S1, the HUD grant's emergency switch)
// from `PAGES_GAME_SDK_DENY_ORIGINS`, and `stepsAutoplay` (the rollout guard
// of steps autoplay) from `PAGES_STEPS_AUTOPLAY`. Unset, neither is written;
// both validators judge what is (tools/config-parity.test.ts runs their shared
// cases).

import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import { configDocument, OWN_ORIGIN } from "./fixtures/config-documents.ts";

type PagesTool = {
  readonly buildPagesConfigs: (inputs: Readonly<Record<string, string>>) =>
    | {
        readonly ok: true;
        readonly configs: {
          readonly wrapper: string;
          readonly verifier: string;
        };
      }
    | { readonly ok: false; readonly issues: readonly string[] };
};

// Loaded by path at run time, as tools/config-parity.test.ts does: tools'
// typecheck does not follow into the apps, which have their own tsconfig.
const pagesTool = (await import(
  pathToFileURL(
    join(import.meta.dirname, "..", "apps", "wrapper", "pages-config.ts"),
  ).href
)) as PagesTool;

const document = configDocument();

/** The Pages tool's answer for `configDocument()`'s values and `more`. */
const build = (more: Readonly<Record<string, string>> = {}) =>
  pagesTool.buildPagesConfigs({
    PAGES_WRAPPER_ORIGIN: OWN_ORIGIN,
    PAGES_VERIFIER_ORIGIN: "https://verifier.example",
    PAGES_CHAIN_PINS: JSON.stringify({
      environment: document["environment"],
      runtimeSigner: document["runtimeSigner"],
      registryDomain: document["registryDomain"],
    }),
    PAGES_GAME_ORIGINS: "https://game.example",
    PAGES_OPERATOR_ORIGINS: "https://operator.example",
    ...more,
  });

/** Both documents contain `text`, or neither does. */
const both = (text: string, contained: boolean) => ({
  ok: true,
  configs: {
    wrapper: contained
      ? expect.stringContaining(text)
      : expect.not.stringContaining(text),
    verifier: contained
      ? expect.stringContaining(text)
      : expect.not.stringContaining(text),
  },
});

describe("gameSdkDenyOrigins, both sites' emergency switch (S1)", () => {
  it("writes none until the environment lists an origin", () => {
    expect(build()).toMatchObject(both("gameSdkDenyOrigins", false));
    expect(build({ PAGES_GAME_SDK_DENY_ORIGINS: " " })).toMatchObject(
      both("gameSdkDenyOrigins", false),
    );
  });

  it("writes the listed origins into both documents", () => {
    const result = build({
      PAGES_GAME_SDK_DENY_ORIGINS: "https://a.example\nhttps://b.example",
    });
    expect(result).toMatchObject(both('"gameSdkDenyOrigins": [', true));
    expect(result).toMatchObject(both('"https://b.example"', true));
  });

  it("refuses a list the validators refuse, naming the field, not the value", () => {
    const result = build({
      PAGES_GAME_SDK_DENY_ORIGINS: "http://secret-name.example",
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).toContain("gameSdkDenyOrigins");
    expect(JSON.stringify(result)).not.toContain("secret-name");
  });
});

describe("stepsAutoplay, both sites' rollout guard (D 2026-12-18)", () => {
  it("writes none until the environment sets it, then both documents carry it", () => {
    expect(build()).toMatchObject(both("stepsAutoplay", false));
    expect(build({ PAGES_STEPS_AUTOPLAY: "true" })).toMatchObject(
      both('"stepsAutoplay": true', true),
    );
  });

  it("refuses anything but true or false, naming the input", () => {
    expect(build({ PAGES_STEPS_AUTOPLAY: "yes" })).toEqual({
      ok: false,
      issues: ["PAGES_STEPS_AUTOPLAY: not true or false"],
    });
  });
});
