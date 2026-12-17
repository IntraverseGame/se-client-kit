// The walkthrough, run as written (RFC-013 decisions 36, 47, 68, 72, 106;
// ADR-025): the SDK packed to a tarball; the game scaffolded from the
// walkthrough's code blocks as a temporary workspace member (`.walkthrough/`),
// so `pnpm-workspace.yaml`'s policy applies to its install; installed with the
// repository's pnpm where the text says `npm i`, offline from the store where it
// can; served as the text says; and a bet placed with the game's own button in
// the SDK playground. The whole run fails past 5 minutes (the config's
// `globalTimeout`). The lockfile is restored and the scaffold removed after it.

import { execFileSync, spawn } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { expect, test } from "@playwright/test";

import {
  expectGranted,
  expectOk,
  expectSettledAndRevealed,
  openPlayground,
  playgroundUrl,
  REPO_ROOT,
} from "./playground.ts";
import { planOf, SDK_NAME } from "./walkthrough-plan.ts";

const SCAFFOLD = join(REPO_ROOT, ".walkthrough");
const LOCKFILE = join(REPO_ROOT, "pnpm-lock.yaml");
const GAME_URL = "http://localhost:5173/";

const pnpm = (args: readonly string[], cwd: string): void => {
  execFileSync("pnpm", args, { cwd, stdio: "inherit" });
};

const waitForServer = async (url: string): Promise<void> => {
  await expect(async () => {
    expect((await fetch(url)).ok).toBe(true);
  }).toPass({ timeout: 30_000 });
};

test("the walkthrough: from install to a bet in the playground", async ({
  page,
}) => {
  const plan = planOf(
    readFileSync(join(REPO_ROOT, "docs", "game-sdk", "walkthrough.md"), "utf8"),
  );
  expect(plan.playground).toBe(playgroundUrl(GAME_URL));

  const packed = mkdtempSync(join(tmpdir(), "se-walkthrough-"));
  pnpm(["--filter", SDK_NAME, "pack", "--pack-destination", packed], REPO_ROOT);
  const tarball = readdirSync(packed).find(name => name.endsWith(".tgz"));
  if (tarball === undefined) throw new Error("the SDK did not pack");

  const lockfile = readFileSync(LOCKFILE);
  rmSync(SCAFFOLD, { recursive: true, force: true });
  try {
    mkdirSync(SCAFFOLD);
    writeFileSync(
      join(SCAFFOLD, "package.json"),
      JSON.stringify({
        name: plan.name,
        private: true,
        type: "module",
        dependencies: {
          [SDK_NAME]: `file:${join(packed, tarball)}`,
          ...Object.fromEntries(plan.dependencies),
        },
        devDependencies: Object.fromEntries(plan.devDependencies),
      }),
    );
    for (const [path, content] of plan.files) {
      mkdirSync(dirname(join(SCAFFOLD, path)), { recursive: true });
      writeFileSync(join(SCAFFOLD, path), content);
    }
    pnpm(
      [
        "install",
        "--filter",
        "./.walkthrough",
        "--prefer-offline",
        "--no-frozen-lockfile",
      ],
      REPO_ROOT,
    );

    const server = spawn("pnpm", ["exec", ...plan.serve], {
      cwd: SCAFFOLD,
      stdio: "inherit",
    });
    try {
      await waitForServer(GAME_URL);
      const playground = await openPlayground(page, GAME_URL);
      await expectGranted(playground);
      await playground.frame.getByRole("button", { name: /^Bet /u }).click();
      await expectOk(playground, "start");
      await expectSettledAndRevealed(playground);
    } finally {
      server.kill();
    }
  } finally {
    writeFileSync(LOCKFILE, lockfile);
    rmSync(SCAFFOLD, { recursive: true, force: true });
    rmSync(packed, { recursive: true, force: true });
  }
});
