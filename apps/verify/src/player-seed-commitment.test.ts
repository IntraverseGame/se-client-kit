// VT-23: a `player-seed` round's checks 12 to 14: the commitment, the start, and the seed parts (V-38).

import { describe, expect, it } from "vitest";

import { HASH } from "./fixtures/player-seed-case.ts";
import { seedConfig } from "./fixtures/player-seed-config.ts";
import { seededBookBody } from "./fixtures/player-seed-round.ts";
import {
  type Json,
  rec,
  seeded,
  startsOf,
  commitmentOf,
  run,
  check,
  failing,
  bookLink,
} from "./fixtures/player-seed-run.ts";

const failed12 = async (
  mutate?: (body: Json) => void,
  options?: Parameters<typeof run>[1],
) => failing(await run(await seededBookBody(mutate), options), 12);

describe("check 12, the commitment", () => {
  it.each([
    [
      "a stake other than the bet's",
      (b: Json) => {
        rec(b["bet"])["amount"] = "25000001";
      },
      ["stake"],
    ],
    [
      "a currency other than the bet's",
      (b: Json) => {
        rec(b["bet"])["currency"] = "EUR";
      },
      ["currency"],
    ],
    [
      "another game than the body's",
      (b: Json) => {
        rec(b["game"])["gameId"] = 8;
      },
      ["gameId"],
    ],
    [
      "another game version than the body's",
      (b: Json) => {
        rec(b["game"])["gameVersion"] = 3;
      },
      ["gameVersion"],
    ],
    [
      "another terms hash than the package's",
      (b: Json) => {
        rec(b["game"])["packageHash"] = HASH("cd");
      },
      ["termsHash (the game's package hash)"],
    ],
    [
      "another action key than book.actionKey",
      (b: Json) => {
        rec(b["book"])["actionKey"] = `0x${"12".repeat(20)}`;
      },
      ["actionKey (book.actionKey)"],
    ],
    [
      "a digest that is not the typed data's",
      (b: Json) => {
        commitmentOf(b)["digest"] = HASH("12");
      },
      ["digest"],
    ],
    [
      "a signature of another message",
      (b: Json) => {
        commitmentOf(b)["signature"] = rec(startsOf(b)[0]?.["start"])[
          "signature"
        ];
      },
      ["signature"],
    ],
    [
      "another round id",
      (b: Json) => {
        commitmentOf(b)["round"] = HASH("12");
      },
      ["digest", "signature", "round", "record round"],
    ],
  ])("fails %s", async (_, mutate, names) => {
    expect((await failed12(mutate)).toSorted()).toEqual([...names].toSorted());
  });

  it("fails a commitment signed by another key than the pinned signer", async () => {
    const other = seedConfig({
      runtimeSigner: `0x${"12".repeat(20)}`,
      recordEndpoint: undefined,
    });
    expect(await failed12(undefined, { config: other })).toEqual(["signature"]);
  });

  it("takes the domain and the signer from the configuration, whatever the body names", async () => {
    // The body names a registry no pin has: the page does not adopt it.
    const report = await run(
      await seededBookBody(b => {
        commitmentOf(b)["registryAddress"] = `0x${"99".repeat(20)}`;
        commitmentOf(b)["registryChainId"] = 31337;
      }),
    );
    expect(check(report, 12).status).toBe("mismatch");
    expect(failing(report, 12)).toEqual(["registry domain"]);
  });

  it("selects an earlier pair the document lists, by the domain the commitment names", async () => {
    const earlier = seedConfig({
      drawRegistryDomain: {
        chainId: 31337,
        verifyingContract: `0x${"77".repeat(20)}`,
      },
      recordEndpoint: undefined,
      earlierPins: [
        {
          runtimeSigner: "0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF",
          registryDomain: {
            chainId: 31337,
            verifyingContract: "0x1111111111111111111111111111111111111111",
          },
          drawRegistryDomain: {
            chainId: 31337,
            verifyingContract: "0x2222222222222222222222222222222222222222",
          },
        },
      ],
      runtimeSigner: `0x${"12".repeat(20)}`,
    });
    const report = await run(
      await seededBookBody(b => {
        commitmentOf(b)["registryAddress"] =
          "0x2222222222222222222222222222222222222222";
        commitmentOf(b)["registryChainId"] = 31337;
      }),
      { config: earlier },
    );
    expect(check(report, 12).status).toBe("matches");
  });

  it("fails an opening record that disagrees with the commitment", async () => {
    // The record's `H(s)` word (word 7) differs: its hash is no longer the commitment's either.
    const report = await run(
      await seededBookBody(b => {
        const record = String(seeded(b)["openingRecord"]);
        const at = 2 + 7 * 64;
        seeded(b)["openingRecord"] =
          `${record.slice(0, at)}${"ab".repeat(32)}${record.slice(at + 64)}`;
      }),
    );
    expect(failing(report, 12)).toEqual(["record secretHash"]);
  });

  it.each([
    ["target source", 8, "ab".repeat(32), "record target source (player-seed)"],
    ["target chainId", 9, "00".repeat(31) + "01", "record target chainId"],
    [
      "target blockNumber",
      10,
      "00".repeat(31) + "05",
      "record target blockNumber",
    ],
    ["merkleRoot", 12, "ab".repeat(32), "record merkleRoot"],
    ["entryCount", 13, "00".repeat(31) + "09", "record entryCount"],
    ["totalWeight", 14, "00".repeat(31) + "09", "record totalWeight"],
  ])(
    "fails a draw record whose %s is not player-seed's or the body's",
    async (_, word, value, name) => {
      const report = await run(
        await seededBookBody(b => {
          const record = String(seeded(b)["openingRecord"]);
          const at = 2 + word * 64;
          seeded(b)["openingRecord"] =
            `${record.slice(0, at)}${value}${record.slice(at + 64)}`;
        }),
      );
      expect(failing(report, 12)).toContain(name);
    },
  );

  it("is not run without a commitment", async () => {
    const body = await seededBookBody(b => {
      delete seeded(b)["commitment"];
    });
    const report = await run(body);
    expect(check(report, 12).status).toBe("mismatch");
    expect(check(report, 12).note).toMatch(/no commitment/u);
  });
});

const failed13 = async (mutate: (body: Json) => void) =>
  failing(await run(await seededBookBody(mutate)), 13);

describe("check 13, the start", () => {
  it("fails a start signed by another key than the commitment's", async () => {
    // The commitment's own signature is a signature of the engine's key.
    expect(
      await failed13(b => {
        rec(startsOf(b)[0]?.["start"])["signature"] =
          commitmentOf(b)["signature"];
      }),
    ).toEqual(["start 1 signer"]);
  });

  it("fails a start that names another commitment, another digest, or another round", async () => {
    expect(
      await failed13(b => {
        rec(startsOf(b)[0]?.["start"])["commitment"] = HASH("12");
      }),
    ).toContain("start 1 commitment");
    expect(
      await failed13(b => {
        rec(startsOf(b)[0]?.["start"])["digest"] = HASH("12");
      }),
    ).toEqual(["start 1 digest"]);
    expect(
      await failed13(b => {
        rec(startsOf(b)[0]?.["start"])["round"] = HASH("12");
      }),
    ).toContain("start 1 round");
  });

  it("is not checked when the engine published no start", async () => {
    const report = await run(
      await seededBookBody(b => {
        seeded(b)["starts"] = [];
      }),
    );
    expect(check(report, 13).status).toBe("not-checked");
    expect(check(report, 15).status).toBe("not-checked");
  });
});

describe("check 14, the seed parts", () => {
  it("fails seed parts that do not rebuild the committed hash, on the engine's copy", async () => {
    const report = await run(
      await seededBookBody(b => {
        rec(startsOf(b)[0]?.["start"])["typed"] = "0x01";
      }),
    );
    expect(failing(report, 14)).toEqual([
      "playerSeedHash (the engine's accepted start)",
    ]);
  });

  it("fails the player's own parts when they are not the committed ones", async () => {
    const link = bookLink({ typed: "other" });
    const report = await run(await seededBookBody(), { link });
    expect(failing(report, 14)).toEqual([
      "playerSeedHash (your own seed parts)",
    ]);
  });

  it("is not checked when there is neither an accepted start nor evidence", async () => {
    const report = await run(
      await seededBookBody(b => {
        seeded(b)["starts"] = [];
      }),
    );
    expect(check(report, 14).status).toBe("not-checked");
  });
});
