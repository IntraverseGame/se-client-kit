// CLI: fail when the hosted playground's site (`pnpm build:playground`'s
// `apps/wrapper/playground/dist/`) holds a private key of the contracts'
// vectors (tools/playground-keys.ts). Run by `pnpm build:playground`, so by
// the Pages playground workflow's build job too. Prints file names only.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { filesWithKeys, keysIn } from "./playground-keys.ts";

const root = join(import.meta.dirname, "..");
const vectors = join(root, "packages", "contracts", "src", "vectors");
const site = join(root, "apps", "wrapper", "playground", "dist");

const walk = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });

const keys = new Set(
  walk(vectors)
    .filter(file => file.endsWith(".json"))
    .flatMap(file => keysIn(JSON.parse(readFileSync(file, "utf8")))),
);
const files = new Map(
  walk(site).map(file => [
    relative(site, file).split(sep).join("/"),
    readFileSync(file, "latin1"),
  ]),
);
const leaks = filesWithKeys(keys, files);
if (keys.size === 0) {
  // Fails closed: a guard that finds no key in the vectors checks nothing.
  console.error(
    "hosted playground: no private key found in packages/contracts/src/vectors/; update tools/playground-keys.ts to the vectors' key property.",
  );
  process.exitCode = 1;
} else if (leaks.length > 0) {
  console.error(
    `hosted playground: a private key of the contracts' vectors is in ${leaks.join(", ")} (apps/wrapper/playground/dist/); the site must hold no key.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `hosted playground: no vector key in ${String(files.size)} files (vector keys checked: ${String(keys.size)})`,
  );
}
