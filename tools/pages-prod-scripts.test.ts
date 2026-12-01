import { createHash } from "node:crypto";
import { rmSync } from "node:fs";

import { afterEach, describe, expect, it } from "vitest";

import {
  directories,
  type Outcome,
  REPOSITORY,
  runWith,
  SHA,
} from "./fixtures/prod-step-run.ts";
import { prod, stepRun } from "./release-workflow-lines.ts";

// The production deploy's `prod-verify` job (.github/workflows/pages-prod.yml;
// ADR-009, decision 3), run as Actions runs it (tools/fixtures/workflow-step.ts)
// with a stub `gh`: it checks the release's tar against its `.sha256` and
// verifies its attestation from the tag's commit. `release-check` is in
// tools/pages-prod-release-check.test.ts.

const TAG = "@intraverse/se-client-wrapper@1.0.0";
const TAR = "se-client-wrapper-1.0.0.tar";

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("prod-verify", () => {
  const script = stepRun(
    "prod-verify",
    "Download and verify the release",
    prod,
  );
  const BYTES = "the Wrapper's tar\n";
  const HEX = createHash("sha256").update(BYTES).digest("hex");

  // `gh release download` copies the release's files into the working
  // directory; `gh attestation verify` fails when the file `attest-fails`
  // exists.
  const GH = `#!/bin/sh
set -eu
echo "gh $*" >> "$STUB_DIR/calls"
case "$1 $2" in
  "release download")
    cp "$STUB_DIR/asset.tar" "./${TAR}"
    cp "$STUB_DIR/asset.sha256" "./${TAR}.sha256" ;;
  "attestation verify")
    [ -e "$STUB_DIR/attest-fails" ] && { echo "verification failed" >&2; exit 1; }
    echo "verified" ;;
  *) echo "unexpected call: $*" >&2; exit 2 ;;
esac
`;

  const verify = (files: Readonly<Record<string, string>> = {}): Outcome =>
    runWith(
      script,
      { gh: GH },
      {
        "asset.tar": BYTES,
        "asset.sha256": `${HEX}  ${TAR}\n`,
        ...files,
      },
      { RELEASE_TAG: TAG, COMMIT: SHA, GH_TOKEN: "unused" },
    );

  it("downloads the tar by tag, checks it, verifies its attestation from the tag's commit, and outputs its digest", () => {
    const outcome = verify();
    expect(outcome.status).toBe(0);
    expect(outcome.result).toBe(
      `wrapper-digest=sha256:${HEX}\nwrapper-file-name=${TAR}\n`,
    );
    expect(outcome.calls.split("\n").filter(Boolean)).toEqual([
      `gh release download ${TAG} --repo ${REPOSITORY} --pattern ${TAR} --pattern ${TAR}.sha256`,
      `gh attestation verify ${TAR} --repo ${REPOSITORY} --signer-workflow ${REPOSITORY}/.github/workflows/release.yml --source-ref refs/heads/main --source-digest ${SHA} --deny-self-hosted-runners`,
    ]);
  });

  it("refuses a .sha256 that names another file", () => {
    const outcome = verify({ "asset.sha256": `${HEX}  other.tar\n` });
    expect(outcome.status).toBe(1);
    expect(outcome.output).toContain(`${TAR}.sha256 does not name ${TAR}.`);
    expect(outcome.calls).not.toContain("attestation");
  });

  it("refuses a tar that does not match its .sha256", () => {
    const outcome = verify({ "asset.tar": "other bytes\n" });
    expect(outcome.status).not.toBe(0);
    expect(outcome.calls).not.toContain("attestation");
    expect(outcome.result).toBe("");
  });

  it("refuses a tar whose attestation does not verify", () => {
    const outcome = verify({ "attest-fails": "" });
    expect(outcome.status).not.toBe(0);
    expect(outcome.output).toContain("verification failed");
    expect(outcome.result).toBe("");
  });
});
