// The receipt check and its outcomes (W-86; T-63), driven by the vendored
// `start-receipts` vectors: each positive receipt verifies under the pinned
// engine key and domain, each negative is taken for none, and each `result`
// maps to its state.

import { playerStartVectors } from "@intraverse/se-client-contracts/testing";
import type {
  Address,
  Bytes32,
  Domain,
  StartReceipt,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { beforeDeadline, isTypedSeed } from "./seeded-checks.ts";
import {
  type CheckedReceipt,
  checkReceipt,
  receiptOutcome,
} from "./seeded-receipt.ts";

type Json = Record<string, unknown>;
type Entry = Json & { name: string; message: Json; signature: string };
const file = playerStartVectors.v2["start-receipts"] as unknown as {
  signer: Address;
  domain: Omit<Domain, "chainId"> & { chainId: number };
  positive: Entry[];
  negative: Entry[];
};
const domain: Domain = { ...file.domain, chainId: BigInt(file.domain.chainId) };

const expectedOf = (message: Json) => ({
  domain,
  signer: file.signer,
  round: message["round"] as Bytes32,
  startHash: message["start"] as Bytes32,
});
const wire = (entry: { message: Json; signature: string }): Json => ({
  ...entry.message,
  receivedAt: Number(entry.message["receivedAt"]),
  signature: entry.signature,
});

const accepted = file.positive[0] as Entry;

/** The vendored positive receipt `name`, checked, its message. */
const checkedOf = (name: string): StartReceipt => {
  const entry = file.positive.find(e => e.name === name) as Entry;
  const checked = checkReceipt(wire(entry), expectedOf(entry.message));
  return (checked as CheckedReceipt).message;
};

describe("the receipt check (W-86, T-63)", () => {
  it.each(file.positive.map(e => [e.name, e] as const))(
    "takes the vendored receipt %s as the engine's",
    (_name, entry) => {
      const checked = checkReceipt(wire(entry), expectedOf(entry.message));
      expect(checked?.message.result).toBe(entry.message["result"]);
    },
  );

  it.each(file.negative.map(e => [e.name, e] as const))(
    "takes the vendored negative %s for none",
    (_name, entry) => {
      expect(
        checkReceipt(wire(entry), expectedOf(accepted.message)),
      ).toBeUndefined();
    },
  );

  it("takes a receipt for another round, another start, or another signer for none", () => {
    const expected = expectedOf(accepted.message);
    expect(
      checkReceipt(wire(accepted), {
        ...expected,
        round: `0x${"01".repeat(32)}`,
      }),
    ).toBeUndefined();
    expect(
      checkReceipt(wire(accepted), {
        ...expected,
        startHash: `0x${"01".repeat(32)}`,
      }),
    ).toBeUndefined();
    expect(
      checkReceipt(wire(accepted), {
        ...expected,
        signer: `0x${"01".repeat(20)}`,
      }),
    ).toBeUndefined();
    expect(checkReceipt(undefined, expected)).toBeUndefined();
    expect(
      checkReceipt({ ...wire(accepted), result: 9 }, expected),
    ).toBeUndefined();
  });

  it("maps each result to its state, and not open to the deadline", () => {
    expect(receiptOutcome(checkedOf("accepted"), 2_000_000_000)).toBe(
      "accepted",
    );
    expect(receiptOutcome(checkedOf("late"), 2_000_000_000)).toBe("refused");
    expect(receiptOutcome(checkedOf("seed-mismatch"), 2_000_000_000)).toBe(
      "failed",
    );
    expect(receiptOutcome(checkedOf("second-start"), 2_000_000_000)).toBe(
      "failed",
    );
    const notOpen = checkedOf("not-open");
    const received = Number(notOpen.receivedAt);
    expect(receiptOutcome(notOpen, received)).toBe("failed");
    expect(receiptOutcome(notOpen, received - 1)).toBe("refused");
  });
});

describe("the deadline and the typed seed (W-83, W-84)", () => {
  it("counts whole seconds: at the deadline is late", () => {
    expect(beforeDeadline(100, 99_999)).toBe(true);
    expect(beforeDeadline(100, 100_000)).toBe(false);
  });

  it("takes 1 to 64 UTF-8 bytes", () => {
    expect(isTypedSeed("a")).toBe(true);
    expect(isTypedSeed("é".repeat(32))).toBe(true);
    expect(isTypedSeed("é".repeat(33))).toBe(false);
    expect(isTypedSeed("")).toBe(false);
    expect(isTypedSeed(7)).toBe(false);
  });
});
