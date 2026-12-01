// V-3: what the page refuses of a document that the Wrapper's rules also
// refuse: a loopback `http:` URL outside a `local` document (an RPC endpoint,
// the Play API base, the verify base, the verify API base), and two endpoints
// of one source on one origin, whatever their names or paths.

import { describe, expect, it } from "vitest";

import {
  accepted,
  codes,
  environmentDocument,
  issues,
  SOURCE,
} from "./fixtures/environment.ts";

const OWN = "http://localhost:8080";
const LOCAL_BASES = {
  environment: "local",
  playApiBaseUrl: `${OWN}/play/v1`,
  verifyBaseUrl: `${OWN}/verify`,
  verifyApiBaseUrl: `${OWN}/verify/v1`,
};

describe("loopback http outside a local document", () => {
  it.each(["production", "preview"])(
    "refuses a loopback http endpoint in %s",
    environment => {
      const document = environmentDocument({
        environment,
        rpcEndpoints: {
          [SOURCE]: [
            { provider: "anvil", url: "http://localhost:8545" },
            { provider: "p2", url: "https://rpc2.example/base" },
          ],
        },
      });
      expect(issues(document)).toContainEqual({
        code: "invalid-endpoints",
        field: `rpcEndpoints.${SOURCE}`,
      });
    },
  );

  it("accepts the loopback bases and endpoint of a local document", () => {
    const config = accepted(
      environmentDocument({
        ...LOCAL_BASES,
        minRpcQuorum: 1,
        rpcEndpoints: {
          [SOURCE]: [{ provider: "anvil", url: "http://localhost:8545" }],
        },
      }),
      OWN,
    );
    expect(config.verifyApiBaseUrl).toBe(`${OWN}/verify/v1`);
  });

  it.each(["production", "preview"])(
    "refuses the loopback bases in %s",
    environment => {
      const document = environmentDocument({ ...LOCAL_BASES, environment });
      expect(codes(document, OWN).toSorted()).toEqual([
        "invalid-play-api-base",
        "invalid-verify-api-base",
        "invalid-verify-base",
      ]);
    },
  );
});

describe("endpoints of one origin", () => {
  it("are one provider, whatever their names and paths", () => {
    const document = environmentDocument({
      rpcEndpoints: {
        [SOURCE]: [
          { provider: "p1", url: "https://rpc.example/one" },
          { provider: "p2", url: "https://rpc.example/two" },
        ],
      },
    });
    expect(issues(document)).toEqual([
      { code: "shared-provider", field: `rpcEndpoints.${SOURCE}` },
    ]);
  });

  it("are two providers on two hosts or two ports", () => {
    const document = environmentDocument({
      ...LOCAL_BASES,
      minRpcQuorum: 1,
      rpcEndpoints: {
        [SOURCE]: [
          { provider: "p1", url: "http://localhost:8545" },
          { provider: "p2", url: "http://localhost:8546" },
        ],
      },
    });
    expect(issues(document, OWN)).toEqual([]);
  });
});
