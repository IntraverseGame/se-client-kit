// Test-only: lets the fixture clock run while a call is pending.

import { settleMany } from "./play-session.ts";

/**
 * Resolves `call`, advancing `clock` by `stepMs` after each settle of the
 * microtasks.
 */
export const runClock = async <T>(
  clock: { readonly advance: (ms: number) => void },
  call: Promise<T>,
  stepMs = 250,
): Promise<T> => {
  const state = { done: false };
  const result = call.finally(() => {
    state.done = true;
  });
  for (let turn = 0; turn < 400 && !state.done; turn += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one turn of the clock at a time
    await settleMany();
    clock.advance(stepMs);
  }
  return result;
};
