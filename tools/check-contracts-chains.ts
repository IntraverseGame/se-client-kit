// `pnpm check:contracts`, part 1b: a non-test source file must not reach the
// `contracts` test-only entry through relative imports either (a production
// file importing a fixture that imports the entry). Direct imports are
// findIllegalImports' job (test-only-entry.ts).

import { posix } from "node:path";

import { isTestPath } from "./test-only-entry.ts";

/** The local design system page: served by `pnpm dev:design`, never built. */
export const DEV_PAGE_PREFIX = "apps/wrapper/dev/";

const ENTRY = /@intraverse\/se-client-contracts\/testing(?:\/[^"'`]*)?["'`]/u;
const RELATIVE_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(?\s*)["'`](\.\.?\/[^"'`]*)["'`]/gu;
const SUFFIXES = [
  "",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  "/index.ts",
];

const resolve = (
  files: ReadonlyMap<string, string>,
  from: string,
  specifier: string,
): string | undefined => {
  const base = posix.join(posix.dirname(from), specifier);
  // `./a.js` names `./a.ts` in this repo's TypeScript sources.
  const stem = base.replace(/\.[cm]?js$/u, "");
  for (const candidate of [base, stem]) {
    for (const suffix of SUFFIXES) {
      if (files.has(candidate + suffix)) return candidate + suffix;
    }
  }
  return undefined;
};

/**
 * For each non-test source file (outside the dev page) that reaches a file
 * naming the test-only entry through two or more relative-import hops, the
 * chain from the file to that file. Cycles terminate.
 */
export const findIllegalChains = (
  files: ReadonlyMap<string, string>,
): string[][] => {
  const edges = new Map<string, string[]>();
  for (const [path, text] of files) {
    const targets: string[] = [];
    for (const match of text.matchAll(RELATIVE_SPECIFIER)) {
      const target = resolve(files, path, match[1] as string);
      if (target !== undefined) targets.push(target);
    }
    edges.set(path, targets);
  }

  const chains: string[][] = [];
  for (const root of files.keys()) {
    if (isTestPath(root) || root.startsWith(DEV_PAGE_PREFIX)) continue;
    const seen = new Set([root]);
    const queue: string[][] = [[root]];
    for (let chain = queue.shift(); chain; chain = queue.shift()) {
      const last = chain.at(-1) as string;
      for (const next of edges.get(last) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        const extended = [...chain, next];
        if (ENTRY.test(files.get(next) as string)) {
          chains.push(extended);
          break;
        }
        queue.push(extended);
      }
    }
  }
  return chains.toSorted((a, b) => a.join().localeCompare(b.join()));
};
