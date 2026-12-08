// VT-23: check 20 of a config round (V-39): a Ready record, and a round settled off chain.

import { configTranscriptRoot } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { checkRecord, SETTLED_OFF_CHAIN } from "./contract-record.ts";
import { SEED_ROUND_ID } from "./fixtures/player-seed-case.ts";
import { seedConfig } from "./fixtures/player-seed-config.ts";
import { seededConfigEvidence } from "./fixtures/player-seed-round.ts";
import { clock, inside, rpc, word } from "./fixtures/record-rpc.ts";
import { factsOf } from "./player-seed-facts.ts";

describe("a config round's hashes", () => {
  it("passes a Ready config record, and fails one that holds another hash", async () => {
    const evidence = seededConfigEvidence();
    const facts = factsOf(seedConfig(), evidence, SEED_ROUND_ID);
    const created = facts.record?.hash as `0x${string}`;
    const seedHash = evidence.fairnessProof?.seedHash as `0x${string}`;
    const answer = (evidenceHash: string, key = facts.commitment?.actionKey) =>
      `0x${word(2)}${word(1)}${word(0)}${word(0)}${word(1_800_000_000)}${word(BigInt(key as string))}${evidenceHash.slice(2)}${"00".repeat(32)}`;
    const run = (hash: string, key?: string) =>
      checkRecord(
        { fetch: rpc(answer(hash, key)).fetch, clock, now: () => inside },
        facts,
        seedHash,
      );
    expect((await run(configTranscriptRoot(created, seedHash))).status).toBe(
      "matches",
    );
    expect((await run(created)).status).toBe("mismatch");
    // The record names another action key than the commitment.
    expect(
      (
        await run(
          configTranscriptRoot(created, seedHash),
          `0x${"12".repeat(20)}`,
        )
      ).status,
    ).toBe("mismatch");
  });

  it("ties a Canceled record to the player's cancel: the hash must be the transcript's, and the engine must say cancelled", async () => {
    const evidence = seededConfigEvidence();
    const base = factsOf(seedConfig(), evidence, SEED_ROUND_ID);
    const created = base.record?.hash as `0x${string}`;
    const seedHash = evidence.fairnessProof?.seedHash as `0x${string}`;
    const ready = configTranscriptRoot(created, seedHash);
    const last = `0x${"5a".repeat(32)}` as const;
    const run = (hash: string, status: string) => {
      const facts = factsOf(
        seedConfig(),
        {
          ...evidence,
          status,
          actions: [{ kind: "cancel" }],
          transcriptHash: last,
        } as never,
        SEED_ROUND_ID,
      );
      const answer = `0x${word(4)}${word(1)}${word(0)}${word(0)}${word(1_800_000_000)}${word(BigInt(facts.commitment?.actionKey as string))}${hash.slice(2)}${"00".repeat(32)}`;
      return checkRecord(
        { fetch: rpc(answer).fetch, clock, now: () => inside },
        facts,
        seedHash,
      );
    };
    // `keccak256(ready ‖ T_1)` is what the record holds.
    const held = configTranscriptRoot(ready, last);
    expect((await run(held, "canceled")).status).toBe("matches");
    expect((await run(created, "canceled")).status).toBe("mismatch");
    expect((await run(held, "won")).status).toBe("mismatch");
  });

  it("says a round settled off chain stays open on chain, as information and no failure", async () => {
    const evidence = seededConfigEvidence();
    const created = factsOf(seedConfig(), evidence, SEED_ROUND_ID).record
      ?.hash as `0x${string}`;
    const seedHash = evidence.fairnessProof?.seedHash as `0x${string}`;
    const ready = configTranscriptRoot(created, seedHash);
    const run = (settledOffChain: boolean) => {
      const facts = factsOf(
        seedConfig(),
        { ...evidence, settledOffChain },
        SEED_ROUND_ID,
      );
      const answer = `0x${word(2)}${word(1)}${word(0)}${word(0)}${word(1_800_000_000)}${word(BigInt(facts.commitment?.actionKey as string))}${ready.slice(2)}${"00".repeat(32)}`;
      return checkRecord(
        { fetch: rpc(answer).fetch, clock, now: () => inside },
        facts,
        seedHash,
      );
    };
    const off = await run(true);
    expect(off.status).toBe("matches");
    expect(off.note).toBe(SETTLED_OFF_CHAIN);
    expect((await run(false)).note).toBeUndefined();
  });
});
