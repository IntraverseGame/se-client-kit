// @vitest-environment node
// The signing page's headers in the release (specs/signing-page.md, SP-13;
// T-49): its own policy with `frame-ancestors 'none'` and no `img-src`, no
// referrer, no sniffing, the Wrapper's `Permissions-Policy`, and no
// `Cross-Origin-Opener-Policy`: the build refuses one in its rule, and any
// but `same-origin-allow-popups` on the Wrapper's and `same-origin` on the
// verify page's.

import { describe, expect, it } from "vitest";

import { HEADERS_FILE } from "../release-files.ts";
import {
  embeddedPermissionsPolicy,
  headersFile,
  refuseOpenerPolicy,
  SIGNER_CONTENT_SECURITY_POLICY,
  SIGNER_HEADERS_PATH,
  SIGNER_META_CONTENT_SECURITY_POLICY,
  signerHeaders,
  VERIFY_HEADERS_PATH,
  WRAPPER_HEADERS_PATH,
  wrapperHeaders,
} from "../release-headers.ts";
import { bundleOf, encoder, verified } from "./fixtures/release-bundle.ts";

describe("the signing page's headers (SP-13)", () => {
  it("is exactly SP-13's policy, with no img-src", () => {
    expect(SIGNER_CONTENT_SECURITY_POLICY).toBe(
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'",
    );
    expect(SIGNER_CONTENT_SECURITY_POLICY).not.toContain("img-src");
  });

  it("carries the policy without frame-ancestors in its <meta>", () => {
    expect(SIGNER_META_CONTENT_SECURITY_POLICY).toBe(
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; require-trusted-types-for 'script'; trusted-types 'none'",
    );
  });

  it("is the /signer/* rule: the policy, no referrer, nosniff, the Wrapper's Permissions-Policy without payment or web-share, HSTS", () => {
    const wrapperPolicy = String(wrapperHeaders()["Permissions-Policy"]);
    expect(wrapperPolicy).toContain("payment=(self)");
    expect(headersFile()[SIGNER_HEADERS_PATH]).toEqual({
      "Content-Security-Policy": SIGNER_CONTENT_SECURITY_POLICY,
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Permissions-Policy": `${wrapperPolicy.replace("payment=(self)", "payment=()")}, web-share=()`,
      "Strict-Transport-Security": "max-age=31536000",
    });
    expect(signerHeaders()).toEqual(headersFile()[SIGNER_HEADERS_PATH]);
  });

  it("holds no Cross-Origin-Opener-Policy in its rule, and only the Wrapper's and the verify page's own elsewhere", () => {
    const policies = Object.entries(headersFile()).flatMap(([path, rule]) =>
      Object.entries(rule)
        .filter(([name]) => name.toLowerCase() === "cross-origin-opener-policy")
        .map(([, value]) => [path, value]),
    );
    expect(policies).toEqual([
      [WRAPPER_HEADERS_PATH, "same-origin-allow-popups"],
      [VERIFY_HEADERS_PATH, "same-origin"],
    ]);
  });
});

/** The release's headers file with an opener policy set on one rule. */
const withCoop = (path: string, name: string, value = "same-origin") => ({
  ...headersFile(),
  [path]: { ...headersFile()[path], [name]: value },
});

describe("the refusal of an opener policy (T-49)", () => {
  it.each([
    [SIGNER_HEADERS_PATH, "Cross-Origin-Opener-Policy"],
    [SIGNER_HEADERS_PATH, "cross-origin-opener-policy"],
    ["/other/*", "CROSS-ORIGIN-OPENER-POLICY"],
  ])("refuses a %s rule with %s", (path, name) => {
    expect(() => {
      refuseOpenerPolicy(withCoop(path, name));
    }).toThrow(
      `The release headers' ${path} rule has a Cross-Origin-Opener-Policy header`,
    );
  });

  it.each([
    [WRAPPER_HEADERS_PATH, "Cross-Origin-Opener-Policy", "same-origin"],
    [WRAPPER_HEADERS_PATH, "cross-origin-opener-policy", "unsafe-none"],
    [
      VERIFY_HEADERS_PATH,
      "CROSS-ORIGIN-OPENER-POLICY",
      "same-origin-allow-popups",
    ],
  ])("refuses a %s rule with %s: %s", (path, name, value) => {
    expect(() => {
      refuseOpenerPolicy(withCoop(path, name, value));
    }).toThrow(
      `The release headers' ${path} rule has Cross-Origin-Opener-Policy "${value}", not`,
    );
  });

  it("accepts the release's own headers file, and one with no opener policy", () => {
    expect(() => {
      refuseOpenerPolicy(headersFile());
    }).not.toThrow();
    expect(() => {
      refuseOpenerPolicy({ [SIGNER_HEADERS_PATH]: signerHeaders() });
    }).not.toThrow();
  });

  it.each([
    [SIGNER_HEADERS_PATH, "same-origin-allow-popups"],
    [WRAPPER_HEADERS_PATH, "same-origin"],
  ])(
    "fails the build when the written headers file's %s rule has %s",
    async (path, value) => {
      await expect(
        verified(files => {
          files.set(
            HEADERS_FILE,
            encoder.encode(
              JSON.stringify(
                withCoop(path, "Cross-Origin-Opener-Policy", value),
              ),
            ),
          );
        }, bundleOf()),
      ).rejects.toThrow(/Cross-Origin-Opener-Policy.*refused/u);
    },
  );
});

describe("the embedded pages' Permissions-Policy (RFC-013 decision 97)", () => {
  it("turns payment off and web-share off", () => {
    expect(embeddedPermissionsPolicy("camera=(), payment=(self)")).toBe(
      "camera=(), payment=(), web-share=()",
    );
  });

  it("refuses a policy with no payment=(self) rather than pass it through", () => {
    expect(() => embeddedPermissionsPolicy("camera=(), payment=*")).toThrow(
      "No payment=(self) in the Permissions-Policy.",
    );
  });
});
