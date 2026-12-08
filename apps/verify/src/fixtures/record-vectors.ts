// Test-only. The registry's `getRound(bytes32)` call and answer, recorded with
// Foundry `cast` from the registry's published ABI and the signing vectors'
// round (a Ready config round: three actions recorded, a play deadline, the
// action key, the ready hash, and the last recorded transcript hash). They pin
// the hand-written encoding and decoding of `contract-record.ts` (D-11).

export const RECORD_ROUND =
  "0xed7c4e4cb9935113c3f0b368fd17da348da904d2b166bab546af6729274c8388";

/** `cast calldata "getRound(bytes32)" RECORD_ROUND`. */
export const GET_ROUND_CALL = `0xdd2be61d${RECORD_ROUND.slice(2)}`;

/** `cast abi-encode` of `(2,true,false,3,1800003600,action key,ready,T_3)`. */
export const GET_ROUND_ANSWER =
  "0x0000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000003000000000000000000000000000000000000000000000000000000006b49e01000000000000000000000000090f79bf6eb2c4f870365e785982e1f101e93b906bc45e586d52758d3f30df3f058da2ae28c476d11f518518b2aabfe21ab476e2ba6fe4f717d675ba2ea93260f68f5ca8cd5add31495e31ff95ed71c871fdee7cd";

export const GET_ROUND_FIELDS = {
  status: 2,
  actionKey: "0x90f79bf6eb2c4f870365e785982e1f101e93b906",
  evidenceHash:
    "0xbc45e586d52758d3f30df3f058da2ae28c476d11f518518b2aabfe21ab476e2b",
};
