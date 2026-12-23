// VT-23: the optional `recordEndpoint` of the configuration document (V-40):
// `{ url, chainId }`, `https:` (`http:` on a loopback host in a `local` document
// only) with no credentials and no query, a chain id from 1 to 2^53 - 1, closed
// fields; optional so an earlier document stays valid; a malformed value refuses
// the document at the field.

import { describe, expect, it } from "vitest";

import {
  accepted,
  codes,
  environmentDocument,
  issues,
} from "./fixtures/environment.ts";

const URL_OK = "https://record.example/rpc";
const document = (recordEndpoint: unknown) =>
  environmentDocument({ recordEndpoint });

const local = (recordEndpoint: unknown) =>
  environmentDocument({
    environment: "local",
    playApiBaseUrl: "http://localhost:8080/play/v1",
    verifyBaseUrl: "http://localhost:8081/verify",
    verifyApiBaseUrl: "http://localhost:8080/verify/v1",
    operatorOrigins: [],
    recordEndpoint,
  });

describe("recordEndpoint (V-40)", () => {
  it("is optional, so a document written before it stays valid", () => {
    expect(accepted(environmentDocument()).recordEndpoint).toBeUndefined();
  });

  it("is read, frozen, from a valid value", () => {
    const config = accepted(document({ url: URL_OK, chainId: 128123 }));
    expect(config.recordEndpoint).toEqual({ url: URL_OK, chainId: 128123 });
    expect(Object.isFrozen(config.recordEndpoint)).toBe(true);
    expect(
      accepted(document({ url: URL_OK, chainId: Number.MAX_SAFE_INTEGER }))
        .recordEndpoint?.chainId,
    ).toBe(Number.MAX_SAFE_INTEGER);
  });

  it.each([
    ["a plain http url", { url: "http://record.example/rpc", chainId: 1 }],
    [
      "a url with credentials",
      { url: "https://u:p@record.example/rpc", chainId: 1 },
    ],
    ["a url with a query", { url: `${URL_OK}?key=1`, chainId: 1 }],
    ["a url with a fragment", { url: `${URL_OK}#x`, chainId: 1 }],
    ["a url that is not text", { url: 1, chainId: 1 }],
    ["a url that is not a url", { url: "record.example", chainId: 1 }],
    ["a chain id of 0", { url: URL_OK, chainId: 0 }],
    ["a chain id with a fraction", { url: URL_OK, chainId: 1.5 }],
    ["a chain id as text", { url: URL_OK, chainId: "1" }],
    ["a chain id past 2^53 - 1", { url: URL_OK, chainId: 2 ** 53 }],
    ["a missing chain id", { url: URL_OK }],
    ["a missing url", { chainId: 1 }],
    ["a field beyond the two", { url: URL_OK, chainId: 1, extra: true }],
    ["a text", URL_OK],
    ["a list", [URL_OK]],
    ["null", null],
  ])("refuses %s, at the field", (_, value) => {
    expect(issues(document(value))).toEqual([
      { code: "invalid-record-endpoint", field: "recordEndpoint" },
    ]);
  });

  it("accepts http on a loopback host in a local document only", () => {
    const loopback = { url: "http://localhost:8545", chainId: 31337 };
    expect(codes(local(loopback), "http://localhost:8080")).toEqual([]);
    expect(
      codes(
        local({ url: "http://record.example", chainId: 1 }),
        "http://localhost:8080",
      ),
    ).toEqual(["invalid-record-endpoint"]);
    expect(codes(document(loopback))).toEqual(["invalid-record-endpoint"]);
  });
});

describe("recordRootRegistry (V-40)", () => {
  const ADDRESS = "0xAbCdEf0123456789aBcDeF0123456789abcdef01";

  it("is optional, and read in lowercase", () => {
    expect(accepted(environmentDocument()).recordRootRegistry).toBeUndefined();
    expect(
      accepted(environmentDocument({ recordRootRegistry: ADDRESS }))
        .recordRootRegistry,
    ).toBe(ADDRESS.toLowerCase());
  });

  it.each([
    ["the zero address", `0x${"00".repeat(20)}`],
    ["a short address", ADDRESS.slice(0, -1)],
    ["a list", [ADDRESS]],
    ["an object", { address: ADDRESS }],
    ["null", null],
    ["no text", ""],
  ])("refuses %s, at the field", (_, recordRootRegistry) => {
    expect(issues(environmentDocument({ recordRootRegistry }))).toEqual([
      { code: "invalid-record-root-registry", field: "recordRootRegistry" },
    ]);
  });

  it("is never a field of an earlier pair", () => {
    expect(
      codes(
        environmentDocument({
          earlierPins: [
            {
              registryDomain: {
                chainId: 1,
                verifyingContract: `0x${"12".repeat(20)}`,
              },
              runtimeSigner: `0x${"34".repeat(20)}`,
              recordRootRegistry: ADDRESS,
            },
          ],
        }),
      ),
    ).toEqual(["invalid-earlier-pins"]);
  });
});
