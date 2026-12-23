// VT-29: check 10, item 10, over the signed `closed` statement of a round with
// no close authorization (V-23).

import { createSigner, domainSeparator } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { batchedCloseOf } from "./batched-close.ts";
import { compare, settled } from "./check-result.ts";
import {
  keccakWords,
  noRecords,
  type RecordsInput,
} from "./fixtures/batched-records.ts";
import {
  batchedConfigRound,
  CLOSE,
  configHashes,
  configRecords,
  factsFor,
  RESULT_HASH,
  ZERO,
} from "./fixtures/batched-rounds.ts";
import { ENGINE_SIGNER, seedCase } from "./fixtures/player-seed-case.ts";
import { RECORDS } from "./messages-records.ts";
import { configChecks } from "./player-seed-config-checks.ts";
import type { CloseInputs, CloseItem } from "./signed-close-authorization.ts";

const { created, ready, round, seedHash } = configHashes();
const LAST = `0x${"1a".repeat(32)}` as const;
const PAYOUT = "49000000";
const hashOf = (payout: string, expired: boolean, last: string) =>
  keccakWords(
    ready,
    BigInt(payout).toString(16).padStart(64, "0"),
    (expired ? "1" : "0").padStart(64, "0"),
    last,
    RESULT_HASH,
  );

type Closing = {
  readonly payout?: string;
  readonly expired?: boolean;
  readonly last?: string;
};

const closing = (
  { payout = PAYOUT, expired = false, last = LAST }: Closing = {},
  signing: Partial<RecordsInput> = {},
) =>
  configRecords({
    hashes: { created, ready, closed: hashOf(payout, expired, last) },
    ...signing,
    extra: {
      close: {
        ...CLOSE,
        payout: { amount: payout, currency: "USD", decimals: 6 },
        expired,
        lastActionHash: last,
      },
      ...signing.extra,
    },
  });

const input: CloseInputs = {
  round,
  separator: domainSeparator(seedCase("config").domain),
  signer: ENGINE_SIGNER.toLowerCase(),
  lastHash: LAST,
  expired: false,
  bet: { value: 25_000_000n, decimals: 6, currency: "USD" },
  payout: "49 USD",
};
const item = (
  records: unknown,
  change: Partial<CloseInputs> = {},
): CloseItem => {
  const read = batchedCloseOf(factsFor(batchedConfigRound(records)));
  if (read === undefined) throw new TypeError("no closed record");
  return read(ready, { ...input, ...change });
};
const failed = (close: CloseItem): readonly string[] =>
  close.comparisons.filter(c => !c.matches).map(c => c.name);

describe("the closed statement", () => {
  it("fixes the last action, the payout, and the time-limit flag", () => {
    const close = item(closing());
    expect(failed(close)).toEqual([]);
    expect(close.complete).toBe(true);
    expect(close.unchecked).toEqual([RECORDS.closeResultHash]);
  });

  it.each([
    [
      "a payout the page did not recompute",
      closing({ payout: "49000001" }),
      [RECORDS.closePayout],
      true,
    ],
    [
      "a payout changed after it was signed",
      closing(
        {},
        { hashes: { created, ready, closed: hashOf("1", false, LAST) } },
      ),
      [RECORDS.closeEvidence],
      false,
    ],
    [
      "a time-limit flag the body does not state",
      closing({ expired: true }),
      [RECORDS.closeExpired],
      true,
    ],
    [
      "a last action that was dropped",
      closing({ last: `0x${"2b".repeat(32)}` }),
      [RECORDS.closeLast],
      false,
    ],
    [
      "another key",
      closing(
        {},
        {
          key: createSigner({
            random: length => new Uint8Array(length).fill(9),
          }),
        },
      ),
      [RECORDS.closeSignature],
      false,
    ],
    [
      "no closed statement",
      closing({}, { extra: { statements: [], proofs: [] } }),
      [RECORDS.closeSignature, RECORDS.closeEvidence],
      false,
    ],
  ])("names %s", (_, records, names, complete) => {
    const close = item(records);
    expect(failed(close)).toEqual(names);
    expect(close.complete).toBe(complete);
  });

  it("does not compare a payout the page did not recompute, and says so", () => {
    const close = item(closing(), { payout: undefined });
    expect(failed(close)).toEqual([]);
    expect(close.unchecked).toContain(RECORDS.closeNoPayout);
  });

  it("is absent for a round with no closed record", () => {
    expect(
      batchedCloseOf(factsFor(batchedConfigRound(noRecords("batched")))),
    ).toBeUndefined();
  });
});

const check10 = (records: unknown) =>
  configChecks(
    factsFor(batchedConfigRound(records)),
    true,
    settled(17, [compare("status", "lost", "lost")]),
    seedHash,
  ).find(c => c.id === 10);

describe("check 10 of a batched round", () => {
  it("fails a statement that names an action the body does not list", () => {
    const result = check10(closing());
    expect(result?.status).toBe("mismatch");
    expect(
      result?.comparisons.filter(c => !c.matches).map(c => c.name),
    ).toEqual([RECORDS.closeLast]);
  });

  it("is not checked for a statement over no action, as before", () => {
    expect(check10(closing({ payout: "0", last: ZERO }))?.status).toBe(
      "not-checked",
    );
  });
});
