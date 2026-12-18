// The game SDK's playground (`pnpm dev:playground`, RFC-013 decisions 31, 46,
// 75, 111): a page that frames a studio's game from its own machine in the
// real Wrapper UI, over a scripted stand-in play session whose rounds are the
// contracts' vectors. Served locally, or built by `pnpm build:playground`
// (`--mode hosted`, the one build this config allows, RFC-013 D3) into
// `playground/dist/` for its own Pages site: there is no Play API, no key, and
// a banner says the rounds are test vectors. Nothing of it is in the release:
// the release builds only `index.html` with the Wrapper's own config, whose
// guard refuses the vectors in every other build; the size budget and the
// build-output check read `dist/` only, never `playground/dist/`.

import { resolve } from "node:path";

import { defineConfig, type Plugin } from "vite";

import { PLAYGROUND_REDIRECTS, playgroundHeadersFile } from "./hosted-site.ts";
import { playgroundKeyGuard } from "./key-guard.ts";

/** The one mode a build of the playground may run in. */
export const HOSTED_MODE = "hosted";

/** The Pages site's `_headers` and `_redirects`, beside the page. */
const siteFiles = (): Plugin => ({
  name: "playground-site-files",
  apply: "build",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: "_headers",
      source: playgroundHeadersFile(),
    });
    this.emitFile({
      type: "asset",
      fileName: "_redirects",
      source: PLAYGROUND_REDIRECTS,
    });
  },
});

export default defineConfig(({ command, mode }) => {
  if (command === "build" && mode !== HOSTED_MODE) {
    throw new Error(
      `The SDK playground is built only by \`pnpm build:playground\` (--mode ${HOSTED_MODE}), never in mode ${JSON.stringify(mode)}.`,
    );
  }
  return {
    root: resolve(import.meta.dirname, ".."),
    publicDir: false,
    envDir: false,
    plugins: [playgroundKeyGuard(), siteFiles()],
    build: {
      outDir: resolve(import.meta.dirname, "dist"),
      emptyOutDir: true,
      rollupOptions: { input: resolve(import.meta.dirname, "index.html") },
    },
    server: {
      host: "localhost",
      port: 5181,
      strictPort: true,
      // Its own frame allow-list: a game on the studio's machine only
      // (decision 75); the production Wrapper's is unchanged.
      headers: {
        "Content-Security-Policy":
          "frame-src http://localhost:* http://127.0.0.1:*",
      },
    },
  };
});
