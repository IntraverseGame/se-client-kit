// Test-only. The two recorded rounds with a batched record, `verify/v1/batched-*`
// (vendored), run through the whole page with the contracts' own answers of the
// same recording (V-46, V-47).

import { verifyBodies } from "@intraverse/se-client-contracts/testing";

import type { RoundReport } from "../round-report.ts";
import { verifyByRuleSet } from "../verify-rule-set.ts";
import { seedConfig } from "./player-seed-config.ts";
import { read } from "./player-seed-run.ts";
import { clock } from "./record-rpc.ts";
import bookAnswers from "./recorded-chain/batched-book.json" with { type: "json" };
import configAnswers from "./recorded-chain/batched-config.json" with { type: "json" };
import { asRecord } from "./verify-body.ts";

type Json = Record<string, unknown>;

export const RECORDED_BATCHED = ["batched-config", "batched-book"] as const;
export type RecordedBatched = (typeof RECORDED_BATCHED)[number];

const registry = (verifyingContract: string) => ({
  chainId: 31337,
  verifyingContract,
});
/** The signer and the contracts of the stack the rounds were recorded on. */
const RECORDED_ON = {
  runtimeSigner: "0x953b37EcA89f080E23ABAC2E11e723f34DA2b330",
  registryDomain: registry("0xb81CA5CE239803ed7397bF5586f3EB80c430454b"),
  drawRegistryDomain: registry("0x34Ed9401ccCDd9Ac9e6D4a49cbe21F1734b00963"),
  recordRootRegistry: "0xe9Ded3b671A37469e4E9d34C485e16D4a349Fb9d",
};
const ANSWERS = {
  "batched-config": configAnswers,
  "batched-book": bookAnswers,
} as const;

export const recordedBody = (name: RecordedBatched): Json =>
  structuredClone(asRecord(verifyBodies.v1[name]));

const recordedChain = (name: RecordedBatched) => {
  const asked: string[] = [];
  const answer: typeof fetch = (_url, init) => {
    const request = asRecord(JSON.parse(String(init?.body)));
    const [call] = Array.isArray(request["params"]) ? request["params"] : [];
    const { to, data } = asRecord(call);
    asked.push(String(data).slice(0, 10));
    const found = ANSWERS[name].calls.find(
      known => known.to === String(to).toLowerCase() && known.data === data,
    );
    return Promise.resolve(
      new Response(
        JSON.stringify({ jsonrpc: "2.0", id: 1, result: found?.result }),
        { status: found === undefined ? 503 : 200 },
      ),
    );
  };
  return { asked, fetch: answer };
};

/** The page's whole run over a recorded round, `change` applied to its body. */
export const runRecordedBatched = async (
  name: RecordedBatched,
  change: (body: Json) => void = () => {},
): Promise<{
  readonly report: RoundReport;
  readonly asked: readonly string[];
}> => {
  const body = recordedBody(name);
  change(body);
  const net = recordedChain(name);
  const report = await verifyByRuleSet(
    { fetch: net.fetch, clock, now: () => Date.parse("2026-12-26T00:00:00Z") },
    seedConfig(RECORDED_ON),
    read(body),
    String(body["roundId"]),
    new AbortController().signal,
  );
  return { report, asked: net.asked };
};
