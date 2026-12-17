import { describe, expect, it } from "vitest";

import {
  findTypeOnlyProblems,
  GAME_SDK,
  type TypeOnlyPackage,
} from "./build-output-type-only.ts";

const pkg = (
  name: string,
  files: Record<string, string>,
  published: readonly string[] = [],
): TypeOnlyPackage => ({
  name,
  files: new Map(Object.entries(files)),
  published,
});

const game = (files: Record<string, string>): TypeOnlyPackage =>
  pkg("reference-game", files);

// What tsdown emits for the SDK: two entries over a shared chunk.
const SDK_FILES = {
  "index.js":
    'import { t as connect } from "./connect-AAAA.js";\nexport { connect };\n',
  "testing.js":
    'import { n as connectWith } from "./connect-AAAA.js";\nexport const createFakeWrapper = () => connectWith;\n',
  "connect-AAAA.js": "export const t = 1, n = 2;\n",
  "index.d.ts":
    'import { t as GameSdk } from "./game-messages-BBBB.js";\nexport type { GameSdk };\n',
  "testing.d.ts":
    'import { t as GameSdk } from "./game-messages-BBBB.js";\nexport declare const createFakeWrapper: () => GameSdk;\n',
  "game-messages-BBBB.d.ts": "type GameSdk = 1;\nexport { GameSdk as t };\n",
};

describe("shell and the game SDK (decision 93)", () => {
  it("accepts declarations that inline the SDK's types, and its name as data", () => {
    expect(
      findTypeOnlyProblems([
        pkg("shell", {
          "index.js": `const FLOORS = { "${GAME_SDK}": "0.1.0" };\n`,
          "index.d.ts": 'type HelloMessage = { readonly type: "hello" };\n',
        }),
      ]),
    ).toEqual([]);
  });

  it("fails when shell's output imports the SDK", () => {
    expect(
      findTypeOnlyProblems([
        pkg("shell", {
          "index.d.ts": `import { HelloMessage } from "${GAME_SDK}";\n`,
          "index.js": `import "${GAME_SDK}";\n`,
        }),
      ]),
    ).toEqual([
      `shell/dist/index.d.ts: imports ${GAME_SDK}; shell inlines the SDK's types and imports nothing of it (decision 93)`,
      `shell/dist/index.js: imports ${GAME_SDK}; shell inlines the SDK's types and imports nothing of it (decision 93)`,
    ]);
  });

  it("fails when shell publishes a dependency on the SDK", () => {
    expect(findTypeOnlyProblems([pkg("shell", {}, [GAME_SDK])])).toEqual([
      `shell: ${GAME_SDK} is a published dependency; shell takes it as a devDependency only (decision 93)`,
    ]);
  });
});

describe("the SDK's test-only entry (decision 32)", () => {
  it("accepts a runtime entry that shares a chunk with it", () => {
    expect(findTypeOnlyProblems([pkg("game-sdk-ts", SDK_FILES)])).toEqual([]);
  });

  it("fails when the runtime entry or its declarations load it", () => {
    expect(
      findTypeOnlyProblems([
        pkg("game-sdk-ts", {
          ...SDK_FILES,
          "index.js": 'export * from "./testing.js";\n',
          "index.d.ts": 'export * from "./testing.js";\n',
        }),
      ]),
    ).toEqual([
      "game-sdk-ts/dist/index.js loads the test-only entry testing.js",
      "game-sdk-ts/dist/index.d.ts loads testing.d.ts",
    ]);
  });

  it("fails when another package's output names it", () => {
    expect(
      findTypeOnlyProblems([
        pkg("wrapper", { "assets/a.js": `import "${GAME_SDK}/testing";` }),
      ]),
    ).toEqual([
      "wrapper/dist/assets/a.js: names the game SDK's test-only entry",
    ]);
  });
});

describe("the game bundle", () => {
  it("accepts relative and root-relative imports", () => {
    expect(
      findTypeOnlyProblems([
        game({
          "assets/index-AAAA.js":
            'import { a } from "./chunk-BBBB.js";\nimport "/assets/c.js";\nconst m = import("./d.js");',
        }),
      ]),
    ).toEqual([]);
  });

  it.each([
    ['import { a } from "vite";', "vite"],
    ['import "jsdom";', "jsdom"],
    ['const m = import("lodash/fp");', "lodash/fp"],
    ["export { a } from 'node:fs';", "node:fs"],
  ])("fails on a package import left in the bundle: %s", (code, specifier) => {
    expect(
      findTypeOnlyProblems([game({ "assets/index-AAAA.js": code })]),
    ).toEqual([
      `reference-game/dist/assets/index-AAAA.js: imports the package ${specifier}; the game's bundle inlines the SDK and imports no package`,
    ]);
  });

  it("accepts a bundle that names no kit package", () => {
    expect(
      findTypeOnlyProblems([
        game({
          "index.html": "<!doctype html>",
          "assets/index-AAAA.js": 'const s = "se.controller/1";',
        }),
      ]),
    ).toEqual([]);
  });

  it("accepts the SDK's own name as data, which the bundled SDK carries", () => {
    expect(
      findTypeOnlyProblems([
        game({
          "assets/index-AAAA.js": `const n={name:"${GAME_SDK}",version:"1.0.0"},m='${GAME_SDK}';`,
        }),
      ]),
    ).toEqual([]);
  });

  it.each([
    ["another kit package", 'const s = "@intraverse/se-client-shell";'],
    ["the SDK's test-only entry", `const s = "${GAME_SDK}/testing";`],
    ["a name that only starts as the SDK's", `const s = "${GAME_SDK}-x";`],
    ["the SDK's name inside other text", `const s = "see ${GAME_SDK}";`],
  ])("fails on a bundle that names %s", (_name, code) => {
    expect(
      findTypeOnlyProblems([game({ "assets/index-AAAA.js": code })]),
    ).toContainEqual(
      "reference-game/dist/assets/index-AAAA.js: names a kit package; the game bundles only the game SDK, which names itself and nothing else",
    );
  });

  it("fails on an import of the SDK left in the bundle", () => {
    expect(
      findTypeOnlyProblems([
        game({
          "assets/index-AAAA.js": `import { connect } from "${GAME_SDK}";`,
        }),
      ]),
    ).toEqual([
      `reference-game/dist/assets/index-AAAA.js: imports the package ${GAME_SDK}; the game's bundle inlines the SDK and imports no package`,
    ]);
  });
});
