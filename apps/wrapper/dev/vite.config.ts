// The design system page (`pnpm dev:design`): a local, serve-only page that
// shows the shared tokens, the Wrapper's elements, and the HUD in its states,
// mounted from the real UI modules and fed the contracts' vectors. It is never
// built and never shipped: the release builds only `index.html` with the
// Wrapper's own config, whose guard refuses the vectors.

import { resolve } from "node:path";

import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  if (command === "build") {
    throw new Error(
      "The design system page is served locally only, never built.",
    );
  }
  return {
    root: resolve(import.meta.dirname, ".."),
    publicDir: false,
    envDir: false,
    server: { host: "localhost", port: 5180, strictPort: true, open: "/dev/" },
  };
});
