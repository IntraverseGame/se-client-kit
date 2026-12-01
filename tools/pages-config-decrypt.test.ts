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

import { afterEach, describe, expect, it, vi } from "vitest";

import { runStep } from "./fixtures/workflow-step.ts";
import { prod, stepRun, workflow } from "./release-workflow-lines.ts";

// The deploy jobs' "Check and decrypt the configuration documents" step
// (.github/workflows/pages.yml and pages-prod.yml; ADR-008 and ADR-009,
// amendment notes of 2026-11-30), run as Actions runs it
// (tools/fixtures/workflow-step.ts): the configuration jobs hand the documents
// on as encrypted artifacts (an Actions artifact of this public repository can
// be downloaded by anyone), so the deploy job checks each download against its
// job's digest, then decrypts it with the environment's key. The same script
// in both workflows. The config step that writes the files is in
// tools/pages-signer-config.test.ts.

const KEY = "0123456789abcdef".repeat(4);
const STEP = "Check and decrypt the configuration documents";
const SITES = ["wrapper", "verifier", "signer"] as const;

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});
const scratch = (): string => {
  const made = mkdtempSync(join(tmpdir(), "pages-config-decrypt-"));
  directories.push(made);
  return made;
};

const document = (site: string): string =>
  `${JSON.stringify({ environment: "preview", site })}\n`;

/** `openssl enc` as the configuration job runs it. */
const encrypt = (plaintext: string, key: string): Buffer => {
  const result = spawnSync(
    "openssl",
    [
      "enc",
      "-aes-256-cbc",
      "-pbkdf2",
      "-iter",
      "600000",
      "-salt",
      "-pass",
      "env:PAGES_CONFIG_KEY",
    ],
    {
      input: plaintext,
      env: { PATH: process.env["PATH"], PAGES_CONFIG_KEY: key },
    },
  );
  if (result.status !== 0) throw new Error("openssl enc failed");
  return result.stdout;
};

const digestOf = (bytes: Uint8Array): string =>
  `sha256:${createHash("sha256").update(bytes).digest("hex")}`;

type Options = {
  /** Plaintext of each site's document, by site; the default is its own. */
  readonly plaintext?: Partial<Record<(typeof SITES)[number], string>>;
  /** The key the files are encrypted with. */
  readonly encryptedWith?: string;
  /** Sites with no download and no digest. */
  readonly without?: readonly (typeof SITES)[number][];
  /** Replaces the digests the jobs output, by site. */
  readonly digests?: Partial<Record<(typeof SITES)[number], string>>;
  /** Overwrites a downloaded file's bytes after its digest was taken. */
  readonly tamper?: (typeof SITES)[number];
  readonly key?: string;
};

vi.setConfig({ testTimeout: 60_000 });

describe.each([
  ["pages.yml", "deploy-stage", workflow("pages.yml")],
  ["pages-prod.yml", "deploy-prod", prod],
] as const)("%s's decryption step", (_file, job, lines) => {
  const script = stepRun(job, STEP, lines);

  const decrypt = (options: Options = {}) => {
    const temp = scratch();
    const download = join(temp, "download");
    mkdirSync(download);
    const digests: Record<string, string> = {};
    for (const site of SITES) {
      if (options.without?.includes(site) === true) {
        digests[site] = "";
        continue;
      }
      const bytes = encrypt(
        options.plaintext?.[site] ?? document(site),
        options.encryptedWith ?? KEY,
      );
      digests[site] = options.digests?.[site] ?? digestOf(bytes);
      writeFileSync(
        join(download, `${site}-environment-config.json.enc`),
        options.tamper === site ? Buffer.from([...bytes, 0]) : bytes,
      );
    }
    const result = runStep(script, scratch(), {
      env: {
        PATH: process.env["PATH"],
        RUNNER_TEMP: temp,
        PAGES_CONFIG_KEY: options.key ?? KEY,
        WRAPPER_CONFIG_DIGEST: digests["wrapper"],
        VERIFIER_CONFIG_DIGEST: digests["verifier"],
        SIGNER_CONFIG_DIGEST: digests["signer"],
      },
    });
    const read = (site: string): string | undefined => {
      const path = join(download, `${site}-environment-config.json`);
      return existsSync(path) ? readFileSync(path, "utf8") : undefined;
    };
    return {
      status: result.status,
      output: `${result.stdout}${result.stderr}`,
      read,
    };
  };

  it("decrypts the three documents", () => {
    const result = decrypt();
    expect(result.status).toBe(0);
    for (const site of SITES) {
      expect(result.read(site)).toBe(document(site));
    }
  });

  it("decrypts the signing page's document only with its digest", () => {
    const result = decrypt({ without: ["signer"] });
    expect(result.status).toBe(0);
    expect(result.read("wrapper")).toBe(document("wrapper"));
    expect(result.read("signer")).toBeUndefined();
  });

  it("refuses a download that is not the one its job made, before decrypting anything of it", () => {
    const result = decrypt({ tamper: "verifier" });
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      "::error::The downloaded verifier-environment-config.json.enc is not the one its job made.\n",
    );
    expect(result.read("verifier")).toBeUndefined();
  });

  it.each(["", "sha256:xyz", `md5:${"a".repeat(32)}`])(
    "refuses the digest %j for a document it needs",
    digest => {
      const result = decrypt({ digests: { wrapper: digest } });
      expect(result.status).toBe(1);
      expect(result.output).toBe(
        "::error::No digest for wrapper-environment-config.json.\n",
      );
      expect(result.read("wrapper")).toBeUndefined();
    },
  );

  it("refuses files encrypted with another key, naming the file and never a key", () => {
    const other = "fedcba9876543210".repeat(4);
    const result = decrypt({ encryptedWith: other });
    expect(result.status).toBe(1);
    expect(result.output).toBe(
      "::error::The downloaded wrapper-environment-config.json.enc does not decrypt with PAGES_CONFIG_KEY.\n",
    );
    expect(result.output).not.toContain(KEY);
    expect(result.output).not.toContain(other);
    expect(result.read("wrapper")).toBeUndefined();
  });

  it("refuses an environment with no key", () => {
    const result = decrypt({ key: "" });
    expect(result.status).toBe(1);
    expect(result.output).toBe(
      "::error::The deploy environment has no PAGES_CONFIG_KEY.\n",
    );
  });

  it.each([
    [
      "a phrase of 32 or more characters",
      "a placeholder key of at least 32 characters",
    ],
    ["63 hexadecimal characters", "a".repeat(63)],
    ["65 hexadecimal characters", "a".repeat(65)],
    ["uppercase hexadecimal characters", "A".repeat(64)],
  ])(
    "refuses a key that is %s, before any download is read, never printing it",
    (_what, key) => {
      const result = decrypt({ key });
      expect(result.status).toBe(1);
      expect(result.output).toBe(
        "::error::The deploy environment's PAGES_CONFIG_KEY is not 64 lowercase hexadecimal characters.\n",
      );
      expect(result.output).not.toContain(key);
      expect(result.read("wrapper")).toBeUndefined();
    },
  );

  it.each(["[]\n", "null\n", '"text"\n', "not JSON\n"])(
    "refuses a decrypted document that is not a JSON object (%j)",
    plaintext => {
      const result = decrypt({ plaintext: { signer: plaintext } });
      expect(result.status).toBe(1);
      expect(result.output).toBe(
        "::error::The downloaded signer-environment-config.json.enc does not decrypt with PAGES_CONFIG_KEY.\n",
      );
    },
  );
});
