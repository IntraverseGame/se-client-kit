// V-3: what the page refuses of a document that the Wrapper's rules also
// refuse: a loopback `http:` URL outside a `local` document (the Play API base,
// the verify base, the verify API base).

import { describe, expect, it } from "vitest";

import {
  accepted,
  codes,
  environmentDocument,
} from "./fixtures/environment.ts";

const OWN = "http://localhost:8080";
const LOCAL_BASES = {
  environment: "local",
  playApiBaseUrl: `${OWN}/play/v1`,
  verifyBaseUrl: `${OWN}/verify`,
  verifyApiBaseUrl: `${OWN}/verify/v1`,
};

describe("loopback http outside a local document", () => {
  it("accepts the loopback bases of a local document", () => {
    const config = accepted(environmentDocument(LOCAL_BASES), OWN);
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
