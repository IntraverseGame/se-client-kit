// What the game declares when it connects, and its parser of each Snapshot's
// copy (`se.controller/1`, W-38): a copy is taken with exactly its
// allow-listed fields, and every other shape is refused, so the game renders
// only a well-formed copy. The messages' envelopes are the SDK's to parse.

import type { GameSnapshot } from "@intraverse/se-client-game-sdk-ts";
import { describe, expect, it } from "vitest";

import { SNAPSHOTS, withFields } from "./fixtures/snapshots.ts";
import { fakeWrapper } from "./fixtures/wrapper.ts";
import { STATUSES } from "./game-snapshot.ts";
import { CONNECT_OPTIONS, parseSnapshot } from "./protocol.ts";

const active = SNAPSHOTS.active;

describe("what the game declares", () => {
  it("connects with both presentations, all seven statuses, inset, turbo, overlap, reveal, and controls", async () => {
    expect(CONNECT_OPTIONS).toEqual({
      capabilities: ["inset", "turbo", "overlap", "reveal", "controls"],
      presentations: ["steps", "playback"],
      statuses: STATUSES,
    });
    expect(STATUSES).toHaveLength(7);
    const wrapper = fakeWrapper();
    await wrapper.connect(CONNECT_OPTIONS);
    // The SDK's first `hello`: the Wrapper draws the toasts (RFC-013).
    expect(wrapper.received[0]).toEqual({
      schema: "se.controller/1",
      type: "hello",
      presentations: ["steps", "playback"],
      statuses: STATUSES,
      capabilities: ["inset", "turbo", "overlap", "reveal", "controls"],
      controls: {
        toasts: "wrapper",
        sdk: {
          name: "@intraverse/se-client-game-sdk-ts",
          version: expect.any(String),
        },
      },
    });
  });
});

describe("what the game takes", () => {
  it.each(Object.entries(SNAPSHOTS))(
    "takes the %s snapshot as a fresh, frozen copy",
    (_name, snapshot) => {
      const data = structuredClone(snapshot);
      const copy = parseSnapshot(data) as GameSnapshot;
      expect(copy).toEqual(data);
      expect(copy).not.toBe(data);
      expect(Object.isFrozen(copy)).toBe(true);
      expect(Object.isFrozen(copy.config.steps[0])).toBe(true);
    },
  );

  it("takes a Snapshot with a theme appearance and a mobile device", () => {
    const snapshot = withFields(active, {
      context: {
        language: "en",
        device: "mobile",
        theme: { appearance: "dark" },
      },
    });
    expect(parseSnapshot(snapshot)).toEqual(snapshot);
  });
});

class Copy {
  readonly version = 3;
  readonly presentation = "steps";
}

const step = (fields: Record<string, unknown>): Record<string, unknown> =>
  withFields(active, {
    config: {
      kind: "steps",
      steps: [{ ...active.config.steps[0], ...fields }],
    },
  });

/** The active Snapshot with `change` applied to a copy of its coin step. */
const changedStep = (
  change: (step: Record<string, unknown>) => void,
): Record<string, unknown> => {
  const coin: Record<string, unknown> = { ...active.config.steps[0] };
  change(coin);
  return withFields(active, { config: { kind: "steps", steps: [coin] } });
};

/** The active Snapshot with `steps` as its config's steps. */
const withSteps = (steps: unknown): Record<string, unknown> =>
  withFields(active, { config: { kind: "steps", steps } });

const accessor = (value: unknown): PropertyDescriptor => ({
  get: () => value,
  enumerable: true,
});

describe("what the game refuses without running a getter", () => {
  it("refuses an accessor on an optional field, which would read as absent", () => {
    const snapshot = changedStep(coin => {
      Object.defineProperty(coin, "selectedIndex", accessor(1));
    });
    expect(parseSnapshot(snapshot)).toBeUndefined();
  });

  it("refuses an accessor on an optional Snapshot field", () => {
    const snapshot = withFields(active, {});
    Object.defineProperty(snapshot, "closeReason", accessor("expired"));
    expect(parseSnapshot(snapshot)).toBeUndefined();
  });

  it("refuses a step that is an accessor item", () => {
    const steps: unknown[] = [];
    Object.defineProperty(steps, 0, accessor(active.config.steps[0]));
    expect(parseSnapshot(withSteps(steps))).toBeUndefined();
  });

  it("refuses sparse steps, and steps with an extra property", () => {
    const sparse: unknown[] = [];
    sparse[1] = active.config.steps[0];
    expect(parseSnapshot(withSteps(sparse))).toBeUndefined();
    const extra = Object.assign([active.config.steps[0]], { extra: 1 });
    expect(parseSnapshot(withSteps(extra))).toBeUndefined();
  });
});

describe("what the game refuses (schema refusal)", () => {
  it.each<[string, unknown]>([
    ["a JSON text", JSON.stringify(active)],
    ["an array", [active]],
    ["null", null],
    ["a string", "active"],
    ["a class instance", new Copy()],
    ["a symbol key", { ...active, [Symbol("x")]: 1 }],
    [
      "a proxy that throws",
      new Proxy(
        {},
        {
          getPrototypeOf: () => {
            throw new Error("trap");
          },
        },
      ),
    ],
    ["a missing field", withFields(active, { status: undefined })],
    ["an extra field", withFields(active, { message: "no" })],
  ])("refuses %s", (_name, data) => {
    expect(parseSnapshot(data)).toBeUndefined();
  });

  it.each<[string, unknown]>([
    ["an se.snapshot/1 field", withFields(active, { bet: { value: "1" } })],
    ["proofs", withFields(active, { proofs: {} })],
    ["an undefined version", withFields(active, { version: undefined })],
    ["a negative version", withFields(active, { version: -1 })],
    ["a fractional version", withFields(active, { version: 1.5 })],
    [
      "the playback presentation",
      withFields(active, { presentation: "playback" }),
    ],
    ["an unknown status", withFields(active, { status: "paused" })],
    [
      "a close reason other than expired",
      withFields(active, { closeReason: "voided" }),
    ],
    ["a non-string round id", withFields(active, { roundId: 7 })],
    ["a negative step", withFields(active, { step: -1 })],
    [
      "a non-finite multiplier",
      withFields(active, { currentMultiplier: Number.NaN }),
    ],
    [
      "a context field outside the list",
      withFields(active, {
        context: { ...active.context, sessionId: "ses_1" },
      }),
    ],
    [
      "a theme palette",
      withFields(active, {
        context: { ...active.context, theme: { colorPalette: {} } },
      }),
    ],
    [
      "an unknown appearance",
      withFields(active, {
        context: { ...active.context, theme: { appearance: "sepia" } },
      }),
    ],
    [
      "an unknown device",
      withFields(active, { context: { ...active.context, device: "tv" } }),
    ],
    [
      "another config kind",
      withFields(active, { config: { kind: "playback", steps: [] } }),
    ],
    [
      "steps that are not an array",
      withFields(active, { config: { kind: "steps", steps: {} } }),
    ],
    ["a step with an extra field", step({ tileStyle: "x" })],
    ["a step with no options", step({ optionCount: 0 })],
    ["more options than the game builds tiles for", step({ optionCount: 33 })],
    ["an option count of two billion", step({ optionCount: 2_000_000_000 })],
    [
      "more steps than the game builds rows for",
      withFields(active, {
        config: {
          kind: "steps",
          steps: Array.from({ length: 101 }, (_, index) => ({
            ...active.config.steps[0],
            index,
          })),
        },
      }),
    ],
    ["a selected index out of range", step({ selectedIndex: 2 })],
    ["a losing index out of range", step({ losingIndex: 2 })],
    [
      "a non-finite step multiplier",
      step({ multiplier: Number.POSITIVE_INFINITY }),
    ],
  ])("refuses a snapshot with %s", (_name, snapshot) => {
    expect(parseSnapshot(snapshot)).toBeUndefined();
  });
});
