// The HUD in one state, for the design system page: the real Wrapper UI
// (`createWrapperApp`), configured with the fixture environment document and
// fed a contracts vector (an `se.snapshot/2` book vector stating the scene's
// policy, for autoplay, W-61). `?state=` picks the state; the frame's width
// picks the layout. Local only (dev/vite.config.ts).

import { validateEnvironmentConfig } from "../src/environment-config.ts";
import { bookRead, configRead } from "../src/fixtures/autoplay-reads.ts";
import { environmentDocument, SE_ORIGIN } from "../src/fixtures/environment.ts";
import {
  demoOf,
  problemVector,
  snapshotVector,
} from "../src/fixtures/vectors.ts";
import type { SnapshotRead } from "../src/round-input.ts";
import { markRoundsFull } from "../src/rounds-full.ts";
import { platformTimers } from "../src/timers.ts";
import { createWrapperApp } from "../src/wrapper-app.ts";
import { HUD_GRANT, showHud } from "./hud-scenes.ts";
import { RELEASED, type Scene, SCENES } from "./scenes.ts";

/** Tells the bar of the rounds in flight (W-100), as the wiring would. */
const showOverlap = (
  app: ReturnType<typeof createWrapperApp>,
  scene: NonNullable<Scene["overlap"]>,
): void => {
  app.gameCapable(["inset", "turbo", "overlap"]);
  const recent = scene.recent ?? [];
  const released =
    scene.result === undefined ? undefined : snapshotVector(scene.result);
  const roundId = released?.roundId ?? "";
  app.overlap({
    full: scene.full === true,
    fullForFree: true,
    recent: () => recent,
    ...(released === undefined
      ? {}
      : {
          result: {
            roundId,
            snapshot:
              scene.givenUp === true
                ? { ...released, status: "canceled" }
                : released,
            ...(scene.endedAtReceipt === true
              ? { check: { ...RELEASED, early: true }, endedAtReceipt: true }
              : { check: RELEASED }),
            ...(scene.givenUp === true ? { givenUp: true as const } : {}),
          },
        }),
  });
  if (scene.roundsFull === true) {
    // The wiring strips the embedded round: it replaces nothing (W-100).
    const { snapshot: _embedded, ...problem } = problemVector(
      "problem-round-active",
    );
    markRoundsFull(problem);
    app.accept({ kind: "problem", problem }, "poll");
  }
};

const host = document.querySelector<HTMLElement>("#app");
const name = new URLSearchParams(location.search).get("state") ?? "idle";
const scene = SCENES[name];

if (host !== null && scene !== undefined) {
  const vector = snapshotVector(scene.vector);
  const snapshot = scene.demo === true ? demoOf(vector) : vector;
  const plain: SnapshotRead =
    scene.check === undefined
      ? { kind: "snapshot", snapshot }
      : { kind: "snapshot", snapshot, check: scene.check };
  // Only a `se.snapshot/2` Snapshot states an autoplay policy: a book one, or
  // a config one with the scene's steps (RFC-010 D).
  let read: SnapshotRead = plain;
  if (scene.autoplay !== undefined) {
    read =
      scene.steps === undefined
        ? bookRead("book-lifecycle-idle", scene.autoplay)
        : configRead(scene.steps, scene.autoplay);
  }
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
    ...(scene.hud?.freeBet === true
      ? { readGrants: () => Promise.resolve([HUD_GRANT]) }
      : {}),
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
  if (scene.autoplayStop !== undefined) {
    app.autoplayRun(undefined, scene.autoplayStop);
  }
  if (scene.overlap === undefined) {
    if (scene.turbo !== undefined) app.gameCapable(["inset", "turbo"]);
  } else {
    showOverlap(app, scene.overlap);
  }
  if (scene.problem !== undefined) {
    app.accept(
      { kind: "problem", problem: problemVector(scene.problem) },
      "poll",
    );
  }
  if (scene.blocking !== undefined) app.block(scene.blocking);
  if (scene.hud !== undefined) showHud(app, scene.hud);
  if (scene.sound !== undefined) {
    const notice = scene.sound === "on" ? undefined : scene.sound;
    app.sound({ on: () => true, notice: () => notice, set: () => {} });
  }
  // A task, not an animation frame: an offscreen frame gets no frames.
  setTimeout(() => {
    if (scene.turbo === "on") {
      host.querySelector<HTMLElement>('[role="switch"]')?.click();
    }
    for (const selector of [scene.press ?? []].flat()) {
      host.querySelector<HTMLElement>(selector)?.click();
    }
  }, 0);
}
