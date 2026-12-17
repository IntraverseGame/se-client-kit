import { join } from "node:path";

import { defineConfig } from "@playwright/test";

import {
  BROWSER,
  PLAYGROUND_SERVER,
  REPO_ROOT,
  server,
} from "./game-sdk/playground.ts";

// The game SDK examples' smoke (ADR-025): each example's built `dist/`, served
// by `vite preview`, in the SDK playground, in Chromium. `pnpm test:examples`;
// CI's `sdk-e2e` job. Not part of `pnpm check`.
export default defineConfig({
  testDir: join(import.meta.dirname, "game-sdk"),
  testMatch: "examples.spec.ts",
  forbidOnly: true,
  reporter: [["list"]],
  use: BROWSER,
  webServer: [
    PLAYGROUND_SERVER,
    server(
      "pnpm exec vite preview",
      join(REPO_ROOT, "examples", "vanilla-ts"),
      "http://localhost:5190/",
    ),
    server(
      "pnpm exec vite preview",
      join(REPO_ROOT, "examples", "pixi"),
      "http://localhost:5191/",
    ),
    server(
      "pnpm exec vite preview",
      join(REPO_ROOT, "examples", "steps-ts"),
      "http://localhost:5192/",
    ),
  ],
});
