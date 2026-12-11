// @vitest-environment node
// The page names every chunk its entry imports by a module script of its own,
// before the entry's, so each chunk loads under its own SRI
// (release-chunks.ts; specs/client-kit.md, How the Wrapper reaches the
// SuperEngine origin).

import { describe, expect, it } from "vitest";

import { withChunkScripts } from "../release-chunks.ts";
import {
  bundleOf,
  PAGE,
  sha256,
  sourceOf,
  verified,
} from "./fixtures/release-bundle.ts";

const ENTRY = "assets/index-a.js";

const entryImporting = (...imports: string[]) => ({
  fileName: ENTRY,
  imports,
});

const chunk = (...imports: string[]) => ({ type: "chunk", imports });

const script = (file: string): string =>
  `<script type="module" crossorigin src="/${file}"></script>`;

const page = `<head>\n    ${script(ENTRY)}\n  </head>`;

describe("withChunkScripts", () => {
  it("names each chunk the entry imports before the entry, its own imports first", () => {
    const bundle = {
      [ENTRY]: chunk("assets/b.js"),
      // A chunk that imports the entry back is not named twice.
      "assets/b.js": chunk("assets/c.js", ENTRY),
      "assets/c.js": chunk(),
    };
    expect(
      withChunkScripts(page, "/", bundle, entryImporting("assets/b.js")),
    ).toBe(
      `<head>\n    ${script("assets/c.js")}\n    ${script("assets/b.js")}\n    ${script(ENTRY)}\n  </head>`,
    );
  });

  it("leaves a page whose entry imports nothing as it is", () => {
    expect(
      withChunkScripts(page, "/", { [ENTRY]: chunk() }, entryImporting()),
    ).toBe(page);
  });

  it("refuses an entry the page has no script tag for", () => {
    expect(() =>
      withChunkScripts(
        "<head></head>",
        "/",
        { "assets/b.js": chunk() },
        entryImporting("assets/b.js"),
      ),
    ).toThrow(
      "The Wrapper's page has no script tag for its entry assets/index-a.js; the build is refused.",
    );
  });

  it.each([
    ["an asset", { "assets/b.js": { type: "asset" } }],
    ["a missing file", {}],
  ])("refuses an import that is %s, not a chunk", (_, bundle) => {
    expect(() =>
      withChunkScripts(page, "/", bundle, entryImporting("assets/b.js")),
    ).toThrow(
      "The Wrapper's page imports assets/b.js, which is not a chunk of the bundle; the build is refused.",
    );
  });

  it("refuses a page without its entry chunk", () => {
    expect(() => withChunkScripts(page, "/")).toThrow(
      "The Wrapper's page has no entry chunk; the build is refused.",
    );
  });

  it("gives the chunk's script its SRI, which the output check then requires", async () => {
    const CRYPTO = "assets/crypto-c.js";
    const code = "export const k=1;";
    const named = bundleOf(
      withChunkScripts(
        PAGE,
        "/",
        { [ENTRY]: chunk(CRYPTO), [CRYPTO]: chunk() },
        entryImporting(CRYPTO),
      ),
    );
    named[CRYPTO] = { type: "chunk", fileName: CRYPTO, code };
    await verified(() => {}, named);
    expect(sourceOf(named, "index.html")).toContain(
      `${script(CRYPTO)}`.replace(
        "></script>",
        ` integrity="sha256-${await sha256(code, "base64")}"></script>`,
      ),
    );
    // Without its script tag, the same chunk would load without SRI.
    const unnamed = bundleOf();
    unnamed[CRYPTO] = { type: "chunk", fileName: CRYPTO, code };
    await expect(verified(() => {}, unnamed)).rejects.toThrow(CRYPTO);
  });
});
