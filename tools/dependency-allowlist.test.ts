import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import allowlist from "./allowed-dependencies.json" with { type: "json" };
import { findViolations, type Manifest } from "./dependency-allowlist.ts";

const repoRoot = join(import.meta.dirname, "..");

const root = (json: object): Manifest => ({ directory: "", json });
const pkg = (directory: string, json: object): Manifest => ({
  directory,
  json,
});

/** A manifest that declares `pixi.js`, an example-only dependency, in `field`. */
const example = (directory: string, field: string): Manifest =>
  pkg(directory, { name: directory, [field]: { "pixi.js": "8.23.0" } });

/** The package names in the first column of ADR-001's dependency table. */
const adrTablePackages = (): string[] => {
  const adr = readFileSync(
    join(repoRoot, "decisions", "ADR-001-toolchain-and-signing.md"),
    "utf8",
  );
  const table = adr.slice(
    adr.indexOf("### Dependency table"),
    adr.indexOf("## References"),
  );
  const names = new Set<string>();
  for (const row of table.split("\n")) {
    const firstColumn = row.startsWith("| `") ? (row.split("|")[1] ?? "") : "";
    for (const match of firstColumn.matchAll(/`([^`]+)`/gu)) {
      names.add(match[1] ?? "");
    }
  }
  return [...names];
};

describe("dependency allow-list", () => {
  it("accepts the allowed runtime dependencies in signing", () => {
    const manifests = [
      pkg("packages/signing", {
        name: "@intraverse/se-client-signing",
        dependencies: { "@noble/curves": "1.0.0", "@noble/hashes": "1.0.0" },
      }),
    ];
    expect(findViolations(manifests, allowlist)).toEqual([]);
  });

  it("accepts allowed development dependencies and workspace dependencies", () => {
    const manifests = [
      root({
        name: "root",
        devDependencies: { typescript: "7.0.2", wireit: "0.14.13" },
      }),
      pkg("packages/snapshot", { name: "@intraverse/se-client-snapshot" }),
      pkg("packages/shell", {
        name: "@intraverse/se-client-shell",
        dependencies: { "@intraverse/se-client-snapshot": "workspace:*" },
      }),
    ];
    expect(findViolations(manifests, allowlist)).toEqual([]);
  });

  it("fails on a runtime dependency that is not on the list", () => {
    const manifests = [
      pkg("packages/shell", { name: "s", dependencies: { ajv: "1.0.0" } }),
    ];
    expect(findViolations(manifests, allowlist)).toEqual([
      "packages/shell/package.json: dependencies.ajv is not an allowed runtime dependency (ADR-001, decision 8)",
    ]);
  });

  it("fails on an allowed runtime dependency outside signing", () => {
    const manifests = [
      pkg("packages/shell", {
        name: "s",
        dependencies: { "@noble/curves": "1.0.0" },
      }),
    ];
    expect(findViolations(manifests, allowlist)).toHaveLength(1);
  });

  it("fails on a development dependency that is not on the list", () => {
    const manifests = [
      root({ name: "root", devDependencies: { viem: "2.0.0" } }),
    ];
    expect(findViolations(manifests, allowlist)).toEqual([
      "package.json: devDependencies.viem is not on the ADR-001 allow-list",
    ]);
  });

  it("fails on a runtime dependency declared as a peer or optional dependency", () => {
    const manifests = [
      pkg("packages/shell", {
        name: "s",
        peerDependencies: { react: "19.0.0" },
        optionalDependencies: { fsevents: "2.0.0" },
      }),
    ];
    expect(findViolations(manifests, allowlist)).toHaveLength(2);
  });

  it("fails on a kit package that does not use the workspace protocol", () => {
    const manifests = [
      pkg("packages/snapshot", { name: "@intraverse/se-client-snapshot" }),
      pkg("packages/shell", {
        name: "@intraverse/se-client-shell",
        dependencies: { "@intraverse/se-client-snapshot": "^1.0.0" },
      }),
    ];
    expect(findViolations(manifests, allowlist)).toHaveLength(1);
  });

  it("rejects the old working scope as a dependency", () => {
    const manifests = [
      pkg("packages/shell", {
        name: "@intraverse/se-client-shell",
        dependencies: { "@superengine/signing": "workspace:*" },
      }),
    ];
    expect(findViolations(manifests, allowlist)).toEqual([
      "packages/shell/package.json: dependencies.@superengine/signing is not an allowed runtime dependency (ADR-001, decision 8)",
      'packages/shell/package.json: dependencies.@superengine/signing has the specifier "workspace:*", which is not an exact registry version',
    ]);
  });

  it("allows an example-only dependency in the devDependencies of examples/* only", () => {
    expect(
      findViolations([example("examples/pixi", "devDependencies")], allowlist),
    ).toEqual([]);
    expect(
      findViolations(
        [
          example("apps/wrapper", "devDependencies"),
          example("packages/shell", "devDependencies"),
          example("examples/pixi", "dependencies"),
        ],
        allowlist,
      ),
    ).toEqual([
      "apps/wrapper/package.json: devDependencies.pixi.js is allowed in examples/* only (ADR-025)",
      "packages/shell/package.json: devDependencies.pixi.js is allowed in examples/* only (ADR-025)",
      "examples/pixi/package.json: dependencies.pixi.js is not an allowed runtime dependency (ADR-001, decision 8)",
    ]);
  });

  it("fails on bundled dependencies", () => {
    const manifests = [
      pkg("packages/shell", { name: "s", bundledDependencies: ["x"] }),
    ];
    expect(findViolations(manifests, allowlist)).toHaveLength(1);
  });

  it("lists the same packages as the dependency table of ADR-001", () => {
    const inJson = new Set([
      ...Object.keys(allowlist.runtime),
      ...allowlist.development,
      ...allowlist.exampleOnly,
    ]);
    expect(adrTablePackages().toSorted()).toEqual([...inJson].toSorted());
  });
});
