// The production deploy's script runner, shared by the tests of its jobs'
// steps: a step's `run:` script run as Actions runs it
// (tools/fixtures/workflow-step.ts), with stub executables first on PATH
// (tools/fixtures/stub-bin.ts) and data files next to them.

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { installStub } from "./stub-bin.ts";
import { runStep } from "./workflow-step.ts";

export const REPOSITORY = "owner/repository";
export const SHA = "a".repeat(40);

/** The scratch directories `runWith` made, for the test file to remove. */
export const directories: string[] = [];

export type Outcome = {
  readonly status: number | null;
  readonly output: string;
  readonly result: string;
  readonly calls: string;
};

export const runWith = (
  script: string,
  stubs: Readonly<Record<string, string>>,
  files: Readonly<Record<string, string>>,
  env: Readonly<Record<string, string>>,
): Outcome => {
  const directory = mkdtempSync(join(tmpdir(), "se-client-kit-prod-"));
  directories.push(directory);
  const bin = join(directory, "bin");
  const temp = join(directory, "runner");
  mkdirSync(bin);
  mkdirSync(temp);
  for (const [name, body] of Object.entries(stubs)) {
    installStub(bin, name, body);
  }
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(bin, name), content);
  }
  const output = join(directory, "github-output");
  writeFileSync(output, "");
  const summary = join(directory, "summary");
  const result = runStep(script, directory, {
    env: {
      PATH: `${bin}:${process.env["PATH"] ?? ""}`,
      STUB_DIR: bin,
      RUNNER_TEMP: temp,
      GITHUB_OUTPUT: output,
      GITHUB_STEP_SUMMARY: summary,
      GITHUB_REPOSITORY: REPOSITORY,
      GITHUB_SERVER_URL: "https://github.com",
      GITHUB_SHA: SHA,
      ...env,
    },
  });
  let calls = "";
  try {
    calls = readFileSync(join(bin, "calls"), "utf8");
  } catch {
    calls = "";
  }
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
    result: readFileSync(output, "utf8"),
    calls,
  };
};
