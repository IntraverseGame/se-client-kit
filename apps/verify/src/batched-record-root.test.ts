// VT-29: the root and the terms on chain, and the signers a batched record may
// have (V-47).

import { createSigner } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { proofOf, rootAnswer } from "./fixtures/batched-records.ts";
import {
  batchedConfig,
  batchedConfigRound,
  check20,
  configChain,
  configHashes,
  configRecords,
  failed,
} from "./fixtures/batched-rounds.ts";
import {
  CONFIG_REGISTRY,
  DRAW_REGISTRY,
  ENGINE_SIGNER,
  seedCase,
} from "./fixtures/player-seed-case.ts";
import { RECORDS } from "./messages-records.ts";

const { created, ready, closed, round } = configHashes();
const { domain } = seedCase("config");
const input = { domain, round, hashes: { created, ready, closed } };
const OTHER_KEY = createSigner({
  random: length => new Uint8Array(length).fill(9),
});
const WRONG = `0x${"ee".repeat(32)}`;
/** The engine signer changed after the round: its old pair is an earlier one. */
const ROTATED = batchedConfig({
  runtimeSigner: OTHER_KEY.address,
  earlierPins: [
    {
      registryDomain: {
        chainId: 31337,
        verifyingContract: CONFIG_REGISTRY,
      },
      runtimeSigner: ENGINE_SIGNER,
    },
  ],
});

describe("the root on chain (V-47, item 5)", () => {
  it.each([
    ["void", rootAnswer(12, 2, true), ["root on chain"], RECORDS.isVoid],
    ["at another position", rootAnswer(11), ["root on chain, seq"], undefined],
    [
      "of another size",
      rootAnswer(12, 3),
      ["root on chain, records in the batch"],
      undefined,
    ],
  ])(
    "fails a root that is %s, inside the window too",
    async (_, rootOf, names, note) => {
      const net = configChain({ rootOf });
      const result = await check20(batchedConfigRound(), net);
      expect(result.status).toBe("mismatch");
      expect(failed(result)).toEqual(names);
      expect(result.note).toBe(note);
      expect(net.asked).toHaveLength(2);
    },
  );

  it("fails a head with another leaf count than the chain's, though it is signed", async () => {
    const result = await check20(
      batchedConfigRound(
        configRecords({
          extra: {
            proofs: [proofOf(input, "closed", closed, { leafCount: 9 })],
          },
        }),
      ),
    );
    expect(failed(result)).toEqual(["root on chain, records in the batch"]);
  });

  it("fails terms that differ from the registered ones", async () => {
    const result = await check20(
      batchedConfigRound(),
      configChain({ gameTerms: WRONG }),
    );
    expect(failed(result)).toEqual(["termsHash (registered)"]);
  });
});

describe("the signer set (V-47)", () => {
  it("takes a statement and a head by different signers of one domain", async () => {
    const result = await check20(
      batchedConfigRound(configRecords({ headKey: OTHER_KEY })),
      configChain(),
      { config: ROTATED },
    );
    expect(result.status).toBe("matches");
  });

  it("refuses a signer pinned for another registry", async () => {
    const result = await check20(
      batchedConfigRound(configRecords({ headKey: OTHER_KEY })),
      configChain(),
      {
        config: batchedConfig({
          earlierPins: [
            {
              registryDomain: {
                chainId: 31337,
                verifyingContract: DRAW_REGISTRY,
              },
              runtimeSigner: OTHER_KEY.address,
            },
          ],
        }),
      },
    );
    expect(failed(result)).toEqual(["closed batch head signature"]);
  });
});
