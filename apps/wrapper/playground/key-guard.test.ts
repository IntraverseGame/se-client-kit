// @vitest-environment node
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { playgroundKeyGuard } from "./key-guard.ts";

// The hosted playground's import-side key guard (key-guard.ts), run by a real
// Vite build over a scratch project. The key is a throwaway made here, never a
// vector's; a refusal names the module, never the key.

const KEY = `0x${randomBytes(32).toString("hex")}`;
let root = "";

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "se-playground-keys-"));
  const files: Readonly<Record<string, string>> = {
    "key.json": JSON.stringify({ signer: { private_key: KEY } }),
    "vectors.js": `export const valid = { a: 1 };\nexport const signed = { "privateKey": "${KEY}" };\n`,
    "json.js": 'import v from "./key.json";\nconsole.log(v);\n',
    "used.js": 'import { signed } from "./vectors.js";\nconsole.log(signed);\n',
    "unused.js": 'import { valid } from "./vectors.js";\nconsole.log(valid);\n',
  };
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(root, name), text);
  }
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

const bundle = (entry: string): Promise<unknown> =>
  build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [playgroundKeyGuard()],
    build: {
      write: false,
      minify: false,
      rollupOptions: { input: join(root, entry) },
    },
  });

const refusalOf = async (entry: string): Promise<string> => {
  try {
    await bundle(entry);
  } catch (error) {
    return String(error);
  }
  return "built";
};

describe("the hosted playground's key guard", () => {
  it("fails a build that imports a JSON module with a private key, naming the module only", async () => {
    const refusal = await refusalOf("json.js");
    expect(refusal).toMatch(/must hold no private key: .*key\.json/u);
    expect(refusal).not.toContain(KEY.slice(2));
  });

  it("fails a build whose chunk keeps a module's private key", async () => {
    const refusal = await refusalOf("used.js");
    expect(refusal).toMatch(/must hold no private key: .*vectors\.js/u);
    expect(refusal).not.toContain(KEY.slice(2));
  });

  it("builds when the module's key is tree-shaken away", async () => {
    await expect(refusalOf("unused.js")).resolves.toBe("built");
  });
});
