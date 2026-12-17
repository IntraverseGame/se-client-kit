// Test-only: the SDK's fake Wrapper (`/testing`) as the game's parent, at a
// fixed origin, refusing the HUD unless told otherwise, so a test plays the
// game as the Wrapper's bar does; and how a test hands it the raw messages the
// fixtures build, malformed ones included.

import type { RejectReason } from "@intraverse/se-client-game-sdk-ts";
import {
  createFakeWrapper,
  type FakeWrapper,
  type FakeWrapperOptions,
} from "@intraverse/se-client-game-sdk-ts/testing";

export type { FakeWrapper };

export const PARENT_ORIGIN = "https://wrapper.example.test";

/** A fake Wrapper at `PARENT_ORIGIN` that refuses the HUD by default. */
export const fakeWrapper = (options: FakeWrapperOptions = {}): FakeWrapper =>
  createFakeWrapper({ answer: "refuse", origin: PARENT_ORIGIN, ...options });

/**
 * Sends `data` to the game as it is: a fixture's message with its `schema`, or
 * one the SDK or the game must refuse.
 */
export const send = (wrapper: FakeWrapper, data: unknown): void => {
  wrapper.send(data as Parameters<FakeWrapper["send"]>[0]);
};

/** The `type`s of what the game sent, in order. */
export const sentTypes = (wrapper: FakeWrapper): string[] =>
  wrapper.received.map(message => message.type);

/** Lets the SDK's settled promises run (a refused command's rejection). */
export const settle = (): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, 0);
  });

/** Rejects the game's last pick with `reason`, and lets the game take it. */
export const rejectPick = async (
  wrapper: FakeWrapper,
  reason: RejectReason,
): Promise<void> => {
  wrapper.reject(wrapper.last("action")?.id ?? "", reason);
  await settle();
};
