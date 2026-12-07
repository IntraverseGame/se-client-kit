// Test-only: book and Solana rounds that say something was not established
// (V-30).

import { MESSAGES as M } from "../messages.ts";
import { verifyRound } from "../verify-round.ts";
import type { Case } from "./not-established.ts";
import { ROUND_ID } from "./rounds.ts";
import { startBody } from "./signed-start-round.ts";
import { runStart } from "./signed-start-run.ts";
import { URLS } from "./solana-read.ts";
import { both, mixedConfig, solanaEvidence } from "./solana-round.ts";
import {
  agreeing,
  NEXT,
  skipping,
  SLOT,
  solanaFake,
  type SolanaScript,
  VALUE_B,
} from "./solana-rpc.ts";
import { asRecord } from "./verify-body.ts";

const solana = async (endpoints: Record<string, SolanaScript>) =>
  verifyRound(
    solanaFake(endpoints).deps,
    { ...mixedConfig, environment: "preview", minRpcQuorum: 1 },
    await solanaEvidence("won"),
    ROUND_ID,
  );

const startWithout = async (change: (body: Record<string, unknown>) => void) =>
  runStart((await startBody({}, change)).body);

const RESULT_HASH = `book.resultHash: ${M["check.notChecked"]}`;
const silent: SolanaScript = {
  genesis: { status: 503 },
  blocks: { [String(SLOT)]: { status: 503 } },
};

export const BOOK_CASES: readonly Case[] = [
  [
    "a signed start without book.resultHash",
    () =>
      startWithout(body => {
        Reflect.deleteProperty(asRecord(body["book"]), "resultHash");
      }),
    [RESULT_HASH],
  ],
  [
    "a signed start whose result hash cannot be recomputed",
    () =>
      startWithout(body => {
        Reflect.deleteProperty(body, "payout");
      }),
    [RESULT_HASH],
  ],
  [
    "a skipped Solana slot",
    () => solana(both(skipping(VALUE_B.base58))),
    [
      `slot ${String(SLOT)} was skipped; the value is the block at slot ${String(NEXT)}`,
    ],
  ],
  [
    "a silent endpoint beside a passing quorum",
    () => solana({ [URLS[0] ?? ""]: agreeing(), [URLS[1] ?? ""]: silent }),
    ["s1: genesis hash: no answer", "s1: block value: no answer"],
  ],
];
