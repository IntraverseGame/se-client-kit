import { join } from "node:path";

import { defineConfig } from "@playwright/test";

import { BROWSER, PLAYGROUND_SERVER } from "./game-sdk/playground.ts";

// The walkthrough's run (game-sdk/walkthrough.spec.ts): `pnpm test:walkthrough`,
// CI's `walkthrough` job, never part of `pnpm check` (RFC-013 decision 47). The
// whole run, the playground's start included, fails past 5 minutes (decisions
// 68, 106).
const BUDGET_MS = 5 * 60 * 1000;

export default defineConfig({
  testDir: join(import.meta.dirname, "game-sdk"),
  testMatch: "walkthrough.spec.ts",
  forbidOnly: true,
  retries: 0,
  globalTimeout: BUDGET_MS,
  timeout: BUDGET_MS,
  reporter: [["list"]],
  use: BROWSER,
  webServer: PLAYGROUND_SERVER,
});
