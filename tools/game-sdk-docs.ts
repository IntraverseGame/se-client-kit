// The game SDK's public docs, held to the package (RFC-013 decision 29, section
// H; ADR-025): docs/game-sdk/reference.md lists exactly the exports of the
// SDK's built declarations, one `### \`name\`` heading each, and names every
// top-level member of each exported object type in its section;
// docs/game-sdk/errors.md has exactly one heading per `ControllerErrorReason`,
// the anchor `ControllerError.docs` links to; and every link in the docs
// resolves inside this repository: the docs are public and name no other host.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { anchorsOf, checkLink, linksOf } from "./readme-links.ts";

/** The heading in reference.md that starts the `/testing` entry's exports. */
export const TESTING_HEADING = "## `@intraverse/se-client-game-sdk-ts/testing`";

/** Exported names of a declaration file. */
export const exportsOf = (declarations: string): string[] => {
  const names = [
    ...declarations.matchAll(
      /^export declare (?:const|class|function) ([\w$]+)/gmu,
    ),
  ].map(match => match[1] ?? "");
  for (const match of declarations.matchAll(
    /^export (?:type )?\{([^}]*)\}/gmu,
  )) {
    for (const entry of (match[1] ?? "").split(",")) {
      const name = entry.replace(/^\s*type\s+/u, "").trim();
      if (name !== "") names.push(name.split(/\s+as\s+/u).at(-1) ?? name);
    }
  }
  return names.toSorted();
};

/**
 * The top-level members of each object type declared as `type X = {` in the
 * declarations (the first branch of a union): the bundler's output puts each
 * member on its own line, two spaces in.
 */
export const membersOf = (
  declarations: string,
): ReadonlyMap<string, readonly string[]> => {
  const members = new Map<string, string[]>();
  let current: string[] | undefined;
  for (const line of declarations.split("\n")) {
    const start = /^type ([\w$]+)(?:<[^=]*>)? = \{$/u.exec(line);
    if (start?.[1] !== undefined) {
      current = [];
      members.set(start[1], current);
    } else if (line.startsWith("}")) {
      current = undefined;
    } else {
      const member = /^ {2}(?:readonly )?([\w$]+)\??:/u.exec(line)?.[1];
      if (member !== undefined) current?.push(member);
    }
  }
  return members;
};

/** `### \`name\`` sections: the name to the text up to the next heading. */
const sectionsOf = (markdown: string): Map<string, string> => {
  const sections = new Map<string, string>();
  for (const part of markdown.split(/^(?=#{1,3} )/mu)) {
    const name = /^### `([^`]+)`\n/u.exec(part)?.[1];
    if (name !== undefined) sections.set(name, part);
  }
  return sections;
};

const difference = (
  documented: readonly string[],
  exported: readonly string[],
  entry: string,
): string[] => [
  ...exported
    .filter(name => !documented.includes(name))
    .map(name => `reference.md: ${entry} export \`${name}\` is not documented`),
  ...documented
    .filter(name => !exported.includes(name))
    .map(
      name =>
        `reference.md: \`${name}\` is documented but ${entry} does not export it`,
    ),
];

/**
 * The problems of reference.md against the main entry's and `/testing`'s
 * exports and the object types' members; empty means it matches. `schema`,
 * which every message carries, is documented once for all of them.
 */
export const referenceProblems = (
  reference: string,
  entries: {
    readonly main: readonly string[];
    readonly testing: readonly string[];
  },
  members: ReadonlyMap<string, readonly string[]>,
): string[] => {
  const split = reference.indexOf(`${TESTING_HEADING}\n`);
  if (split < 0) return [`reference.md: no "${TESTING_HEADING}" heading`];
  const main = sectionsOf(reference.slice(0, split));
  const testing = sectionsOf(reference.slice(split));
  const problems = [
    ...difference([...main.keys()], entries.main, "the main entry"),
    ...difference([...testing.keys()], entries.testing, "/testing"),
  ];
  for (const [name, section] of [...main, ...testing]) {
    for (const member of members.get(name) ?? []) {
      if (
        member !== "schema" &&
        !new RegExp(`\`${member}\\b`, "u").test(section)
      ) {
        problems.push(
          `reference.md: \`${name}\` does not name its member \`${member}\``,
        );
      }
    }
  }
  return problems;
};

/** The problems of errors.md against the reasons; empty means it matches. */
export const errorsProblems = (
  errors: string,
  reasons: readonly string[],
): string[] => {
  const headings = [...errors.matchAll(/^## `([^`]+)`$/gmu)].map(
    match => match[1] ?? "",
  );
  const anchors = anchorsOf(errors);
  return [
    ...reasons
      .filter(reason => !headings.includes(reason) || !anchors.has(reason))
      .map(reason => `errors.md: no "## \`${reason}\`" heading`),
    ...headings
      .filter(heading => !reasons.includes(heading))
      .map(
        heading => `errors.md: \`${heading}\` is not a ControllerErrorReason`,
      ),
  ];
};

/**
 * The problems of the links of the doc at `path` (absolute): a heading of the
 * doc, a relative path to a file of the repository (and a heading of it), or an
 * absolute link into this repository; nothing else. Code (the walkthrough's
 * files and the addresses on a studio's machine) holds no link.
 */
export const linkProblems = (path: string, root: string): string[] => {
  const text = readFileSync(path, "utf8");
  const where = relative(root, path);
  const prose = text
    .replaceAll(/^```[\s\S]*?^```$/gmu, "")
    .replaceAll(/`[^`\n]*`/gu, "");
  return linksOf(prose).flatMap(link => {
    if (link.startsWith("#") || /^[a-z][a-z\d+.-]*:/iu.test(link)) {
      return checkLink(link, text, root).map(problem => `${where}: ${problem}`);
    }
    const [file = "", anchor] = link.split("#");
    const target = join(dirname(path), file);
    if (relative(root, target).startsWith("..") || !existsSync(target)) {
      return [`${where}: ${link}: the path does not exist in the repository`];
    }
    return anchor === undefined ||
      !target.endsWith(".md") ||
      anchorsOf(readFileSync(target, "utf8")).has(anchor)
      ? []
      : [`${where}: ${link}: the heading does not exist in the target`];
  });
};

/** The string literals of `type ControllerErrorReason = ...;`. */
export const sdkOwnReasonsOf = (declarations: string): string[] => {
  const union =
    /^type ControllerErrorReason = ([^;]*);/mu.exec(declarations)?.[1] ?? "";
  return [...union.matchAll(/"([^"]+)"/gu)].map(match => match[1] ?? "");
};
