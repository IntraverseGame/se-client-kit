// The redeem answer's optional HUD grant (W-104, ADR-023): read as present (a
// JSON object) or absent, never failing a redeem whose code is spent. The
// member is not in the vendored Play API document yet, so the fake serves it as
// an answer written here.

import { beforeEach, describe, expect, it } from "vitest";

import { FIXTURE_LAUNCH_CODE, redeemAnswer } from "./fixtures/play-bodies.ts";
import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { type RedeemedSession, redeemLaunchCode } from "./operations.ts";

let h: ServerHarness;

beforeEach(() => {
  h = createServerHarness();
});

const redeemWith = async (
  controls: unknown,
): Promise<RedeemedSession<unknown>> => {
  // Not the document's type yet: a value, so its closed type does not refuse it.
  const body = { ...redeemAnswer, controls } as typeof redeemAnswer;
  h.server.answer("redeemLaunchCode", { kind: "success", body });
  const result = await redeemLaunchCode(
    h.transport,
    { launchCode: FIXTURE_LAUNCH_CODE },
    { seal: h.seal },
  );
  return result.body;
};

describe("redeemLaunchCode and the HUD grant (W-104)", () => {
  it.each([{}, { future: 1 }])("grants for a controls object %j", async c => {
    expect((await redeemWith(c)).controls).toBe(true);
  });

  it.each([undefined, null, true, "yes", [], 1])(
    "grants nothing for %j, and the redeem succeeds",
    async c => {
      const body = await redeemWith(c);
      expect(Object.hasOwn(body, "controls")).toBe(false);
      expect(body.sessionId).toBe(redeemAnswer.sessionId);
    },
  );
});
