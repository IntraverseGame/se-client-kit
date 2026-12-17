// The session's actions while a run of autoplay goes (W-61's "Config rounds",
// ADR-027): the game's pick is refused `busy` before the round flow sees it,
// and the run's own move and cash-out go through the flow, their answers
// marked as the run's.

import { describe, expect, it } from "vitest";

import type { PickOutcome } from "./controller-bridge-types.ts";
import { snapshot } from "./fixtures/vectors.ts";
import { createSessionActions } from "./session-actions.ts";
import type { SessionRound } from "./session-round.ts";
import type { ChangeSource, SessionRead } from "./session-types.ts";

const ACCEPTED: PickOutcome = { accepted: true };

const setup = (running: boolean) => {
  const calls: string[] = [];
  const answers: ChangeSource[] = [];
  const flow = {
    latest: () => snapshot("active"),
    lastError: () => null,
    staleRead: () => false,
    pick: (pick: unknown) => {
      calls.push(`pick ${JSON.stringify(pick)}`);
      return Promise.resolve(ACCEPTED);
    },
    cashOut: () => {
      calls.push("cash-out");
      return Promise.resolve(ACCEPTED);
    },
  } as unknown as SessionRound;
  const read: SessionRead = { kind: "snapshot", snapshot: snapshot("active") };
  const actions = createSessionActions({
    reader: { grants: () => Promise.resolve([]) },
    current: () => flow,
    // oxlint-disable-next-line unicorn/no-useless-undefined -- the host's "not closed" answer
    closed: () => undefined,
    changed: () => false,
    settle: () => read,
    oneAtATime: action => action(),
    answer: (_read, source) => {
      answers.push(source);
    },
    running: () => running,
  });
  return { actions, calls, answers };
};

describe("the session's actions during a run (ADR-027)", () => {
  it("refuses the game's pick busy, unseen by the round, while a run goes", async () => {
    const { actions, calls } = setup(true);
    expect(await actions.pick({ step: 1, option: 0 })).toEqual({
      accepted: false,
      reason: "busy",
    });
    expect(calls).toEqual([]);
  });

  it("takes the game's pick through the round with no run", async () => {
    const { actions, calls, answers } = setup(false);
    expect(await actions.pick({ step: 1, option: 0 })).toEqual(ACCEPTED);
    expect(calls).toEqual(['pick {"step":1,"option":0}']);
    expect(answers).toEqual(["pick"]);
  });

  it("signs the run's move and cash-out through the round, as the run's", async () => {
    const { actions, calls, answers } = setup(true);
    await actions.act({ kind: "move", pick: { step: 1, option: 2 } });
    await actions.act({ kind: "cash-out" });
    expect(calls).toEqual(['pick {"step":1,"option":2}', "cash-out"]);
    expect(answers).toEqual(["autoplay", "autoplay"]);
  });
});
