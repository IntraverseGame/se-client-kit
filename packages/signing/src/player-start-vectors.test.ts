// The backend's `player-start/v1 vectors` and `player-start/v1 receipt
// vectors` (RFC-008; W-76, W-79, W-80), replayed byte for byte: the type and
// its hash, the draw registry's domain separator, the struct hash, the
// `startHash` (the start's EIP-712 digest), the receipts' digests, and the
// exact signature bytes of the deterministic (RFC 6979) signer with each
// vector's key, which recover to the vector's signer.

import { describe, expect, it } from "vitest";

import { encodeType, typeHash, typedDataDigest } from "./eip712.ts";
import {
  START_ACTION_KEY,
  START_RUNTIME_KEY,
  scriptedRandom,
} from "./fixtures/keys.ts";
import {
  receiptVectors as receipts,
  startVector as vector,
} from "./fixtures/player-start-vectors.ts";
import type { Address } from "./hex.ts";
import { domainSeparator } from "./messages.ts";
import {
  hashPlayerStart,
  playerStartHash,
  recoverPlayerStart,
  signPlayerStart,
  startIssuedDigest,
  startReceivedDigest,
  verifyStartIssued,
  verifyStartReceived,
} from "./signed-start.ts";
import { createSigner } from "./signer.ts";
import { PLAYER_START, START_ISSUED, START_RECEIVED } from "./types.ts";

const actionKey = createSigner({ random: scriptedRandom(START_ACTION_KEY) });
const runtime = createSigner({ random: scriptedRandom(START_RUNTIME_KEY) });

describe("the player-start/v1 vectors", () => {
  it("are under a SuperEngine domain, the receipts' domain", () => {
    expect(vector.domain.name).toBe("SuperEngine");
    expect(vector.domain.version).toBe("1");
    expect(receipts.domain).toEqual(vector.domain);
  });

  it("reproduce the type, its hash, and the domain separator", () => {
    expect(encodeType(PLAYER_START)).toBe(vector.encodeType);
    expect(typeHash(PLAYER_START)).toBe(vector.typeHash);
    expect(domainSeparator(vector.domain)).toBe(vector.domainSeparator);
  });

  it("reproduce the struct hash, and the startHash as its 0x1901 digest", () => {
    expect(hashPlayerStart(vector.message)).toBe(vector.structHash);
    expect(playerStartHash(vector.domain, vector.message)).toBe(
      vector.startHash,
    );
    expect(typedDataDigest(vector.domainSeparator, vector.structHash)).toBe(
      vector.startHash,
    );
  });

  it("take a stake and a slot beyond 2^53 as strings or bigints alike", () => {
    const { stake, slot } = vector.message;
    expect(BigInt(stake)).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
    expect(BigInt(slot)).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
    expect(
      playerStartHash(vector.domain, {
        ...vector.message,
        stake: BigInt(stake),
        slot: BigInt(slot),
      }),
    ).toBe(vector.startHash);
  });

  it("recover the signature to the vector's signer", () => {
    expect(
      recoverPlayerStart(vector.domain, vector.message, vector.signature),
    ).toBe(vector.signer);
  });

  it("sign with the action key to the vector's exact bytes", () => {
    expect(actionKey.address).toBe(vector.signer);
    expect(
      signPlayerStart(vector.domain, vector.message, actionKey.sign),
    ).toEqual({ startHash: vector.startHash, signature: vector.signature });
  });
});

describe("the player-start/v1 receipt vectors", () => {
  it("encode the two engine types as the contract names them", () => {
    expect(encodeType(START_ISSUED)).toBe(
      "StartIssued(bytes32 round,bytes32 secretHash,uint64 expiresAt)",
    );
    expect(encodeType(START_RECEIVED)).toBe(
      "StartReceived(bytes32 round,bytes32 startHash)",
    );
  });

  it("issue the start vector's round and secret hash, and receive its startHash", () => {
    expect(receipts.issued.message.round).toBe(vector.message.round);
    expect(receipts.issued.message.secretHash).toBe(vector.message.secretHash);
    expect(receipts.received.message).toEqual({
      round: vector.message.round,
      startHash: vector.startHash,
    });
  });

  it("reproduce both digests", () => {
    expect(startIssuedDigest(receipts.domain, receipts.issued.message)).toBe(
      receipts.issued.digest,
    );
    expect(
      startReceivedDigest(receipts.domain, receipts.received.message),
    ).toBe(receipts.received.digest);
  });

  it("verify both signatures against the runtime signer, in either case", () => {
    const lowercase: Address = `0x${receipts.signer.slice(2).toLowerCase()}`;
    for (const signer of [receipts.signer, lowercase]) {
      expect(
        verifyStartIssued(
          receipts.domain,
          receipts.issued.message,
          receipts.issued.signature,
          signer,
        ),
      ).toBe(true);
      expect(
        verifyStartReceived(
          receipts.domain,
          receipts.received.message,
          receipts.received.signature,
          signer,
        ),
      ).toBe(true);
    }
  });

  it("sign with the runtime key to the vectors' exact bytes", () => {
    expect(runtime.address).toBe(receipts.signer);
    expect(runtime.sign(receipts.issued.digest)).toBe(
      receipts.issued.signature,
    );
    expect(runtime.sign(receipts.received.digest)).toBe(
      receipts.received.signature,
    );
  });
});
