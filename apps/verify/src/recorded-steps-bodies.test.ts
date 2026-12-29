// The five recorded verify bodies `verify/v1/steps-*` (vendored, test-only) are
// read by the page's body reader, closeAuthorization included (V-23). Their
// `randomness_target` and `onchain_record` checks come from a local test stack
// and cannot be reproduced against a cluster, so a recorded body is used only
// where a check's inputs are in the body: here, the reader alone.

import { verifyBodies } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { RECORDED_BATCHED } from "./fixtures/recorded-batched.ts";
import { parseEvidence } from "./verify-body.ts";

const CASES = [
  ["steps-cancel", "canceled", 1, false],
  ["steps-cash-out", "won", 3, true],
  ["steps-expired", "won", 1, true],
  ["steps-full-depth-win", "won", 3, true],
  ["steps-loss", "lost", 2, true],
] as const;

describe("the recorded steps bodies", () => {
  it("are the five cases the backend published, beside the batched two", () => {
    expect(Object.keys(verifyBodies.v1).toSorted()).toEqual(
      [...RECORDED_BATCHED, ...CASES.map(([name]) => name)].toSorted(),
    );
  });

  it.each(CASES)(
    "%s is read: status %s, %i actions",
    (name, status, actions) => {
      const evidence = parseEvidence(verifyBodies.v1[name]);
      expect(evidence).toBeDefined();
      expect(evidence?.status).toBe(status);
      expect(evidence?.actions).toHaveLength(actions);
    },
  );

  it("carries no close authorization for the canceled round", () => {
    expect(
      parseEvidence(verifyBodies.v1["steps-cancel"])?.closeAuthorization,
    ).toBeUndefined();
  });

  it.each(CASES.filter(([, , , closed]) => closed))(
    "%s carries its close authorization, which agrees with the payout and the transcript head",
    name => {
      const evidence = parseEvidence(verifyBodies.v1[name]);
      expect(evidence?.closeAuthorization?.payout.value).toBe(
        evidence?.payout?.value,
      );
      expect(evidence?.closeAuthorization?.lastActionHash).toBe(
        evidence?.transcriptHash,
      );
    },
  );

  it("carries the time-limit close as `expired`", () => {
    const evidence = parseEvidence(verifyBodies.v1["steps-expired"]);
    expect(evidence?.closeReason).toBe("expired");
    expect(evidence?.closeAuthorization?.expired).toBe(true);
  });
});
