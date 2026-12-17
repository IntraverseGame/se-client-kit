import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";

import {
  errorsProblems,
  exportsOf,
  linkProblems,
  membersOf,
  referenceProblems,
  sdkOwnReasonsOf,
  TESTING_HEADING,
} from "./game-sdk-docs.ts";

// The game SDK's public docs against the package's built declarations and
// runtime (RFC-013 decision 29, ADR-025): `pnpm test` builds the SDK first.

const root = join(import.meta.dirname, "..");
const docs = join(root, "docs", "game-sdk");
const dist = join(root, "packages", "game-sdk-ts", "dist");
const read = (path: string): string => readFileSync(path, "utf8");
const index = read(join(dist, "index.d.ts"));
const declarations = readdirSync(dist)
  .filter(name => name.endsWith(".d.ts"))
  .map(name => read(join(dist, name)))
  .join("\n");

type Sdk = {
  readonly REJECT_REASONS: readonly string[];
  readonly ControllerError: new (reason: string) => { readonly docs: string };
};

describe("the game SDK's docs", () => {
  it("reference.md documents exactly the SDK's exports and their members", () => {
    expect(
      referenceProblems(
        read(join(docs, "reference.md")),
        {
          main: exportsOf(index),
          testing: exportsOf(read(join(dist, "testing.d.ts"))),
        },
        membersOf(declarations),
      ),
    ).toEqual([]);
  });

  it("errors.md has the anchor ControllerError.docs links to, for every reason", async () => {
    // The built output by path: the root resolves no kit package by name, and
    // a static relative import into a package is refused by the lint.
    const sdk = (await import(
      pathToFileURL(join(dist, "index.js")).href
    )) as Sdk;
    const reasons = [...sdk.REJECT_REASONS, ...sdkOwnReasonsOf(index)];
    expect(reasons.length).toBeGreaterThan(sdk.REJECT_REASONS.length);
    expect(errorsProblems(read(join(docs, "errors.md")), reasons)).toEqual([]);
    const { name, version } = JSON.parse(
      read(join(dist, "..", "package.json")),
    ) as { readonly name: string; readonly version: string };
    for (const reason of reasons) {
      expect(new sdk.ControllerError(reason).docs).toBe(
        `https://github.com/IntraverseGame/se-client-kit/blob/${name}@${version}/docs/game-sdk/errors.md#${reason}`,
      );
    }
  });

  it.each(readdirSync(docs).filter(name => name.endsWith(".md")))(
    "%s links only to paths and headings of this repository",
    name => {
      expect(linkProblems(join(docs, name), root)).toEqual([]);
    },
  );
});

describe("the docs check", () => {
  const fixture = [
    "## Client",
    "### `connect`",
    "### `Grant`",
    "- `granted`: yes",
    "### `Gone`",
    TESTING_HEADING,
    "### `createFakeWrapper`",
    "",
  ].join("\n");

  it("finds an undocumented export, a stale heading, and an unnamed member", () => {
    expect(
      referenceProblems(
        fixture,
        {
          main: ["Grant", "connect", "on"],
          testing: ["createFakeWrapper"],
        },
        new Map([["Grant", ["granted", "mode"]]]),
      ),
    ).toEqual([
      "reference.md: the main entry export `on` is not documented",
      "reference.md: `Gone` is documented but the main entry does not export it",
      "reference.md: `Grant` does not name its member `mode`",
    ]);
  });

  it("reads exports and members as the bundler writes declarations", () => {
    const text = [
      "type Grant = {",
      "  readonly granted: boolean;",
      "  readonly sdk?: {",
      "    readonly nested: string;",
      "  };",
      "};",
      "export declare const connect: () => void;",
      "export { type Grant, X as Y, REJECT_REASONS };",
    ].join("\n");
    expect(exportsOf(text)).toEqual([
      "Grant",
      "REJECT_REASONS",
      "Y",
      "connect",
    ]);
    expect(membersOf(text).get("Grant")).toEqual(["granted", "sdk"]);
  });

  it("finds a reason with no heading and a heading with no reason", () => {
    expect(
      errorsProblems("## `stale`\n\n## `old`\n", ["stale", "timeout"]),
    ).toEqual([
      'errors.md: no "## `timeout`" heading',
      "errors.md: `old` is not a ControllerErrorReason",
    ]);
  });
});
