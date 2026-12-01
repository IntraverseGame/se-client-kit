import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { runStep } from "./fixtures/workflow-step.ts";
import { prod, stepEnv, stepRun } from "./release-workflow-lines.ts";

// The production deploy's "Check and unpack the artifacts" step
// (.github/workflows/pages-prod.yml; ADR-009, amendment note of 2026-11-30),
// run as Actions runs it (tools/fixtures/workflow-step.ts): after the tar is
// unpacked, its version is held to the tag's. The tar's own files record no
// version, so the version is the file name `prod-verify` took from the tag and
// the Wrapper's `package.json` at the tag's commit (the job's checkout), which
// the release names its tar from. A dispatched tag then cannot deploy a tar
// the tag's commit did not make as that version.

const WRAPPER = "@intraverse/se-client-wrapper";
const VERSION = "1.4.2";
const TAG = `${WRAPPER}@${VERSION}`;
const NAME = `se-client-wrapper-${VERSION}.tar`;
const STEP = stepRun("deploy-prod", "Check and unpack the artifacts", prod);

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});
const scratch = (): string => {
  const made = mkdtempSync(join(tmpdir(), "pages-prod-unpack-"));
  directories.push(made);
  return made;
};
const write = (path: string, text: string): void => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
};
const digestOf = (path: string): string =>
  `sha256:${createHash("sha256").update(readFileSync(path)).digest("hex")}`;

type Options = {
  /** The Wrapper's `package.json` at the tag's commit, as text. */
  readonly manifest?: string;
  /** The tar's file name, which `prod-verify` takes from the tag. */
  readonly fileName?: string;
  readonly tag?: string;
};

const unpack = (options: Options = {}) => {
  const temp = scratch();
  const workspace = scratch();
  const fileName = options.fileName ?? NAME;
  const content = scratch();
  write(join(content, "index.html"), "wrapper\n");
  write(join(content, "headers.json"), "{}\n");
  write(join(content, "verify", "index.html"), "verify\n");
  const download = join(temp, "download");
  mkdirSync(download);
  const archive = join(download, fileName);
  const made = spawnSync("tar", ["-cf", archive, "-C", content, "."]);
  if (made.status !== 0) throw new Error("tar failed");
  write(join(download, "_worker.js"), "export default {};\n");
  write(join(download, "wrapper-environment-config.json"), "{}\n");
  write(join(download, "verifier-environment-config.json"), "{}\n");
  write(
    join(workspace, "apps", "wrapper", "package.json"),
    options.manifest ??
      `${JSON.stringify({ name: WRAPPER, version: VERSION })}\n`,
  );
  const result = runStep(STEP, scratch(), {
    env: {
      PATH: process.env["PATH"],
      RUNNER_TEMP: temp,
      GITHUB_WORKSPACE: workspace,
      GITHUB_STEP_SUMMARY: join(temp, "summary"),
      WRAPPER_DIGEST: digestOf(archive),
      WRAPPER_FILE_NAME: fileName,
      WORKER_DIGEST: digestOf(join(download, "_worker.js")),
      RELEASE_TAG: options.tag ?? TAG,
    },
  });
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
    laidOut: existsSync(join(temp, "sites", "verifier", "_worker.js")),
  };
};

describe("production's unpack step", () => {
  it("passes the env of the version check from the tag, which release-check checked", () => {
    expect(
      stepEnv("deploy-prod", "Check and unpack the artifacts", prod),
    ).toContain("RELEASE_TAG: ${{ needs.release-check.outputs.tag }}");
  });

  it("lays the sites out when the file name and the commit's package version are the tag's", () => {
    const result = unpack();
    expect(result).toEqual({
      status: 0,
      output: expect.any(String),
      laidOut: true,
    });
  });

  it.each([
    [
      "a package version at the tag's commit that is not the tag's",
      { manifest: `${JSON.stringify({ name: WRAPPER, version: "1.4.1" })}\n` },
    ],
    [
      "a package version with a prerelease suffix the tag lacks",
      {
        manifest: `${JSON.stringify({ name: WRAPPER, version: `${VERSION}-rc.1` })}\n`,
      },
    ],
    [
      "a package at that path that is not the Wrapper",
      { manifest: `${JSON.stringify({ name: "other", version: VERSION })}\n` },
    ],
    [
      "a package with no version",
      { manifest: `${JSON.stringify({ name: WRAPPER })}\n` },
    ],
    [
      "a tar whose file name is another version's",
      { fileName: "se-client-wrapper-1.4.1.tar" },
    ],
  ] as const)("refuses %s, laying nothing out", (_what, options) => {
    const result = unpack(options);
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      "::error::The release's version is not the tag's.\n",
    );
    expect(result.laidOut).toBe(false);
  });
});
