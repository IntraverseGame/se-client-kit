// The game SDK's playground (`pnpm dev:playground`, RFC-013 decisions 31, 46,
// 75, 111): a local, serve-only page that frames a studio's game from its own
// machine in the real Wrapper UI, over a scripted stand-in play session whose
// rounds are the contracts' vectors. It is never built and never shipped: the
// release builds only `index.html` with the Wrapper's own config, whose guard
// refuses the vectors.

import { resolve } from "node:path";

import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  if (command === "build") {
    throw new Error("The SDK playground is served locally only, never built.");
  }
  return {
    root: resolve(import.meta.dirname, ".."),
    publicDir: false,
    envDir: false,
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
