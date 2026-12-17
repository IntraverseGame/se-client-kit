// Checks of the game SDK's place in the build output (ADR-024, RFC-013
// decision 93; specs/client-kit/packages.md):
//
// - `shell` takes the SDK as a development dependency, for its types only: its
//   declaration build inlines them, so nothing in `shell`'s `dist/` names the
//   SDK, and the SDK is in none of `shell`'s published dependencies.
// - The SDK's `/testing` entry, the fake Wrapper, stays out of production
//   bundles: the SDK's runtime entry (and its declarations) never load it, and
//   no other package's output names it.
// - The `reference-game` app takes the SDK's main entry and no other package
//   at run time (RFC-013 decision 30), so its bundle names no kit package but
//   the SDK's own name, as data (the SDK's `hello` names it, decision 48), and
//   imports no package. The game's bundle is a Vite bundle, which inlines what
//   it imports and drops the specifiers, so the proof of what it imports at
//   run time is its build-time resolve guard
//   (apps/reference-game/package-import-guard.ts); the scan below is only an
//   extra layer.

import { reachableFrom } from "./build-output.ts";

/** The game SDK's package name. */
export const GAME_SDK = "@intraverse/se-client-game-sdk-ts";

/** The app whose bundle may name no kit package but the SDK's own name. */
export const TYPE_ONLY_CONSUMER = "reference-game";

/** The SDK's name as a whole string literal: the bundled SDK's own data. */
const SDK_NAME_LITERAL = /(["'`])@intraverse\/se-client-game-sdk-ts\1/gu;

export type TypeOnlyPackage = {
  /** The directory name (`shell`, `reference-game`, ...). */
  readonly name: string;
  /** Files of `dist/`, by path relative to it, with `/` separators. */
  readonly files: ReadonlyMap<string, string>;
  /**
   * The names in its `package.json` `dependencies`, `peerDependencies`, and
   * `optionalDependencies`: what an installer pulls in with it.
   */
  readonly published: readonly string[];
};

/**
 * A module specifier in emitted JavaScript: after `from`, a bare `import`, or
 * `import(`, quoted.
 */
const SPECIFIER = /(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/gu;

/** A specifier that names a package: not a relative or root-relative path. */
const isPackageSpecifier = (specifier: string): boolean =>
  !specifier.startsWith(".") && !specifier.startsWith("/");

// The SDK's name may appear as data (the protocol floor is keyed by it); an
// import of it may not, in the JavaScript or the declarations.
const importsSdk = (text: string): boolean =>
  [...text.matchAll(SPECIFIER)].some(
    match => match[1] === GAME_SDK || match[1]?.startsWith(`${GAME_SDK}/`),
  );

const checkShell = (pkg: TypeOnlyPackage): string[] => {
  const problems = [...pkg.files]
    .filter(
      ([path, text]) =>
        (path.endsWith(".js") || path.endsWith(".d.ts")) && importsSdk(text),
    )
    .map(
      ([path]) =>
        `shell/dist/${path}: imports ${GAME_SDK}; shell inlines the SDK's types and imports nothing of it (decision 93)`,
    );
  if (pkg.published.includes(GAME_SDK)) {
    problems.push(
      `shell: ${GAME_SDK} is a published dependency; shell takes it as a devDependency only (decision 93)`,
    );
  }
  return problems;
};

const checkSdk = (pkg: TypeOnlyPackage): string[] => {
  const problems: string[] = [];
  if (reachableFrom("index.js", pkg.files).has("testing.js")) {
    problems.push(
      "game-sdk-ts/dist/index.js loads the test-only entry testing.js",
    );
  }
  if (reachableFrom("index.d.ts", pkg.files, true).has("testing.d.ts")) {
    problems.push("game-sdk-ts/dist/index.d.ts loads testing.d.ts");
  }
  return problems;
};

const checkNoTestingReference = (pkg: TypeOnlyPackage): string[] =>
  [...pkg.files]
    .filter(([, text]) => text.includes(`${GAME_SDK}/testing`))
    .map(
      ([path]) =>
        `${pkg.name}/dist/${path}: names the game SDK's test-only entry`,
    );

const checkConsumer = (pkg: TypeOnlyPackage): string[] => {
  const problems: string[] = [];
  for (const [path, text] of pkg.files) {
    if (
      text.replaceAll(SDK_NAME_LITERAL, "").includes("@intraverse/se-client-")
    ) {
      problems.push(
        `${pkg.name}/dist/${path}: names a kit package; the game bundles only the game SDK, which names itself and nothing else`,
      );
    }
    if (!path.endsWith(".js")) continue;
    for (const match of text.matchAll(SPECIFIER)) {
      const specifier = match[1] ?? "";
      if (isPackageSpecifier(specifier)) {
        problems.push(
          `${pkg.name}/dist/${path}: imports the package ${specifier}; the game's bundle inlines the SDK and imports no package`,
        );
      }
    }
  }
  return problems;
};

/** The problems of the SDK's place in the build output; empty is clean. */
export const findTypeOnlyProblems = (
  packages: readonly TypeOnlyPackage[],
): string[] =>
  packages.flatMap(pkg => [
    ...(pkg.name === "shell" ? checkShell(pkg) : []),
    ...(pkg.name === "game-sdk-ts"
      ? checkSdk(pkg)
      : checkNoTestingReference(pkg)),
    ...(pkg.name === TYPE_ONLY_CONSUMER ? checkConsumer(pkg) : []),
  ]);
