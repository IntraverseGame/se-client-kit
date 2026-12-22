// The HUD in one state, for the design system page: the real Wrapper UI
// (`createWrapperApp`), configured with the fixture environment document and
// fed a contracts vector (an `se.snapshot/2` book vector stating the scene's
// policy, for autoplay, W-61). `?state=` picks the state and `controller=` the
// controller the game names in its `hello` (W-104); the frame's width picks
// the layout. `over` floats the bar over a bright striped stage, to judge the
// glass without a game. Local only (dev/vite.config.ts).

import { validateEnvironmentConfig } from "../src/environment-config.ts";
import { v2Read, withAutoplay } from "../src/fixtures/autoplay-reads.ts";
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
import type { OverlapScene } from "./overlap-scenes.ts";
import { RELEASED, SCENES } from "./scenes.ts";

/** What a game's `hello` asks for beside its capabilities. */
type HelloAsks = NonNullable<
  Parameters<ReturnType<typeof createWrapperApp>["gameCapable"]>[1]
>;

/** Tells the bar of the rounds in flight (W-100), as the wiring would. */
const showOverlap = (
  app: ReturnType<typeof createWrapperApp>,
  scene: OverlapScene,
  asks: HelloAsks,
): void => {
  app.gameCapable(["inset", "turbo", "overlap"], asks);
  const recent = scene.recent ?? [];
  const released =
    scene.result === undefined ? undefined : snapshotVector(scene.result);
  const roundId = released?.roundId ?? "";
  app.overlap({
    full: scene.full === true,
    fullForFree: true,
    places: scene.full === true ? 0 : 8,
    depth: 8,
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
const query = new URLSearchParams(location.search);
const name = query.get("state") ?? "idle";
const scene = SCENES[name];

if (host !== null && scene !== undefined) {
  let read: SnapshotRead;
  // Only a `se.snapshot/2` book Snapshot states an autoplay policy.
  if (scene.autoplay === undefined) {
    const vector = snapshotVector(scene.vector);
    read = {
      kind: "snapshot",
      snapshot: scene.demo === true ? demoOf(vector) : vector,
    };
  } else {
    read = withAutoplay(v2Read(scene.vector), scene.autoplay);
  }
  if (read.kind === "snapshot" && scene.check !== undefined) {
    read = { ...read, check: scene.check };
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
  // What the game would ask for in its `hello`: the controller it names
  // (W-104) and, with `multi=<unit>`, several rounds from one press.
  const controller = query.get("controller");
  const unit = query.get("multi");
  const asks: HelloAsks = {
    ...(controller === null ? {} : { controller }),
    ...(unit === null ? {} : { multiBet: { unit, counts: [1, 2, 5, 10] } }),
  };
  // `sound` (ADR-020): the menu's Sound switch; the game mount tells it so.
  if (scene.sound !== undefined) app.sound.capable(true);
  if (scene.overlap !== undefined) {
    showOverlap(app, scene.overlap, asks);
  } else if (scene.turbo !== undefined) {
    app.gameCapable(["inset", "turbo"], asks);
  } else if (controller !== null) {
    app.gameCapable([], asks);
  }
  if (scene.problem !== undefined) {
    app.accept(
      { kind: "problem", problem: problemVector(scene.problem) },
      "poll",
    );
  }
  if (scene.blocking !== undefined) app.block(scene.blocking);
  // No game and no stage layout run here: `over` stands in for both.
  const main = host.querySelector<HTMLElement>(".se-main");
  const stage = host.querySelector<HTMLElement>(".se-stage");
  if (query.has("over") && main !== null && stage !== null) {
    main.dataset["bar"] = "float";
    stage.style.background =
      "repeating-linear-gradient(115deg, #ff9a3c 0 60px, #ffd86b 60px 120px, #7fd1ff 120px 200px, #fff 200px 300px, #49b36b 300px 380px, #8b4a1f 380px 440px)";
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
