// The SDK playground's page (RFC-013 decisions 31, 46, 83): the real Wrapper
// UI (`createWrapperApp`) and its session wiring with the HUD, over the
// scripted stand-in session (stand-in-session.ts), framing the game named by
// `?game=` (URL-encoded, on this machine). `?grant=0` refuses the HUD grant and
// `?grant=silent` never answers it; `?rounds=steps`, `?mode=demo`, and
// `?sdk=deprecated|blocked` (the version gate's answers) change the session.
// The message panel shows every message both ways; a banner shows a
// `deprecated` or `blocked` SDK. Local only (playground/vite.config.ts).

import {
  type GameSdkEntry,
  type GameSdkPolicy,
  PROTOCOL_FLOORS,
} from "@intraverse/se-client-shell";

import { validateEnvironmentConfig } from "../src/environment-config.ts";
import { environmentDocument, SE_ORIGIN } from "../src/fixtures/environment.ts";
import { createMessageDispatch } from "../src/message-dispatch.ts";
import { wireSession } from "../src/session-wiring.ts";
import { platformTimers } from "../src/timers.ts";
import { createWrapperApp } from "../src/wrapper-app.ts";
import {
  createStandIn,
  type Direction,
  type GrantChoice,
} from "./stand-in-session.ts";

/** Decision 84's default notice: 60 days. */
const NOTICE_MS = 60 * 24 * 60 * 60 * 1000;

const params = new URLSearchParams(globalThis.location.search);
const grantParam = params.get("grant");
const grant: GrantChoice =
  grantParam === "0"
    ? "refused"
    : grantParam === "silent"
      ? "silent"
      : "granted";
const gameText = params.get("game") ?? "";
const game = URL.canParse(gameText) ? new URL(gameText) : undefined;

/** Every version of every SDK the release knows, deprecated or blocked. */
const forcedPolicy = (sdk: string | null): GameSdkPolicy | undefined => {
  const range = [{ below: "1000000.0.0" }];
  let entry: GameSdkEntry;
  if (sdk === "blocked") {
    entry = { blocked: [{ range }] };
  } else if (sdk === "deprecated") {
    const requiredFrom = new Date(Date.now() + NOTICE_MS)
      .toISOString()
      .slice(0, 10);
    entry = { deprecated: [{ range, requiredFrom }] };
  } else {
    return undefined;
  }
  return Object.fromEntries(
    Object.keys(PROTOCOL_FLOORS).map(name => [name, entry]),
  );
};

const fieldOf = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null
    ? (Object.getOwnPropertyDescriptor(value, key)?.value as unknown)
    : undefined;

const show = (selector: string, text: string): void => {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) return;
  element.textContent = text;
  element.hidden = false;
};

/** The banner for the version gate's answer in `controls` (decision 83). */
const showGate = (message: unknown): void => {
  if (fieldOf(message, "type") !== "controls") return;
  const answer = fieldOf(message, "sdk");
  const status = fieldOf(answer, "status");
  if (status === "deprecated") {
    show(
      "#pg-banner",
      `This game's SDK version is deprecated: it is blocked from ${String(fieldOf(answer, "requiredFrom"))} (UTC). Update the SDK before then.`,
    );
  } else if (status === "blocked") {
    show(
      "#pg-banner",
      "This game's SDK version is blocked: the Wrapper does not launch it. Update the SDK.",
    );
  }
};

const list = document.querySelector<HTMLOListElement>(".pg-messages");
const log = (direction: Direction, message: unknown): void => {
  if (direction === "to-game") showGate(message);
  if (list === null) return;
  const type = fieldOf(message, "type");
  const item = document.createElement("li");
  item.dataset["direction"] = direction;
  item.dataset["type"] = typeof type === "string" ? type : "unknown";
  item.textContent = `${direction === "to-game" ? "to game" : "from game"} ${JSON.stringify(message)}`;
  list.append(item);
  item.scrollIntoView({ block: "nearest" });
};

// The options form shows the address's choices.
for (const name of ["game", "grant", "rounds", "mode", "sdk"]) {
  const value = params.get(name);
  const field = document.querySelector<HTMLInputElement | HTMLSelectElement>(
    `.pg-options [name="${name}"]`,
  );
  if (value !== null && field !== null) field.value = value;
}

const host = document.querySelector<HTMLElement>("#app");
if (host !== null) {
  const timers = platformTimers(globalThis);
  const app = createWrapperApp({
    doc: document,
    host,
    timers,
    copyText: text => navigator.clipboard.writeText(text),
  });
  const config = validateEnvironmentConfig(environmentDocument(), SE_ORIGIN);
  if (config.ok) app.configure(config.config);
  // Only a game on this machine (vite.config.ts's frame-src); a CSP source
  // cannot name an IPv6 literal, so `[::1]` cannot be framed.
  if (game === undefined) {
    show(
      "#pg-note",
      "Add your game's address, URL-encoded: ?game=http%3A%2F%2Flocalhost%3A5173%2F",
    );
  } else if (["localhost", "127.0.0.1"].includes(game.hostname)) {
    const standIn = createStandIn({
      game,
      grant,
      rounds: params.get("rounds") === "steps" ? "steps" : "book",
      demo: params.get("mode") === "demo",
      log,
    });
    const withdraw = document.querySelector<HTMLButtonElement>("#pg-withdraw");
    if (withdraw !== null && grant === "granted") {
      withdraw.disabled = false;
      withdraw.addEventListener("click", standIn.withdraw);
    }
    const gameSdk = forcedPolicy(params.get("sdk"));
    wireSession(
      {
        app,
        doc: document,
        ownOrigin: globalThis.location.origin,
        messages: createMessageDispatch(globalThis.window),
        timers,
        hud: {
          window: globalThis.window,
          timers,
          ...(gameSdk === undefined ? {} : { gameSdk }),
        },
      },
      standIn.session,
    );
  } else {
    show(
      "#pg-note",
      "The game must be served on this machine: on localhost or 127.0.0.1.",
    );
  }
}
