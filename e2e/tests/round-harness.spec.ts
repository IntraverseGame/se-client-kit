// The round harness's own tests: the fake Play API's check of what the Wrapper
// sends as a move or cash-out (player-seed-ui.ts, `actionCheck`) accepts a
// signed action of the round and refuses anything else, so a round test that
// passes means the Wrapper sent a well-formed action of that round. The check
// is a pure function; no Wrapper session is opened. (The vendored bytes of the
// `block` rule set's moves, and the fake RPC endpoints, are gone with it.)

import { expect, test } from "@playwright/test";

import { seedCase } from "./harness/player-seed-round.ts";
import { actionCheck } from "./harness/player-seed-ui.ts";

const round = seedCase("config");
const check = actionCheck(round);

const move = (fields: Readonly<Record<string, unknown>> = {}): unknown => ({
  idempotencyKey: "0192e4b0-0000-7000-8000-000000000001",
  roundId: round.roundId,
  typedData: "AAAA",
  signature: `0x${"12".repeat(65)}`,
  ...fields,
});

test.describe("the round harness: body checks", () => {
  test("a signed action of this round, with a 65-byte signature, passes", () => {
    expect(check(move())).toBeUndefined();
    expect(check(move({ signature: `0x${"AB".repeat(65)}` }))).toBeUndefined();
  });

  test("another round, no typed data, a short signature, or no key is refused", () => {
    expect(
      check(move({ roundId: "01927c5e-8b3a-7f21-9c4d-000000000001" })),
    ).toBeDefined();
    expect(check(move({ typedData: undefined }))).toBeDefined();
    expect(check(move({ signature: "0x1234" }))).toBeDefined();
    expect(check(move({ signature: undefined }))).toBeDefined();
    expect(check(move({ idempotencyKey: undefined }))).toBeDefined();
    expect(check(null)).toBeDefined();
  });
});
