import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { INPUTS, SIGNER } from "./fixtures/pages-config-inputs.ts";
import { runStep } from "./fixtures/workflow-step.ts";
import { stepRun, workflow } from "./release-workflow-lines.ts";

// config-stage's "Build and validate the configuration documents" step
// (.github/workflows/pages.yml; ADR-008, amendment note of 2026-11-30), run
// as Actions runs it (tools/fixtures/workflow-step.ts) from the repository
// root: it writes the Wrapper's, the verifier's, and, with
// `PAGES_SIGNER_ORIGIN`, the signing page's documents, validates them, and
// hands them on encrypted with the environment's `PAGES_CONFIG_KEY` (an
// Actions artifact of this public repository can be downloaded by anyone),
// outputting the digests of the encrypted files and a fingerprint of the key.
// The deploy job's decryption is in tools/pages-config-decrypt.test.ts; the
// signing page's validator, in tools/pages-signer-config.test.ts.

const root = join(import.meta.dirname, "..");

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});
const scratch = (): string => {
  const made = mkdtempSync(join(tmpdir(), "pages-config-encrypt-"));
  directories.push(made);
  return made;
};

const KEY = "0123456789abcdef".repeat(4);

describe("config-stage's configuration step", { timeout: 60_000 }, () => {
  const STEP = stepRun(
    "config-stage",
    "Build and validate the configuration documents",
    workflow("pages.yml"),
  );

  /** Runs the step from the repository root, as the job does. */
  const run = (overrides: Readonly<Record<string, string>>) => {
    const temp = scratch();
    const output = join(temp, "github-output");
    writeFileSync(output, "");
    const result = runStep(STEP, scratch(), {
      cwd: root,
      env: {
        PATH: process.env["PATH"],
        RUNNER_TEMP: temp,
        GITHUB_OUTPUT: output,
        PAGES_CONFIG_KEY: KEY,
        ...INPUTS,
        ...overrides,
      },
    });
    const directory = join(temp, "pages-config");
    return {
      temp,
      status: result.status,
      logs: `${result.stdout}${result.stderr}`,
      outputs: readFileSync(output, "utf8").split("\n").filter(Boolean),
      files: existsSync(directory) ? readdirSync(directory).toSorted() : [],
    };
  };

  it("writes and checks the signing page's document, encrypts the three, and outputs their digests, with PAGES_SIGNER_ORIGIN", () => {
    const result = run({ PAGES_SIGNER_ORIGIN: SIGNER });
    expect(result.status).toBe(0);
    expect(result.files).toEqual([
      "signer-environment-config.json",
      "signer-environment-config.json.enc",
      "verifier-environment-config.json",
      "verifier-environment-config.json.enc",
      "wrapper-environment-config.json",
      "wrapper-environment-config.json.enc",
    ]);
    expect(result.logs).toContain(
      "Validated the signing page's configuration document.",
    );
    expect(result.outputs.map(line => line.split("=")[0])).toEqual([
      "wrapper-config-digest",
      "verifier-config-digest",
      "signer-config-digest",
      "key-check",
    ]);
    expect(result.logs).not.toContain("signer.example");
  });

  it("writes no signing page document, and no digest for one, without it", () => {
    const result = run({ PAGES_ACCEPT_PENDING_NOTICES: "true" });
    expect(result.status).toBe(0);
    expect(result.files).toEqual([
      "verifier-environment-config.json",
      "verifier-environment-config.json.enc",
      "wrapper-environment-config.json",
      "wrapper-environment-config.json.enc",
    ]);
    expect(result.outputs.map(line => line.split("=")[0])).toEqual([
      "wrapper-config-digest",
      "verifier-config-digest",
      "key-check",
    ]);
  });

  it("outputs the digest of each encrypted file, never of a document, and a fingerprint of the key, never the key", () => {
    const result = run({ PAGES_SIGNER_ORIGIN: SIGNER });
    const digestOf = (file: string): string =>
      createHash("sha256")
        .update(readFileSync(join(result.temp, "pages-config", file)))
        .digest("hex");
    const outputs = Object.fromEntries(
      result.outputs.map(line => line.split("=") as [string, string]),
    );
    for (const site of ["wrapper", "verifier", "signer"]) {
      expect(outputs[`${site}-config-digest`]).toBe(
        `sha256:${digestOf(`${site}-environment-config.json.enc`)}`,
      );
      expect(outputs[`${site}-config-digest`]).not.toBe(
        `sha256:${digestOf(`${site}-environment-config.json`)}`,
      );
    }
    expect(outputs["key-check"]).toBe(
      createHash("sha256")
        .update(`pages-config-key-check:${KEY}`)
        .digest("hex"),
    );
    expect(result.outputs.join("\n")).not.toContain(KEY);
    expect(result.logs).not.toContain(KEY);
  });

  it("leaves no document readable in an encrypted file, and the deploy job's step decrypts each to the document", () => {
    const result = run({ PAGES_SIGNER_ORIGIN: SIGNER });
    const config = join(result.temp, "pages-config");
    const deploy = scratch();
    const download = join(deploy, "download");
    mkdirSync(download);
    for (const site of ["wrapper", "verifier", "signer"]) {
      const file = `${site}-environment-config.json`;
      const encrypted = readFileSync(join(config, `${file}.enc`));
      expect(encrypted.includes("wrapper.example")).toBe(false);
      expect(encrypted.includes("environment")).toBe(false);
      writeFileSync(join(download, `${file}.enc`), encrypted);
    }
    const digests = Object.fromEntries(
      result.outputs.map(line => line.split("=") as [string, string]),
    );
    const decrypt = (key: string) =>
      runStep(
        stepRun(
          "deploy-stage",
          "Check and decrypt the configuration documents",
          workflow("pages.yml"),
        ),
        scratch(),
        {
          env: {
            PATH: process.env["PATH"],
            RUNNER_TEMP: deploy,
            PAGES_CONFIG_KEY: key,
            WRAPPER_CONFIG_DIGEST: digests["wrapper-config-digest"],
            VERIFIER_CONFIG_DIGEST: digests["verifier-config-digest"],
            SIGNER_CONFIG_DIGEST: digests["signer-config-digest"],
          },
        },
      );
    const wrong = decrypt("fedcba9876543210".repeat(4));
    expect(wrong.status).toBe(1);
    expect(wrong.stderr + wrong.stdout).toContain(
      "::error::The downloaded wrapper-environment-config.json.enc does not decrypt with PAGES_CONFIG_KEY.",
    );
    expect(decrypt(KEY).status).toBe(0);
    for (const site of ["wrapper", "verifier", "signer"]) {
      const file = `${site}-environment-config.json`;
      expect(readFileSync(join(download, file), "utf8")).toBe(
        readFileSync(join(config, file), "utf8"),
      );
    }
  });

  it("fails first, by name, without the key, and refuses anything but 64 lowercase hex characters, writing nothing", () => {
    const missing = run({ PAGES_CONFIG_KEY: "" });
    expect(missing.status).toBe(1);
    expect(missing.logs).toContain(
      "::error::The configuration environment has no PAGES_CONFIG_KEY",
    );
    expect(missing.files).toEqual([]);
    for (const key of [
      "x".repeat(63),
      "a placeholder key of at least 32 characters",
      "A".repeat(64),
      "a".repeat(65),
    ]) {
      const refused = run({ PAGES_CONFIG_KEY: key });
      expect(refused.status).toBe(1);
      expect(refused.logs).toContain(
        "::error::The configuration environment's PAGES_CONFIG_KEY is not 64 lowercase hexadecimal characters (openssl rand -hex 32).",
      );
      expect(refused.files).toEqual([]);
      expect(refused.logs).not.toContain(key);
    }
  });
});
