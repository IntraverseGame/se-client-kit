// The shell's runtime copies of the `se.controller/1` vocabulary against the
// game SDK's (RFC-013 decision 93): the shell takes only the SDK's types, so
// it keeps its own lists, and this test keeps them in step with the SDK's
// lists and with the SDK's union types they stand for. It reads the sources
// as text, as the tools read every package: no package code runs here.

import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { readText } from "./workspace.ts";

const root = join(import.meta.dirname, "..");
const SDK_VOCABULARY = "packages/game-sdk-ts/src/vocabulary.ts";
const SDK_HELLO = "packages/game-sdk-ts/src/hello.ts";
const SHELL_VOCABULARY = "packages/shell/src/controller-vocabulary.ts";
const SHELL_MONEY = "packages/shell/src/controller-money.ts";

const QUOTED = /"([^"]*)"/gu;

const quoted = (text: string): string[] =>
  [...text.matchAll(QUOTED)].map(match => match[1] ?? "");

/** The string items of the array literal that initializes `name`. */
const listIn = (path: string, name: string): string[] => {
  const text = readText(root, path);
  const at = text.search(new RegExp(`\\bconst ${name}\\b`, "u"));
  if (at === -1) throw new Error(`${path}: no const ${name}`);
  const open = text.indexOf("[", text.indexOf("=", at));
  return quoted(text.slice(open, text.indexOf("]", open)));
};

/** The string members of the union type `name`. */
const unionIn = (path: string, name: string): string[] => {
  const text = readText(root, path);
  const at = text.search(new RegExp(`\\btype ${name} =`, "u"));
  if (at === -1) throw new Error(`${path}: no type ${name}`);
  return quoted(text.slice(at, text.indexOf(";", at)));
};

const sorted = (values: readonly string[]): string[] => values.toSorted();

describe("the controller vocabulary, shell and SDK", () => {
  it("lists the same capabilities, the SDK's in the protocol's order", () => {
    const union = unionIn(SDK_VOCABULARY, "GameCapability");
    expect(listIn(SDK_HELLO, "ORDER")).toEqual(union);
    expect(sorted(listIn(SHELL_VOCABULARY, "CAPABILITIES"))).toEqual(
      sorted(union),
    );
  });

  it("lists the same presentations", () => {
    expect(sorted(listIn(SHELL_VOCABULARY, "PRESENTATIONS"))).toEqual(
      sorted(unionIn(SDK_VOCABULARY, "Presentation")),
    );
  });

  it("lists the same round statuses, in the same order", () => {
    const union = unionIn(SDK_VOCABULARY, "RoundStatus");
    expect(listIn(SDK_VOCABULARY, "ROUND_STATUSES")).toEqual(union);
    expect(listIn(SHELL_VOCABULARY, "ROUND_STATUSES")).toEqual(union);
  });

  it("lists the same first-release status codes", () => {
    const union = unionIn(SDK_VOCABULARY, "Status");
    expect(listIn(SDK_VOCABULARY, "STATUS_CODES")).toEqual(union);
    expect(listIn(SHELL_MONEY, "STATUS_CODES")).toEqual(union);
  });

  it("lists every reject reason in the SDK; the shell sends only typed ones", () => {
    expect(listIn(SDK_VOCABULARY, "REJECT_REASONS")).toEqual(
      unionIn(SDK_VOCABULARY, "RejectReason"),
    );
  });
});
