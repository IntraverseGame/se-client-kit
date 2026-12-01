// What the `contracts-drift` job writes: the run log, the job summary, and the annotations.

import type { Result } from "./contracts-drift-run.ts";
import {
  type Finding,
  type Kind,
  KINDS,
  type Severity,
  SEVERITY,
} from "./contracts-drift.ts";

const MAX_ROWS = 100;

export type Report = {
  readonly log: string[];
  readonly summary: string;
  readonly annotations: string[];
  readonly failed: boolean;
};

const short = (hash: string | undefined): string => hash?.slice(0, 12) ?? "-";

const count = (findings: readonly Finding[], kind: Kind): number =>
  findings.filter(finding => finding.kind === kind).length;

const ANNOTATION: Readonly<Record<Severity, string>> = {
  failure: "error",
  warning: "warning",
  notice: "notice",
};

/**
 * The run log (one line per finding, each starting with the environment label,
 * so none can start a workflow command), the job summary, and one annotation
 * per environment and kind. Annotations are fixed text and counts; a name or a
 * hash from the manifest appears only in the log and the summary, after the
 * manifest passed its checks.
 */
export const report = (results: readonly Result[]): Report => {
  const log: string[] = [];
  const annotations: string[] = [];
  const sections: string[] = ["# Contracts drift"];
  let failed = false;
  for (const result of results) {
    const { label } = result;
    sections.push(`## ${label}`);
    if (result.status === "skipped") {
      const line = `${label}: skipped, ${result.variable} is not set`;
      log.push(line);
      annotations.push(`::notice::${line}`);
      sections.push("Skipped: its origin variable is not set.");
      continue;
    }
    if (result.status === "unreadable") {
      failed = true;
      const line = `${label}: could not check, ${result.problem}`;
      log.push(line);
      annotations.push(`::error::${line}`);
      sections.push(`Could not check: ${result.problem}.`);
      continue;
    }
    sections.push(
      `${String(result.inSync)} in sync. ` +
        KINDS.map(
          kind => `${String(count(result.findings, kind))} ${kind}`,
        ).join(", ") +
        ".",
    );
    for (const kind of KINDS) {
      const n = count(result.findings, kind);
      if (n === 0) continue;
      if (SEVERITY[kind] === "failure") failed = true;
      annotations.push(
        `::${ANNOTATION[SEVERITY[kind]]}::${label}: ${String(n)} ${kind}; see the job summary and the run log`,
      );
    }
    for (const finding of result.findings)
      log.push(
        `${label}: ${finding.kind} ${finding.name} kit=${short(finding.kit)} served=${short(finding.served)}`,
      );
    const rows = result.findings
      .slice(0, MAX_ROWS)
      .map(
        finding =>
          `| ${finding.kind} | \`${finding.name}\` | ${short(finding.kit)} | ${short(finding.served)} |`,
      );
    if (rows.length > 0)
      sections.push(
        [
          "| Finding | Name | Kit | Served |",
          "| --- | --- | --- | --- |",
          ...rows,
        ].join("\n"),
      );
    if (result.findings.length > MAX_ROWS)
      sections.push(
        `The list is incomplete: ${String(result.findings.length - MAX_ROWS)} more findings are in the run log only.`,
      );
  }
  return { log, summary: `${sections.join("\n\n")}\n`, annotations, failed };
};
