// The game SDK's import-direction cases for tools/import-direction.test.ts,
// written from specs/client-kit/packages.md and ADR-024, not derived from
// .oxlintrc.json: the SDK is a leaf that imports no kit package; the shell
// takes its types only (RFC-013 decision 93); no other package takes it.

// The shape of `import-direction-cases.ts`' `Case`, written out here because
// that file spreads these cases into its own list (an import back would be a
// cycle); its `readonly Case[]` checks the two agree.
type Case = {
  readonly name: string;
  readonly file: string;
  readonly source: string;
  readonly rule: string;
  readonly fails: boolean;
};

const RESTRICTED = "eslint(no-restricted-imports)";
const SDK = "@intraverse/se-client-game-sdk-ts";

const using = (file: string, source: string, fails: boolean): Case => ({
  name: `${file}: ${source}`,
  file,
  source: `${source}\nexport {};\n`,
  rule: RESTRICTED,
  fails,
});

export const gameSdkCases: readonly Case[] = [
  // The SDK is a leaf: no kit package, no relative reach, in sources and tests.
  ...[
    "packages/game-sdk-ts/src/connect.ts",
    "packages/game-sdk-ts/src/connect.test.ts",
  ].flatMap(file => [
    using(file, 'import { a } from "@intraverse/se-client-contracts";', true),
    using(file, 'import type { A } from "@intraverse/se-client-shell";', true),
    using(file, 'import { a } from "../../shell/src/index.ts";', true),
    using(file, 'import { a } from "./errors.ts";', false),
  ]),

  // The shell takes the SDK's types only, from its main entry.
  ...["packages/shell/src/a.ts", "packages/shell/src/a.test.ts"].flatMap(
    file => [
      using(file, `import type { HelloMessage } from "${SDK}";`, false),
      using(file, `export type { HelloMessage } from "${SDK}";`, false),
      using(file, `import { connect } from "${SDK}";`, true),
      using(file, `import "${SDK}";`, true),
      using(file, `import type { FakeWrapper } from "${SDK}/testing";`, true),
    ],
  ),

  // No other package or app takes it.
  ...[
    "packages/contracts",
    "packages/play-client",
    "apps/wrapper",
    "apps/verify",
    "apps/signing-page",
  ].map(dir =>
    using(
      `${dir}/src/index.ts`,
      `import type { HelloMessage } from "${SDK}";`,
      true,
    ),
  ),
];
