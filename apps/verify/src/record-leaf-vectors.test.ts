// VT-29: the leaf of each published `record-statement/v1` statement (V-47, item
// 2): the four signed fields are the leaf's; and the published leaves and trees
// of `anchoring/batch/v1`, each path of a tree leading to its root.

import {
  batchVectors,
  recordStatementVectors,
} from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { asRecord } from "./fixtures/verify-body.ts";
import { recordLeaf, rootOfPath } from "./record-leaf.ts";

type Json = Record<string, unknown>;

const listOf = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : [];
const prefixed = (hex: unknown): string => `0x${String(hex)}`;

const statements = asRecord(recordStatementVectors.v1["vectors"]);
const cases = ["positive", "negative"]
  .flatMap(key => listOf(statements[key]))
  .map(entry => [String(asRecord(entry)["name"]), asRecord(entry)] as const);

const published = (file: string): (readonly [string, Json, Json])[] =>
  listOf(asRecord(batchVectors.v1[file])["vectors"]).map(entry => {
    const { vector, input, expected } = asRecord(entry);
    return [String(vector), asRecord(input), asRecord(expected)] as const;
  });
const leafOf = (record: unknown): string | undefined => {
  const { kind, roundId, evidence } = asRecord(record);
  return recordLeaf(Number(kind), prefixed(roundId), prefixed(evidence));
};

describe("the leaf of a published statement", () => {
  it("has cases", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  it.each(cases)("%s", (_, vector) => {
    const { kind, roundId, evidence } = asRecord(vector["message"]);
    expect(recordLeaf(Number(kind), String(roundId), String(evidence))).toBe(
      vector["leaf"],
    );
  });
});

const versionOne = published("leaf").filter(([, { version }]) => version === 1);
const trees = published("batch").filter(([, , { root }]) => root !== undefined);
const pathRoots = ({ leaves, proofs }: Json): (string | undefined)[] => {
  const nodes = listOf(leaves).map(leaf => prefixed(leaf));
  return listOf(proofs).map((path, i) =>
    rootOfPath(
      nodes[i] ?? "",
      listOf(path).map(sibling => prefixed(sibling)),
    ),
  );
};

describe("the published leaves and trees", () => {
  it("has cases", () => {
    expect(versionOne.length).toBeGreaterThan(0);
    expect(trees.length).toBeGreaterThan(0);
  });

  it.each(versionOne.filter(([, , { leaf }]) => leaf !== undefined))(
    "%s",
    (_, input, { leaf }) => {
      expect(leafOf(input)).toBe(prefixed(leaf));
    },
  );

  it.each(versionOne.filter(([, , { error }]) => error !== undefined))(
    "%s has no leaf",
    (_, input) => {
      expect(leafOf(input)).toBeUndefined();
    },
  );

  it.each(trees)("%s", (_, { records }, expected) => {
    const leaves = listOf(expected["leaves"]).map(leaf => prefixed(leaf));
    expect(listOf(records).map(record => leafOf(record))).toEqual(leaves);
    expect(pathRoots(expected)).toEqual(
      leaves.map(() => prefixed(expected["root"])),
    );
  });
});
