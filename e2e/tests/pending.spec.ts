// The browser rows of the Wrapper's test plan (specs/wrapper.md, T-10 to T-19)
// that cannot run yet. Each is declared with `test.fixme`, so it is reported as
// skipped, never as passed, and has no body. The round rows run on the
// vendored Coin Flip round (harness/round-play.ts): T-10, T-11, T-14, T-15's
// signed action and its resend of a move lost offline, T-16's round errors,
// and T-19 have their own spec files. T-9a's operator embedding, the built
// `se.operator/1` contract (W-49 to W-49f, #42), runs in the Chromium,
// Firefox, and WebKit projects (t9a-embedding, t9a-navigations, and
// t9a-operator-round). T-12's fake (hermetic) row runs on the vendored Cash or
// Crash rounds (t12-cash-out.spec.ts): the cash-out, and the last surviving
// move, after which the round is `won` and nothing is signed. T-12's preview
// row (preview/t12-cash-out.spec.ts) plays the cash-out only.
// When a row cannot run yet, it is declared here with its reason; when it
// becomes runnable, it moves to its own spec file with a real body on the
// harness (fixtures.ts) and leaves this list. T-42's replay of the Solana
// signature vectors waits for the shell's Solana createRoundAuth check; the
// vectors are published but not yet vendored. T-61's refusal line (W-81) waits
// for the Wrapper to keep a refused round's signed-start details past the read
// that follows the void, which answers idle (found by T-61's e2e run).

import { test } from "./harness/fixtures.ts";

const PENDING: readonly (readonly [string, string])[] = [
  [
    "T-42",
    "the two published Solana signature/ vectors (createRoundAuth) replayed once vendored (no Solana signed-action/ vector exists or is needed): waits for the shell's Solana createRoundAuth target check (RFC-007)",
  ],
  [
    "T-61",
    "a start refused SIGNED_START_FAILED shows W-81's refusal line with its code and detail in the round's details: the read after the void answers idle, and the Wrapper drops the round and its signed-start details, so only W-42's alert shows (RFC-008, reported to the human; SECOND_START is no void and the kit never sends a second start, so it has no browser case)",
  ],
];

test.describe("pending: the Wrapper's browser test plan", () => {
  for (const [id, what] of PENDING) {
    test.fixme(`${id}: ${what}`, () => {
      // Pending: see the file comment. No assertion is made, so nothing passes.
    });
  }
});
