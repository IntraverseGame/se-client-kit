// CLI: `pnpm run contracts:drift`, run by .github/workflows/contracts-drift.yml
// (specs/client-kit/the-contracts-drift-job.md). Not part of `pnpm check`: it
// reaches the network. It reads the lock and writes nothing but the job summary.

import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { report } from "./contracts-drift-report.ts";
import { runDrift } from "./contracts-drift-run.ts";
import { readLock } from "./contracts-lock.ts";

const { entries, problems } = readLock(
  join(import.meta.dirname, "..", "packages", "contracts"),
);
if (problems.length > 0 || entries.length === 0) {
  console.error(
    "contracts.lock.json cannot be read; run pnpm check:contracts.",
  );
  process.exitCode = 1;
} else {
  const results = await runDrift(entries, process.env, fetch, ms => sleep(ms));
  const { log, summary, annotations, failed } = report(results);
  for (const line of log) console.log(line);
  for (const annotation of annotations) console.log(annotation);
  const summaryFile = process.env["GITHUB_STEP_SUMMARY"];
  if (summaryFile !== undefined && summaryFile !== "")
    appendFileSync(summaryFile, summary);
  else console.log(summary);
  process.exitCode = failed ? 1 : 0;
}
