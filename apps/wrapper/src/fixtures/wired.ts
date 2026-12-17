// Test-only: the Wrapper's UI wired to a scripted session
// (fake-session.ts), with a fake window.

import type {
  ActivationWindow,
  Logger,
  RoundState,
} from "@intraverse/se-client-shell";

import {
  createMessageDispatch,
  type MessageDispatch,
  type MessageTarget,
} from "../message-dispatch.ts";
import { type SessionWiringOptions, wireSession } from "../session-wiring.ts";
import type { StageLayout } from "../stage-layout.ts";
import { mount, type Mounted } from "./app.ts";
import {
  createFakeSession,
  type FakeSession,
  validSnapshot,
} from "./fake-session.ts";

export const SE_ORIGIN = "https://play.example.com";

const SILENT: Logger = { warn: () => {}, error: () => {} };

export const fakeWindow = (): MessageTarget & {
  readonly listeners: () => number;
} => {
  const listeners = new Set<unknown>();
  return {
    addEventListener: (_type, listener) => {
      listeners.add(listener);
    },
    removeEventListener: (_type, listener) => {
      listeners.delete(listener);
    },
    listeners: () => listeners.size,
  };
};

export type Wired = Mounted & {
  readonly fake: FakeSession;
};

export const wired = async (
  prepare: (fake: FakeSession) => void = () => {},
  options: {
    /** The environment document (`environmentDocument()` by default). */
    readonly document?: Readonly<Record<string, unknown>>;
    /** Where the bar sits and the band it covers (RFC-005). */
    readonly layout?: StageLayout;
    /** The wallet delegation's platform parts and signing page (W-62). */
    readonly delegation?: SessionWiringOptions["delegation"];
    /** The page's message router; a fresh one on a fake window by default. */
    readonly messages?: MessageDispatch;
    /** The operator is told a round failed its check (W-88). */
    readonly roundFailed?: () => void;
    /** The timers that pace overlapping rounds' results (W-100). */
    readonly timers?: SessionWiringOptions["timers"];
    /** The window of a HUD grant's activation check (W-104, W-106). */
    readonly activation?: ActivationWindow;
    /** The page's log of the grant's counts (D14); a silent one by default. */
    readonly logger?: Logger;
    /** Game origins never granted the HUD (S1). */
    readonly denyOrigins?: readonly string[];
  } = {},
): Promise<Wired> => {
  const ui = options.document === undefined ? mount() : mount(options.document);
  const fake = createFakeSession();
  prepare(fake);
  wireSession(
    {
      app: ui.app,
      doc: globalThis.document,
      ownOrigin: SE_ORIGIN,
      messages: options.messages ?? createMessageDispatch(fakeWindow()),
      ...(options.layout === undefined ? {} : { layout: options.layout }),
      ...(options.delegation === undefined
        ? {}
        : { delegation: options.delegation }),
      ...(options.roundFailed === undefined
        ? {}
        : { roundFailed: options.roundFailed }),
      ...(options.timers === undefined ? {} : { timers: options.timers }),
      ...(options.activation === undefined
        ? {}
        : {
            hud: {
              window: options.activation,
              timers: ui.timers,
              logger: options.logger ?? SILENT,
              ...(options.denyOrigins === undefined
                ? {}
                : { denyOrigins: options.denyOrigins }),
            },
          }),
    },
    fake.session,
  );
  await ui.settle();
  return { ...ui, fake };
};

export const ACTIVE = "coinflip-active";
export const activeId = validSnapshot(ACTIVE).roundId ?? "";
const activeBet = validSnapshot(ACTIVE).bet.defaultBet;

export const round = (overrides: Partial<RoundState> = {}): RoundState => ({
  roundId: activeId,
  // The round staked the active Snapshot's default bet, as a start sends it.
  bet: { value: activeBet.value, unit: activeBet.unit },
  verdict: "ready",
  outOfSync: false,
  cashOutOffered: false,
  over: false,
  seeded: {
    ruleSet: "player-seed",
    kind: "config",
    stage: "started",
    revealChecked: false,
  },
  ...overrides,
});

/** The game frame is in place on the stage (hidden only in final states). */
export const gameShown = (ui: Mounted): boolean =>
  ui.host.querySelector<HTMLElement>(".se-game")?.hidden === false;

/** The game frame takes input: mounted and not `inert` (W-58). */
export const gamePlayable = (ui: Mounted): boolean => {
  const frame = ui.host.querySelector("iframe");
  return frame !== null && !frame.hasAttribute("inert");
};

/** The stage's overlay form: `none`, `scrim`, or `cover` (W-57). */
export const overlayForm = (ui: Mounted): string | undefined =>
  ui.host.querySelector<HTMLElement>(".se-overlay")?.dataset["form"];
