// The HUD in one state, for the design system page: the real Wrapper UI
// (`createWrapperApp`), configured with the fixture environment document and
// fed a contracts vector (an `se.snapshot/2` book vector stating the scene's
// policy, for autoplay, W-61). `?state=` picks the state; the frame's width
// picks the layout. Local only (dev/vite.config.ts).

import { validateEnvironmentConfig } from "../src/environment-config.ts";
import { bookRead } from "../src/fixtures/autoplay-reads.ts";
import { environmentDocument, SE_ORIGIN } from "../src/fixtures/environment.ts";
import { problemVector, snapshotVector } from "../src/fixtures/vectors.ts";
import type { SnapshotRead } from "../src/round-input.ts";
import { platformTimers } from "../src/timers.ts";
import { createWrapperApp } from "../src/wrapper-app.ts";
import { SCENES } from "./scenes.ts";

const host = document.querySelector<HTMLElement>("#app");
const name = new URLSearchParams(location.search).get("state") ?? "idle";
const scene = SCENES[name];

if (host !== null && scene !== undefined) {
  const snapshot = snapshotVector(scene.vector);
  const plain: SnapshotRead =
    scene.check === undefined
      ? { kind: "snapshot", snapshot }
      : { kind: "snapshot", snapshot, check: scene.check };
  // Only a `se.snapshot/2` book Snapshot states an autoplay policy.
  const read: SnapshotRead =
    scene.autoplay === undefined
      ? plain
      : bookRead("book-lifecycle-idle", scene.autoplay);
  const online = scene.offline !== true;
  const app = createWrapperApp({
    doc: document,
    host,
    timers: platformTimers(globalThis),
    connectivity: { onLine: () => online, subscribe: () => () => false },
    copyText: text => navigator.clipboard.writeText(text),
  });
  const config = validateEnvironmentConfig(environmentDocument(), SE_ORIGIN);
  if (config.ok) app.configure(config.config);
  app.allowLinks({
    framed: false,
    operatorOrigins: ["https://luckybet.example.com"],
  });
  // The start and the cash-out answer nothing: the page shows, it never plays.
  app.connect({
    readSnapshot: () => Promise.resolve(read),
    intents: {
      start: () => false,
      cashOut: () => false,
      autoplay: () => "begun",
      stopAutoplay: () => false,
    },
  });
  if (scene.kept !== undefined) {
    const { kept } = scene;
    app.evidence({ rounds: () => kept, fragment: () => "evidence" });
  }
  app.accept(read, "poll");
  if (scene.earlier !== undefined) app.earlierRound(scene.earlier);
  if (scene.calling === true) app.callInFlight(true);
  if (scene.autoplayLeft !== undefined) {
    app.autoplayRun({ left: scene.autoplayLeft });
  }
  if (scene.turbo !== undefined) app.gameCapable(["inset", "turbo"]);
  if (scene.problem !== undefined) {
    app.accept(
      { kind: "problem", problem: problemVector(scene.problem) },
      "poll",
    );
  }
  if (scene.blocking !== undefined) app.block(scene.blocking);
  // A task, not an animation frame: an offscreen frame gets no frames.
  setTimeout(() => {
    if (scene.turbo === "on") {
      host.querySelector<HTMLElement>('[role="switch"]')?.click();
    }
    if (scene.press !== undefined) {
      host.querySelector<HTMLElement>(scene.press)?.click();
    }
  }, 0);
}
