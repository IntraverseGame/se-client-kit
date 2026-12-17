// What the walkthrough (docs/game-sdk/walkthrough.md) tells a studio to do,
// read from its fenced code blocks, as its CI run replays it (RFC-013
// decisions 47, 72). A block's info string names its role after the language:
// `file=<path>` (a file of the game), `install` (the shell commands that create
// the project), `serve` (the command that serves it), and `playground` (the
// playground URL to open). A command the run does not know fails it, so the
// text cannot drift from what CI does.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { REPO_ROOT } from "./playground.ts";

export const SDK_NAME = "@intraverse/se-client-game-sdk-ts";

export type WalkthroughPlan = {
  /** The project's name, from `mkdir`. */
  readonly name: string;
  /** Path (relative to the project) to content. */
  readonly files: ReadonlyMap<string, string>;
  /** Dependencies other than the SDK, each pinned: name to exact version. */
  readonly dependencies: ReadonlyMap<string, string>;
  readonly devDependencies: ReadonlyMap<string, string>;
  /** The serve command's arguments after `npx`. */
  readonly serve: readonly string[];
  readonly playground: string;
};

type Block = { readonly info: readonly string[]; readonly body: string };

const blocksOf = (markdown: string): Block[] =>
  [...markdown.matchAll(/^```(\S+)([^\n]*)\n([\s\S]*?)^```$/gmu)].map(
    match => ({
      info: (match[2] ?? "").trim().split(/\s+/u),
      body: match[3] ?? "",
    }),
  );

const ALLOWED = JSON.parse(
  readFileSync(join(REPO_ROOT, "tools", "allowed-dependencies.json"), "utf8"),
) as { readonly development: readonly string[] };

const EXACT = /^(@?[^@\s]+)@(\d+\.\d+\.\d+)$/u;

/**
 * A package the walkthrough installs: pinned to an exact version and allowed
 * everywhere by ADR-001's allow-list, never an example-only one (decision 72).
 */
const pinned = (spec: string): [string, string] => {
  const match = EXACT.exec(spec);
  const name = match?.[1];
  const version = match?.[2];
  if (name === undefined || version === undefined) {
    throw new Error(`the walkthrough installs ${spec}: pin an exact version`);
  }
  if (!ALLOWED.development.includes(name)) {
    throw new Error(`the walkthrough installs ${name}, not on the allow-list`);
  }
  return [name, version];
};

const single = (blocks: readonly Block[], role: string): string => {
  const found = blocks.filter(block => block.info.includes(role));
  if (found.length !== 1 || found[0] === undefined) {
    throw new Error(`the walkthrough needs exactly one \`${role}\` block`);
  }
  return found[0].body.trim();
};

export const planOf = (markdown: string): WalkthroughPlan => {
  const blocks = blocksOf(markdown);
  const files = new Map<string, string>();
  for (const block of blocks) {
    const file = block.info.find(word => word.startsWith("file="));
    if (file !== undefined) files.set(file.slice("file=".length), block.body);
  }
  let name = "";
  let sdk = false;
  const dependencies = new Map<string, string>();
  const devDependencies = new Map<string, string>();
  for (const line of single(blocks, "install").split("\n")) {
    const [command, sub, ...rest] = line.trim().split(/\s+/u);
    if (command === "mkdir" && sub !== undefined) name = sub;
    else if (
      (command === "cd" && sub === name) ||
      line === "npm init -y" ||
      line === "npm pkg set type=module"
    ) {
      continue;
    } else if (command === "npm" && sub === "i") {
      const dev = rest[0] === "-D";
      for (const spec of dev ? rest.slice(1) : rest) {
        if (spec === SDK_NAME) sdk = true;
        else (dev ? devDependencies : dependencies).set(...pinned(spec));
      }
    } else throw new Error(`the walkthrough's CI run does not know: ${line}`);
  }
  if (name === "" || !sdk) {
    throw new Error(
      "the walkthrough must create a project and install the SDK",
    );
  }
  const serve = single(blocks, "serve").split(/\s+/u);
  if (serve[0] !== "npx") throw new Error("the serve block runs `npx ...`");
  return {
    name,
    files,
    dependencies,
    devDependencies,
    serve: serve.slice(1),
    playground: single(blocks, "playground"),
  };
};
