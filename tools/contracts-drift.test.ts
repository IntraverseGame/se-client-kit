import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  BACKEND,
  compare,
  parseManifest,
  type Served,
} from "./contracts-drift.ts";
import { type LockEntry, readLock } from "./contracts-lock.ts";
import {
  DOCUMENT,
  entry,
  hex,
  manifestOf,
  SIGNING,
  VECTOR,
} from "./fixtures/contracts-drift.ts";

const { entries: committed } = readLock(
  join(import.meta.dirname, "..", "packages", "contracts"),
);

const served = (files: Record<string, string>): Served => {
  const parsed = parseManifest(manifestOf(files));
  return "served" in parsed ? parsed.served : new Map();
};

const found = (entries: LockEntry[], files: Record<string, string>) =>
  compare(entries, served(files)).findings.map(f => [f.kind, f.name]);

const manifest = (...files: unknown[]): string =>
  JSON.stringify({ manifestVersion: 1, files });

describe("parseManifest", () => {
  const good = { name: "a/v1 b", path: "/p", sha256: hex("a") };
  it("reads names and hashes, ignoring members it does not know", () => {
    const text = JSON.stringify({
      manifestVersion: 1,
      later: true,
      files: [{ ...good, more: 1 }],
    });
    expect(parseManifest(text)).toEqual({
      served: new Map([["a/v1 b", hex("a")]]),
    });
  });

  it("fits every name the lock pins in the name grammar", () => {
    const names = Object.fromEntries(
      committed.map(({ sourceName }) => [sourceName, hex("a")]),
    );
    expect(parseManifest(manifestOf(names))).toHaveProperty("served");
  });

  it.each([
    ["not JSON", "{"],
    ["a manifestVersion other than 1", '{"manifestVersion":2,"files":[]}'],
    ["no files array", '{"manifestVersion":1,"files":{}}'],
    ["a non-object entry", manifest(good, 1)],
    ["a name with a backtick", manifest(good, { ...good, name: "a`b" })],
    ["a name with a new line", manifest(good, { ...good, name: "a\nb" })],
    ["an empty name", manifest(good, { ...good, name: "" })],
    [
      "a name over 200 characters",
      manifest({ ...good, name: "a".repeat(201) }),
    ],
    ["a path without a leading slash", manifest({ ...good, path: "p" })],
    ["an upper-case hash", manifest({ ...good, sha256: hex("A") })],
    ["a short hash", manifest({ ...good, sha256: "ab" })],
    ["a name listed twice", manifest(good, { ...good, path: "/q" })],
    ["a path listed twice", manifest(good, { ...good, name: "c/v1 d" })],
  ])("refuses %s, whole", (_label, text) => {
    expect(parseManifest(text)).toHaveProperty("problem");
  });
});

describe("compare", () => {
  it("is in sync when every pinned name is served with its hash", () => {
    expect(
      compare(
        [DOCUMENT, VECTOR],
        served({
          [DOCUMENT.sourceName]: DOCUMENT.sha256,
          [VECTOR.sourceName]: VECTOR.sha256,
        }),
      ),
    ).toEqual({ findings: [], inSync: 2 });
  });

  it("matches by name, not by path", () => {
    const moved = { ...DOCUMENT, path: "src/elsewhere.yaml" };
    expect(
      compare([moved], served({ [DOCUMENT.sourceName]: DOCUMENT.sha256 })),
    ).toEqual({ findings: [], inSync: 1 });
  });

  it("calls a changed document drift and a changed vector drift of a vector", () => {
    expect(
      found([DOCUMENT, VECTOR], {
        [DOCUMENT.sourceName]: hex("9"),
        [VECTOR.sourceName]: hex("9"),
      }),
    ).toEqual([
      ["drift-document", DOCUMENT.sourceName],
      ["drift-vector", VECTOR.sourceName],
    ]);
  });

  it("flags a pinned name the manifest does not list", () => {
    expect(found([DOCUMENT], {})).toEqual([["missing", DOCUMENT.sourceName]]);
  });

  it("tells a new version of a pinned contract from a file it does not pin", () => {
    expect(
      found([DOCUMENT], {
        [DOCUMENT.sourceName]: DOCUMENT.sha256,
        "play/v1 other": hex("4"),
        "play/v2 OpenAPI document": hex("5"),
        "player-start/v1 vectors": hex("6"),
        "unversioned thing": hex("7"),
      }),
    ).toEqual([
      ["new-version", "play/v2 OpenAPI document"],
      ["not-vendored", "play/v1 other"],
      ["not-vendored", "player-start/v1 vectors"],
      ["not-vendored", "unversioned thing"],
    ]);
  });

  it("reads the version in each name shape the backend publishes", () => {
    const pinned = [
      entry("a", "se.snapshot/1 schema", hex("1")),
      entry("b", "kernel/public/v1/seed", hex("2")),
      entry("c", "entropy/v1/solana/x", hex("3")),
    ];
    expect(
      found(pinned, {
        "se.snapshot/1 schema": hex("1"),
        "se.snapshot/1 vectors/valid/new": hex("4"),
        "se.snapshot/2 schema": hex("5"),
        "kernel/public/v1/seed": hex("2"),
        "kernel/public/v1/new": hex("6"),
        "kernel/public/v2/seed": hex("7"),
        "entropy/v1/solana/x": hex("3"),
        "entropy/v1/other/y": hex("8"),
        "entropy/v2/solana/x": hex("9"),
      }),
    ).toEqual([
      ["new-version", "entropy/v2/solana/x"],
      ["new-version", "kernel/public/v2/seed"],
      ["new-version", "se.snapshot/2 schema"],
      ["not-vendored", "entropy/v1/other/y"],
      ["not-vendored", "kernel/public/v1/new"],
      ["not-vendored", "se.snapshot/1 vectors/valid/new"],
    ]);
  });

  it("warns, never fails, on the published names the kit does not vendor", () => {
    const names = [
      "kernel/public/v1/book-seed",
      "player-start/v1 vectors",
      "player-start/v1 receipt vectors",
      "verify/v1/steps-new",
      "kernel/public/v1/new-set",
      "se.snapshot/1 vectors/typed-data/new.json",
    ];
    const pinned = [
      entry("a", "verify/v1 OpenAPI document", hex("1")),
      entry("b", "kernel/public/v1/seed", hex("2")),
      entry("c", "se.snapshot/1 schema", hex("3")),
    ];
    const files = Object.fromEntries([
      ...pinned.map(e => [e.sourceName, e.sha256]),
      ...names.map(name => [name, hex("9")]),
    ]);
    const { findings } = compare(pinned, served(files));
    expect(findings.map(f => f.kind)).toEqual(names.map(() => "not-vendored"));
    expect(findings.map(f => f.name).toSorted()).toEqual(names.toSorted());
  });

  it("lists an entry of another source as not covered, never as drift", () => {
    expect(compare([SIGNING], served({}))).toEqual({
      findings: [
        { kind: "not-covered", name: SIGNING.sourceName, kit: SIGNING.sha256 },
      ],
      inSync: 0,
    });
  });

  it("finds the committed lock in sync with a manifest built from it", () => {
    const files = Object.fromEntries(
      committed
        .filter(({ source }) => source === BACKEND)
        .map(({ sourceName, sha256 }) => [sourceName, sha256]),
    );
    const result = compare(committed, served(files));
    expect(result.findings.map(f => f.kind)).toEqual(["not-covered"]);
    expect(result.inSync).toBe(Object.keys(files).length);
  });
});
