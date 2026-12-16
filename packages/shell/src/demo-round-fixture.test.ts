// The e2e suite's demo round (e2e/tests/harness/demo-round.json): the vendored
// config round re-signed by the vectors' runtime key under the demo domain
// (chainId 0x44454D4F, verifyingContract the signer, ADR-021). The e2e harness
// signs nothing, so this holds the file to what it claims.

import { readFileSync } from "node:fs";

import {
  type Address,
  type Bytes32,
  domainSeparator,
  hashStartReceipt,
  type Hex,
  playerSeedStartDigest,
  recoverAddress,
  roundCommitmentDigest,
  type RoundCommitment,
  typedDataDigest,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { DEMO_CHAIN_ID } from "./commitment-pin.ts";

type Wire = {
  readonly runtimeSigner: Address;
  readonly commitmentDigest: Bytes32;
  readonly startDigest: Bytes32;
  readonly startSignature: Hex;
  readonly fresh: Bytes32;
  readonly typedHex: Hex;
  readonly commitment: Record<string, unknown> & {
    readonly round: Bytes32;
    readonly actionKey: string;
    readonly currency: string;
    readonly startDeadline: number;
    readonly signature: Hex;
    readonly domain: { chainId: number; verifyingContract: string };
  };
  readonly receipts: {
    readonly accepted: {
      readonly result: 1 | 2 | 3 | 4 | 5;
      readonly receivedAt: number;
      readonly signature: Hex;
    };
  };
};

const file = JSON.parse(
  readFileSync(
    `${import.meta.dirname}/../../../e2e/tests/harness/demo-round.json`,
    "utf8",
  ),
) as Wire;

const signer = file.runtimeSigner;
const domain = {
  name: "SuperEngine",
  version: "1",
  chainId: DEMO_CHAIN_ID,
  verifyingContract: signer,
};

describe("the e2e demo round", () => {
  it("names the demo domain", () => {
    expect(BigInt(file.commitment.domain.chainId)).toBe(DEMO_CHAIN_ID);
    expect(file.commitment.domain.verifyingContract).toBe(signer);
  });

  it("has a commitment signed by the signer under the demo domain", () => {
    const {
      currency,
      startDeadline,
      domain: _domain,
      signer: _signer,
      digest: _digest,
      signature,
      ...rest
    } = file.commitment as Wire["commitment"] & Record<string, unknown>;
    const hex = [...new TextEncoder().encode(currency)]
      .map(b => b.toString(16).padStart(2, "0"))
      .join("")
      .padEnd(64, "0");
    const digest = roundCommitmentDigest(domain, {
      ...rest,
      currency: `0x${hex}`,
      startDeadline: String(startDeadline),
    } as unknown as RoundCommitment);
    expect(digest).toBe(file.commitmentDigest);
    expect(recoverAddress(digest, signature).toLowerCase()).toBe(signer);
  });

  it("has a start digest and receipt signed by the signer under it", () => {
    const { commitment } = file;
    const start = playerSeedStartDigest(domain, {
      round: commitment.round,
      commitment: file.commitmentDigest,
      fresh: file.fresh,
      typed: file.typedHex,
    });
    expect(start).toBe(file.startDigest);
    expect(recoverAddress(start, file.startSignature).toLowerCase()).toBe(
      commitment.actionKey,
    );
    const receipt = file.receipts.accepted;
    const digest = typedDataDigest(
      domainSeparator(domain),
      hashStartReceipt({
        round: commitment.round,
        start,
        standing: start,
        result: receipt.result,
        receivedAt: String(receipt.receivedAt),
      }),
    );
    expect(recoverAddress(digest, receipt.signature).toLowerCase()).toBe(
      signer,
    );
  });
});
