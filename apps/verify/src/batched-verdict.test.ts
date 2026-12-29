// VT-29: the verdict of a whole batched round, over records the engine signed
// and put on chain but that say something else than the round (V-23, V-46,
// V-47).

import {
  domainSeparator,
  hashPlayerCancel,
  typedDataDigest,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import {
  CANCELED,
  cancelRecords,
  canceledRound,
  failedChecks,
  runBatched,
  winAuthorization,
  winClosed,
  winRecords,
  WON,
  wonRound,
} from "./fixtures/batched-plays.ts";
import {
  keccakWords,
  NO_ROOT,
  rootAnswer,
} from "./fixtures/batched-records.ts";
import {
  batchedConfigRound,
  configChain,
  configHashes,
} from "./fixtures/batched-rounds.ts";
import {
  ACTION_KEY,
  RUNTIME_KEY,
  seedCase,
} from "./fixtures/player-seed-case.ts";
import { check, failing } from "./fixtures/player-seed-run.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { RECORDS } from "./messages-records.ts";

const { created, ready, round } = configHashes();

const withAuthorization = (records: unknown) =>
  wonRound(records, body => {
    Object.assign(body, { closeAuthorization: winAuthorization() });
  });

const settledOffChain = (more: Record<string, unknown> = {}) => ({
  settledOffChain: true,
  ...more,
});

const run20 = async (evidence: Parameters<typeof runBatched>[0]) => {
  const report = await runBatched(evidence);
  expect(failedChecks(report)).toEqual([20]);
  return failing(report, 20);
};

const uncancelled = (records: unknown) =>
  canceledRound(records, body => {
    Object.assign(body, { actions: [], transcriptHash: undefined });
  });

const cancelWith = (
  change: Record<string, unknown>,
  more: Record<string, unknown> = {},
) =>
  canceledRound(cancelRecords(), body => {
    const [cancel]: readonly unknown[] = Array.isArray(body["actions"])
      ? body["actions"]
      : [];
    Object.assign(body, {
      ...more,
      actions: [{ ...asRecord(cancel), ...change }],
    });
  });

const cancelOver = (previous: `0x${string}`) => {
  const message = { action: "cancel", path: [], sequence: 1, previous };
  const hash = hashPlayerCancel({ ...message, round });
  const separator = domainSeparator(seedCase("config").domain);
  const signature = ACTION_KEY.sign(typedDataDigest(separator, hash));
  return { hash, served: { ...message, kind: "cancel", signature } };
};

const inPlay = (records: unknown) =>
  batchedConfigRound(records, body => {
    Object.assign(body, { status: "active", reveal: undefined });
    delete body["seedHash"];
  });

describe("an honest batched round", () => {
  it("matches a win and a player's cancel", async () => {
    for (const evidence of [wonRound(), canceledRound()]) {
      // oxlint-disable-next-line no-await-in-loop -- two rounds, one after the other
      const report = await runBatched(evidence);
      expect(report.verdict.kind).toBe("matches");
      expect(check(report, 10).status).toBe("matches");
      expect(check(report, 20).status).toBe("matches");
    }
  });
});

describe("the closed statement beside a close authorization (V-23)", () => {
  it("fails a recorded payout of 0 beside an authorization of the real one", async () => {
    const report = await runBatched(withAuthorization(winRecords("0")));
    expect(failedChecks(report)).toContain(10);
    expect(failing(report, 10)).toEqual([
      RECORDS.closeAuthorization,
      RECORDS.closePayout,
    ]);
  });

  it("fails a batched body with an authorization, though the two agree", async () => {
    for (const records of [
      winRecords(),
      winRecords("0", { extra: { statements: [], close: undefined } }),
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- two bodies, one after the other
      const report = await runBatched(withAuthorization(records));
      expect(failing(report, 10)).toEqual([RECORDS.closeAuthorization]);
    }
  });

  it("checks the statement of a per_round body too", async () => {
    const report = await runBatched(
      withAuthorization(winRecords("0", { extra: { form: "per_round" } })),
    );
    expect(failing(report, 10)).toEqual([RECORDS.closePayout]);
  });

  it("fails a closed statement served without its values", async () => {
    const report = await runBatched(
      wonRound(winRecords(undefined, { extra: { close: undefined } })),
    );
    expect(failing(report, 10)).toEqual([RECORDS.closeEvidence]);
  });
});

describe("a round said to be settled off chain (V-47, item 4)", () => {
  it("fails a player's cancel whose record was withheld", async () => {
    const withheld = cancelRecords({ hashes: { created, ready } });
    const evidence = canceledRound(withheld, body => {
      Object.assign(body, settledOffChain());
    });
    expect(await run20(evidence)).toEqual(["settledOffChain"]);
  });

  it("fails a signed cancel that was never put in a batch", async () => {
    const unsealed = cancelRecords({ proven: ["ready"] });
    const evidence = canceledRound(unsealed, body => {
      Object.assign(body, settledOffChain());
    });
    expect(await run20(evidence)).toEqual(["settledOffChain"]);
  });

  it.each([
    ["a win", {}],
    ["a round in play", { status: "active" }],
    ["a refusal", { status: "idle", rejectCode: "LIMIT" }],
    [
      "a void no person made",
      { status: "idle", voidReason: "ENTROPY_TIMEOUT" },
    ],
  ])("fails %s", async (_, more) => {
    const evidence = wonRound(
      cancelRecords({ hashes: { created, ready } }),
      body => {
        Object.assign(body, settledOffChain(more));
      },
    );
    expect(failing(await runBatched(evidence), 20)).toEqual([
      "settledOffChain",
    ]);
  });

  it.each(["ROOT_LOST", "STAFF_CANCELLED"])(
    "ends at ready for the staff void %s, and not beside a canceled statement",
    async voidReason => {
      const voided = (records: unknown) =>
        batchedConfigRound(records, body => {
          Object.assign(
            body,
            settledOffChain({ status: "idle", voidReason, payout: undefined }),
          );
        });
      const honest = await runBatched(
        voided(cancelRecords({ hashes: { created, ready } })),
      );
      expect(check(honest, 20).status).toBe("matches");
      const both = await runBatched(voided(cancelRecords()));
      expect(failing(both, 20)).toContain("settledOffChain");
    },
  );
});

describe("a hash the page cannot build (V-47)", () => {
  const lost = configChain({ rootOf: NO_ROOT });
  const voided = configChain({ rootOf: rootAnswer(12, 2, true) });

  it("stops a pass, and hides no missing or voided root", async () => {
    const evidence = uncancelled(cancelRecords());
    const read = check(await runBatched(evidence), 20);
    expect(read.status).toBe("not-checked");
    expect(read.note).toContain(RECORDS.notBuilt);
    expect(check(await runBatched(evidence, lost), 20).note).toBe(RECORDS.late);
    expect(check(await runBatched(evidence, voided), 20).note).toBe(
      RECORDS.isVoid,
    );
  });

  it.each([
    ["cancelled", {}],
    ["voided", { status: "idle", voidReason: "expired" }],
    ["refused", { status: "idle", rejectCode: "LIMIT" }],
  ])(
    "builds the canceled hash of a %s round only from a cancel its action key signed",
    async (_, more) => {
      const honest = await runBatched(cancelWith({}, more));
      expect(check(honest, 20).status).toBe("matches");
      const other = await runBatched(
        cancelWith({ signature: RUNTIME_KEY.sign(ready) }, more),
      );
      expect(check(other, 20).status).toBe("not-checked");
      expect(check(other, 20).note).toContain(RECORDS.notBuilt);
    },
  );

  it("builds no canceled hash from a cancel signed over another transcript", async () => {
    const { hash, served } = cancelOver(created);
    const records = cancelRecords({
      hashes: { created, ready, canceled: keccakWords(ready, hash) },
    });
    const evidence = canceledRound(records, body => {
      Object.assign(body, { actions: [served], transcriptHash: hash });
    });
    const read = check(await runBatched(evidence), 20);
    expect(read.status).toBe("not-checked");
    expect(read.note).toContain(RECORDS.notBuilt);
  });

  it("fails a ready statement served without its seed hash", async () => {
    const hashes = { created, ready };
    const honest = await runBatched(inPlay(cancelRecords({ hashes })));
    expect(check(honest, 20).status).toBe("matches");
    const report = await runBatched(
      inPlay(cancelRecords({ hashes, extra: { seedHash: undefined } })),
    );
    expect(failing(report, 20)).toEqual(["records.seedHash"]);
  });

  it("fails a closed and a canceled statement of a round that has not ended", async () => {
    const closed = inPlay(winRecords(undefined, { proven: ["ready"] }));
    expect(failing(await runBatched(closed), 20)).toEqual(["record kind"]);
    const canceled = inPlay(cancelRecords({ proven: ["ready"] }));
    expect(failing(await runBatched(canceled), 20)).toEqual(["record kind"]);
  });

  it("fails both together, whatever the round's end", async () => {
    const both = winRecords(undefined, {
      hashes: { created, ready, closed: winClosed(WON), canceled: CANCELED },
      proven: ["closed"],
    });
    for (const evidence of [wonRound(both), canceledRound(both)]) {
      // oxlint-disable-next-line no-await-in-loop -- two rounds, one after the other
      const report = await runBatched(evidence);
      expect(failing(report, 20)).toContain("record kind");
    }
  });
});
