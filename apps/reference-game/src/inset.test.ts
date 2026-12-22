// The game's side of its capabilities (RFC-005, RFC-010, RFC-011, W-38): it
// declares `inset`, `turbo`, and `overlap` in its `hello`; a `layout` sets the
// band its interface stays above (the page's `--rg-inset`, read by the
// stylesheet's body padding); with no `layout`, no `settings`, or no `rounds`
// within `LAYOUT_TIMEOUT_MS` it says a plain `hello` once, lays out with a band
// of 0 where no `layout` came, and still takes a late one; a `layout`, a
// `settings`, and a `rounds` that came in time stop the fallback; a stopped
// game sends nothing more. The timers are fakes the test fires. The settings themselves are turbo.test.ts's.
// The same holds for `sound` (ADR-020): without one in time the game stays
// muted, and a late one is still taken. The sound itself is sound.test.ts's.

import { describe, expect, it } from "vitest";

import { fakeParent, PARENT_ORIGIN } from "./fixtures/parent.ts";
import { type GameTimers, LAYOUT_TIMEOUT_MS } from "./inset.ts";
import { mountGame } from "./mount.ts";
import { helloMessage, parseWrapperMessage, SCHEMA } from "./protocol.ts";

type Timer = { readonly callback: () => void; readonly ms: number };

const fakeTimers = (): GameTimers & { readonly pending: Timer[] } => {
  const pending: Timer[] = [];
  return {
    pending,
    setTimeout: (callback, ms) => {
      const timer = { callback, ms };
      pending.push(timer);
      return timer;
    },
    clearTimeout: handle => {
      const at = pending.indexOf(handle as Timer);
      if (at !== -1) pending.splice(at, 1);
    },
  };
};

const mounted = () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  document.documentElement.style.removeProperty("--rg-inset");
  delete document.documentElement.dataset["inset"];
  document.documentElement.style.removeProperty("--rg-motion");
  delete document.documentElement.dataset["turbo"];
  const parent = fakeParent();
  const timers = fakeTimers();
  const game = mountGame({
    doc: document,
    host,
    parent: parent.window,
    parentOrigin: PARENT_ORIGIN,
    listen: parent.listen,
    timers,
  });
  return { parent, timers, game };
};

/** The `rounds` message (RFC-011): the depth of overlapping book rounds. */
const rounds = (depth: number): unknown => ({
  schema: SCHEMA,
  type: "rounds",
  depth,
});

const layout = (insetBottom: number): unknown => ({
  schema: SCHEMA,
  type: "layout",
  insetBottom,
});

const settings = (turbo: boolean): unknown => ({
  schema: SCHEMA,
  type: "settings",
  turbo,
});

const sound = (on: boolean): unknown => ({
  schema: SCHEMA,
  type: "sound",
  on,
});

const inset = (): string | undefined =>
  document.documentElement.dataset["inset"];

describe("the inset capability (RFC-005)", () => {
  it("declares inset in its hello and waits for layout", () => {
    const { parent, timers } = mounted();
    expect(parent.posted.map(({ message }) => message)).toEqual([
      helloMessage(),
    ]);
    expect(timers.pending.map(timer => timer.ms)).toEqual([LAYOUT_TIMEOUT_MS]);
  });

  it("keeps its interface above each band layout gives, and stops the fallback", () => {
    const { parent, timers } = mounted();
    parent.send(layout(102));
    expect(inset()).toBe("102");
    expect(document.documentElement.style.getPropertyValue("--rg-inset")).toBe(
      "102px",
    );
    // It still waits for its `settings` and its `rounds`.
    expect(timers.pending).toHaveLength(1);
    parent.send(settings(false));
    expect(timers.pending).toHaveLength(1);
    parent.send(rounds(1));
    // And its `sound`.
    expect(timers.pending).toHaveLength(1);
    parent.send(sound(true));
    expect(timers.pending).toEqual([]);
    parent.send(layout(0));
    expect(inset()).toBe("0");
    expect(parent.posted).toHaveLength(1);
  });

  it("falls back to a plain hello, once, when no layout arrives in time", () => {
    const { parent, timers } = mounted();
    timers.pending[0]?.callback();
    expect(parent.posted.map(({ message }) => message)).toEqual([
      helloMessage(),
      helloMessage(false),
    ]);
    expect(inset()).toBe("0");
  });

  it("never falls back on a missing snapshot once all acknowledgements came", () => {
    const { parent, timers } = mounted();
    parent.send(settings(true));
    parent.send(layout(88));
    parent.send(rounds(8));
    parent.send(sound(false));
    expect(timers.pending).toEqual([]);
    expect(parent.posted).toHaveLength(1);
  });

  it("falls back once when settings do not come, keeping the band it was given", () => {
    const { parent, timers } = mounted();
    parent.send(layout(88));
    timers.pending[0]?.callback();
    expect(parent.posted.map(({ message }) => message)).toEqual([
      helloMessage(),
      helloMessage(false),
    ]);
    expect(inset()).toBe("88");
    expect(document.documentElement.dataset["turbo"]).toBe("false");
  });

  it("still takes a layout and settings that come after the fallback", () => {
    const { parent, timers } = mounted();
    timers.pending[0]?.callback();
    expect(inset()).toBe("0");
    parent.send(layout(60));
    parent.send(settings(true));
    expect(inset()).toBe("60");
    expect(document.documentElement.dataset["turbo"]).toBe("true");
    expect(parent.posted).toHaveLength(2);
  });

  it("takes a layout only from its parent, and stops the timer when closed", () => {
    const { parent, timers, game } = mounted();
    parent.send(layout(50), { origin: "https://elsewhere.example.test" });
    expect(inset()).toBeUndefined();
    game.close();
    expect(timers.pending).toEqual([]);
  });

  it("falls back once when rounds do not come (RFC-011)", () => {
    const { parent, timers } = mounted();
    parent.send(layout(88));
    parent.send(settings(false));
    expect(timers.pending).toHaveLength(1);
    timers.pending[0]?.callback();
    expect(parent.posted.map(({ message }) => message)).toEqual([
      helloMessage(),
      helloMessage(false),
    ]);
  });

  it("takes a rounds with a whole depth from 1 (RFC-011)", () => {
    for (const depth of [1, 8]) {
      const data = { schema: "se.controller/1", type: "rounds", depth };
      expect(parseWrapperMessage(data)).toEqual(data);
    }
    for (const depth of [0, -1, 1.5, "8", Number.NaN, undefined]) {
      expect(
        parseWrapperMessage({
          schema: "se.controller/1",
          type: "rounds",
          depth,
        }),
      ).toBeUndefined();
    }
    expect(
      parseWrapperMessage({ ...(rounds(8) as object), extra: true }),
    ).toBeUndefined();
  });

  it("takes a layout with a whole, non-negative insetBottom (RFC-005)", () => {
    for (const insetBottom of [0, 102]) {
      const data = { schema: "se.controller/1", type: "layout", insetBottom };
      expect(parseWrapperMessage(data)).toEqual(data);
    }
    for (const insetBottom of [-1, 1.5, "102", Number.NaN, undefined]) {
      expect(
        parseWrapperMessage({
          schema: "se.controller/1",
          type: "layout",
          insetBottom,
        }),
      ).toBeUndefined();
    }
    expect(
      parseWrapperMessage({
        schema: "se.controller/1",
        type: "layout",
        insetBottom: 0,
        colour: "#000",
      }),
    ).toBeUndefined();
  });
});
