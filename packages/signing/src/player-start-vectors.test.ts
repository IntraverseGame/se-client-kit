// The backend's `player-start/v1 vectors` (RFC-008), replayed byte for byte: the type and its hash, the draw
// registry's domain separator, the struct hash, the `startHash` (the start's
// EIP-712 digest), and the exact signature bytes of the deterministic (RFC 6979)
// signer with the vector's key, which recover to the vector's signer.

import { describe, expect, it } from "vitest";

import { encodeType, typeHash, typedDataDigest } from "./eip712.ts";
import { START_ACTION_KEY, scriptedRandom } from "./fixtures/keys.ts";
import { startVector as vector } from "./fixtures/player-start-vectors.ts";
import { domainSeparator } from "./messages.ts";
import {
  hashPlayerStart,
  playerStartHash,
  recoverPlayerStart,
  signPlayerStart,
} from "./signed-start.ts";
import { createSigner } from "./signer.ts";
import { PLAYER_START } from "./types.ts";

const actionKey = createSigner({ random: scriptedRandom(START_ACTION_KEY) });

describe("the player-start/v1 vectors", () => {
  it("are under a SuperEngine domain", () => {
    expect(vector.domain.name).toBe("SuperEngine");
    expect(vector.domain.version).toBe("1");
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
