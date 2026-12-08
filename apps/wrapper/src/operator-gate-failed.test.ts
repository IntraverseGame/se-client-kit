// ADR-016, W-49b's amendment: the failed-round message of `se.operator/2`.
// One call of the gate's `roundFailed` posts one message, exactly
// `{ schema: "se.operator/2", type: "roundFailed" }`, to the operator origin
// once the gate is open; before that, or on a page that is not framed, nothing.
// The version 1 messages keep their schema.

import {
  OPERATOR_SCHEMA,
  type OperatorWindow,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import type { EnvironmentConfig } from "./environment-config.ts";
import { DIRECT, OPERATOR, WELCOME_POST } from "./fixtures/framed-boot.ts";
import { manualTimers } from "./fixtures/manual-timers.ts";
import { createOperatorGate } from "./operator-gate.ts";

const ROUND_FAILED = Object.freeze({
  message: { schema: "se.operator/2", type: "roundFailed" },
  targetOrigin: OPERATOR,
});

const setup = (framed: boolean) => {
  const posted: { message: unknown; targetOrigin: string }[] = [];
  const parent: OperatorWindow = {
    postMessage: (message, targetOrigin) => {
      posted.push({ message: structuredClone(message), targetOrigin });
    },
  };
  const gate = createOperatorGate({
    window: { addEventListener: () => {}, removeEventListener: () => {} },
    timers: manualTimers(),
    embedding: framed
      ? DIRECT
      : { framed: false, nested: false, ancestorOrigins: undefined },
    ...(framed ? { parent } : {}),
  });
  const open = () =>
    gate.open({ operatorOrigins: [OPERATOR] } as unknown as EnvironmentConfig);
  return { gate, open, posted };
};

describe("the failed-round message (ADR-016)", () => {
  it("is sent once per call as se.operator/2, after the v1 welcome", async () => {
    const { gate, open, posted } = setup(true);
    await open();
    gate.roundFailed();
    gate.roundFailed();
    expect(posted).toEqual([WELCOME_POST, ROUND_FAILED, ROUND_FAILED]);
    expect(WELCOME_POST.message).toMatchObject({ schema: OPERATOR_SCHEMA });
  });

  it("is not sent before the gate is open", () => {
    const { gate, posted } = setup(true);
    gate.roundFailed();
    expect(posted).toEqual([]);
  });

  it("is not sent from a page that is not framed", async () => {
    const { gate, open, posted } = setup(false);
    await open();
    gate.roundFailed();
    expect(posted).toEqual([]);
  });
});
