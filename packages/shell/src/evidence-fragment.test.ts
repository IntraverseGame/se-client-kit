// The verify link's fragment from the evidence store (W-98).

import { parseEvidenceFragment } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { evidenceFragmentOf } from "./evidence-fragment.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

describe("evidenceFragmentOf (W-98)", () => {
  it("builds a fragment that parses back to the round's evidence, and none for an unknown round", async () => {
    const { opened, session, engine, store } = await seededSession();
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    const fragment = evidenceFragmentOf(store, engine.roundId) as string;
    expect(parseEvidenceFragment(fragment, engine.roundId)).toMatchObject({
      kind: "evidence",
    });
    expect(evidenceFragmentOf(store, "round-404")).toBeUndefined();
  });
});
