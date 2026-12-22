// T-99's game half for the game's own Sound button (ADR-020, RFC-012): it shows
// only while the round is `active`, is a switch named "Sound" that mirrors the
// sound the game plays with; with the Wrapper's `sound` it asks and changes only
// on the answer, after the fallback it is the game's own control, and a late
// `sound` takes control back. A result cues once per round, as it is revealed.

import { describe, expect, it } from "vitest";

import { fakeContext } from "./fixtures/audio.ts";
import { CASH_OR_CRASH } from "./fixtures/cash-or-crash.ts";
import { fakeParent, PARENT_ORIGIN } from "./fixtures/parent.ts";
import {
  SNAPSHOTS,
  snapshotMessage,
  withFields,
} from "./fixtures/snapshots.ts";
import type { GameTimers } from "./inset.ts";
import { mountGame } from "./mount.ts";
import { helloMessage, SCHEMA } from "./protocol.ts";
import type { AudioContextFactory } from "./sound.ts";

const sound = (on: boolean) => ({ schema: SCHEMA, type: "sound", on });

/** A won copy of a round of its own for each `n` (lowercase round ids). */
const wonIn = (n: number) =>
  snapshotMessage(
    withFields(SNAPSHOTS.won, {
      roundId: `01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c${n.toString(16).padStart(2, "0")}`,
    }),
  );

type Timer = { readonly callback: () => void };

const mounted = (audio?: AudioContextFactory) => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const parent = fakeParent();
  const pending: Timer[] = [];
  const timers: GameTimers = {
    setTimeout: callback => {
      const timer = { callback };
      pending.push(timer);
      return timer;
    },
    clearTimeout: handle => {
      const at = pending.indexOf(handle as Timer);
      if (at !== -1) pending.splice(at, 1);
    },
  };
  mountGame({
    doc: document,
    host,
    parent: parent.window,
    parentOrigin: PARENT_ORIGIN,
    listen: parent.listen,
    timers,
    ...(audio === undefined ? {} : { audio }),
  });
  const button = (): HTMLButtonElement => {
    const found = host.querySelector<HTMLButtonElement>(".rg-sound");
    if (found === null) throw new Error("no Sound button");
    return found;
  };
  const root = document.documentElement;
  return { parent, pending, button, root };
};

describe("the game's own Sound button", () => {
  it("is a switch named Sound, shown only while the round is active", () => {
    const { parent, button } = mounted();
    expect(button().hidden).toBe(true);
    expect(button().getAttribute("role")).toBe("switch");
    expect(button().textContent).toBe("Sound");
    parent.send(snapshotMessage(SNAPSHOTS.idle));
    expect(button().hidden).toBe(true);
    parent.send(snapshotMessage(SNAPSHOTS.active));
    expect(button().hidden).toBe(false);
    parent.send(snapshotMessage(SNAPSHOTS.won));
    expect(button().hidden).toBe(true);
  });

  it("is shown on a board's active round too", () => {
    const { parent, button } = mounted();
    parent.send(snapshotMessage(CASH_OR_CRASH.active));
    expect(button().hidden).toBe(false);
  });

  it("mirrors each sound the Wrapper sends", () => {
    const { parent, button, root } = mounted();
    expect(button().getAttribute("aria-checked")).toBe("false");
    parent.send(sound(true));
    expect(button().getAttribute("aria-checked")).toBe("true");
    expect(root.dataset["sound"]).toBe("true");
    parent.send(sound(false));
    expect(button().getAttribute("aria-checked")).toBe("false");
  });

  it("asks the Wrapper, and changes only on the answer", () => {
    const { parent, button, root } = mounted();
    parent.send(sound(true));
    parent.send(snapshotMessage(SNAPSHOTS.active));
    const before = parent.posted.length;
    button().click();
    expect(parent.posted.slice(before)).toEqual([
      { message: sound(false), targetOrigin: PARENT_ORIGIN },
    ]);
    expect(button().getAttribute("aria-checked")).toBe("true");
    expect(root.dataset["sound"]).toBe("true");
    parent.send(sound(false));
    expect(button().getAttribute("aria-checked")).toBe("false");
  });

  it("is the game's own control after the fallback, until a late sound", () => {
    const { parent, pending, button, root } = mounted();
    pending[0]?.callback();
    expect(parent.posted.map(({ message }) => message)).toEqual([
      helloMessage(),
      helloMessage(false),
    ]);
    parent.send(snapshotMessage(SNAPSHOTS.active));
    button().click();
    expect(button().getAttribute("aria-checked")).toBe("true");
    expect(root.dataset["sound"]).toBe("true");
    expect(parent.posted).toHaveLength(2);
    // A late `sound`: the Wrapper's again, so a press asks.
    parent.send(sound(false));
    button().click();
    expect(parent.posted.at(-1)?.message).toEqual(sound(true));
    expect(button().getAttribute("aria-checked")).toBe("false");
  });
});

describe("a result's cue", () => {
  it("plays once per round, also when a forgotten round comes again", () => {
    const { context, tones } = fakeContext();
    const { parent } = mounted(() => context);
    parent.send(sound(true));
    // Seventeen rounds: the version rule keeps sixteen, so the first comes
    // back as a new round; the reveal remembers it and so does the cue.
    for (const n of Array.from({ length: 17 }, (_, i) => i)) {
      parent.send(wonIn(n));
    }
    const played = tones.length;
    parent.send(wonIn(0));
    expect(tones).toHaveLength(played);
  });
});
