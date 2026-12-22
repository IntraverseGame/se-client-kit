import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { installStub } from "./fixtures/stub-bin.ts";
import { PUBLISHED_PACKAGES } from "./package-tarball.ts";
import {
  checkReleaseSize,
  packLibraries,
  prepareOut,
  scratchEnvironment,
} from "./release-steps.ts";

describe("scratchEnvironment", () => {
  const root = join(sep, "work", "kit");

  it("drops every variable that names a token, a secret, a key, or an auth value, and keeps PNPM_HOME", () => {
    const environment = scratchEnvironment(
      {
        GITHUB_TOKEN: "x",
        NODE_AUTH_TOKEN: "x",
        NPM_TOKEN: "x",
        ACTIONS_ID_TOKEN_REQUEST_URL: "x",
        ACTIONS_RUNTIME_TOKEN: "x",
        SOME_SECRET: "x",
        AWS_ACCESS_KEY_ID: "x",
        STRIPE_API_KEY: "x",
        SIGNING_PRIVATE_KEY: "x",
        deploy_key: "x",
        DB_PASSWORD: "x",
        npm_config_registry: "x",
        pnpm_config_store_dir: "x",
        npm_lifecycle_event: "x",
        WIREIT_PARENT: "x",
        HOME: "/home/user",
        PNPM_HOME: "/home/user/.pnpm",
      },
      root,
    );
    expect(environment).toEqual({
      HOME: "/home/user",
      PNPM_HOME: "/home/user/.pnpm",
      WIREIT_CACHE: "none",
      CI: "true",
      pnpm_config_verify_deps_before_run: "false",
    });
  });

  it("removes the repository's own node_modules/.bin from PATH", () => {
    const bin = join(root, "node_modules", ".bin");
    const other = join(sep, "usr", "bin");
    expect(
      scratchEnvironment({ PATH: [bin, other].join(delimiter) }, root)["PATH"],
    ).toBe(other);
  });

  it("turns wireit's cache and pnpm's install-before-run off, and adds the extra variables", () => {
    expect(
      scratchEnvironment(
        {
          WIREIT_CACHE: "github",
          pnpm_config_verify_deps_before_run: "install",
        },
        root,
        { TZ: "UTC" },
      ),
    ).toEqual({
      WIREIT_CACHE: "none",
      CI: "true",
      pnpm_config_verify_deps_before_run: "false",
      TZ: "UTC",
    });
  });
});

describe("prepareOut", () => {
  const root = join(import.meta.dirname, "..");

  it("refuses a directory inside the repository, or the repository itself", () => {
    expect(() => prepareOut(root, join(root, "release-out"))).toThrow(
      /outside the repository/u,
    );
    expect(() => prepareOut(root, root)).toThrow(/outside the repository/u);
  });

  it("refuses a directory that is not empty, and accepts an empty one", () => {
    const base = mkdtempSync(join(tmpdir(), "se-client-kit-out-"));
    try {
      const full = join(base, "full");
      mkdirSync(full);
      writeFileSync(join(full, "x"), "");
      expect(() => prepareOut(root, full)).toThrow(/must be empty/u);
      expect(prepareOut(root, join(base, "new"))).toBe(join(base, "new"));
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});

/** A root whose `apps/wrapper/dist/` holds `files`. */
const withDist = (files: Readonly<Record<string, Uint8Array>>): string => {
  const root = mkdtempSync(join(tmpdir(), "se-client-kit-size-"));
  const dist = join(root, "apps", "wrapper", "dist");
  mkdirSync(dist, { recursive: true });
  for (const [path, bytes] of Object.entries(files)) {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), bytes);
  }
  return root;
};

const text = (value: string): Uint8Array => new TextEncoder().encode(value);

describe("checkReleaseSize", () => {
  it("passes a built output within the budgets, each page measured apart", () => {
    const root = withDist({
      "index.html": text("<!doctype html>"),
      "assets/index.js": text("console.log(1);"),
      "verify/index.html": text("<!doctype html><title>v</title>"),
      "signer/index.html": text("<!doctype html><title>s</title>"),
    });
    try {
      const report = checkReleaseSize(root);
      expect(report.problems).toEqual([]);
      expect(report.rows.map(row => row.name)).toEqual([
        "wrapper output",
        "wrapper page, gzip",
        "verify output",
        "verify page, gzip",
        "signer output",
        "signer page, gzip",
      ]);
      expect(report.rows.map(row => row.bytes)).toEqual([
        30,
        expect.any(Number),
        31,
        expect.any(Number),
        31,
        expect.any(Number),
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reports a built output over the budget, nested files included", () => {
    const root = withDist({
      "index.html": new Uint8Array(1),
      "assets/big.js": new Uint8Array(376_832),
      "verify/index.html": new Uint8Array(1),
      "signer/index.html": new Uint8Array(1),
    });
    try {
      expect(checkReleaseSize(root).problems).toContain(
        "wrapper output: 376833 bytes, over its size budget of 376832 bytes by 1",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("does not count the verify page's bytes toward the Wrapper's budget", () => {
    const root = withDist({
      "index.html": new Uint8Array(1),
      "verify/index.html": new Uint8Array(1),
      "verify/assets/big.js": new Uint8Array(226_304),
      "signer/index.html": new Uint8Array(1),
    });
    try {
      expect(checkReleaseSize(root).problems).toEqual([
        "verify output: 226305 bytes, over its size budget of 226304 bytes by 1",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reports an empty dist/ as no release build", () => {
    const root = withDist({});
    try {
      expect(checkReleaseSize(root).problems).toEqual([
        "the Wrapper output has no index.html, so it is not a release build",
        "the Wrapper output has no verify/index.html, so it is not a release build",
        "the Wrapper output has no signer/index.html, so it is not a release build",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reports an output without the verify page", () => {
    const root = withDist({
      "index.html": text("<!doctype html>"),
      "signer/index.html": text("<!doctype html>"),
    });
    try {
      expect(checkReleaseSize(root).problems).toEqual([
        "the Wrapper output has no verify/index.html, so it is not a release build",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("reports a Wrapper that is not built, never a pass", () => {
    const root = mkdtempSync(join(tmpdir(), "se-client-kit-size-"));
    try {
      expect(checkReleaseSize(root).problems).toEqual([
        "wrapper output: not measured, so its size budget cannot pass",
        "wrapper page, gzip: not measured, so its size budget cannot pass",
        "verify output: not measured, so its size budget cannot pass",
        "verify page, gzip: not measured, so its size budget cannot pass",
        "signer output: not measured, so its size budget cannot pass",
        "signer page, gzip: not measured, so its size budget cannot pass",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("packLibraries", () => {
  // A stub `pnpm pack` that copies the manifest it is run on to
  // <destination>/<package>.seen, writes a tarball, and fails in the package
  // named by PACK_FAIL.
  const PNPM = `#!/bin/sh
name=$(basename "$PWD")
cp package.json "$3/$name.seen"
[ "$name" = "$PACK_FAIL" ] && exit 1
printf x > "$3/$name.tgz"
printf '{"filename":"%s/%s.tgz"}' "$3" "$name"
`;
  const MANIFEST =
    '{\n  "name": "x",\n  "version": "1.0.0",\n  "devDependencies": {\n    "y": "workspace:*"\n  }\n}\n';

  const setup = (): {
    root: string;
    destination: string;
    env: NodeJS.ProcessEnv;
  } => {
    const root = mkdtempSync(join(tmpdir(), "se-client-kit-pack-"));
    const bin = join(root, "bin");
    mkdirSync(bin);
    installStub(bin, "pnpm", PNPM);
    for (const name of PUBLISHED_PACKAGES) {
      mkdirSync(join(root, "packages", name), { recursive: true });
      writeFileSync(join(root, "packages", name, "package.json"), MANIFEST);
    }
    return {
      root,
      destination: join(root, "out"),
      env: { ...process.env, PATH: `${bin}:${process.env["PATH"] ?? ""}` },
    };
  };

  it("packs a manifest without devDependencies and restores the original", () => {
    const { root, destination, env } = setup();
    packLibraries(root, destination, { ...env, PACK_FAIL: "" });
    for (const name of PUBLISHED_PACKAGES) {
      expect(
        readFileSync(join(destination, `${name}.seen`), "utf8"),
      ).not.toContain("devDependencies");
      expect(
        readFileSync(join(root, "packages", name, "package.json"), "utf8"),
      ).toBe(MANIFEST);
    }
    rmSync(root, { recursive: true, force: true });
  });

  it("restores the manifest when the pack fails", () => {
    const { root, destination, env } = setup();
    expect(() =>
      packLibraries(root, destination, { ...env, PACK_FAIL: "signing" }),
    ).toThrow(/pnpm pack/u);
    expect(
      readFileSync(join(root, "packages", "signing", "package.json"), "utf8"),
    ).toBe(MANIFEST);
    rmSync(root, { recursive: true, force: true });
  });
});
