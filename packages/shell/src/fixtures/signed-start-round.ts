// Test-only: a signed-start book round over the scripted Play API and a
// scripted Solana RPC, with the fixture signing session, a manual timer clock,
// a fixed wall time, and a seeded client-seed source. No network, no real
// clock or randomness.

import {
  type BookRound,
  type BookRoundOptions,
  createBookRound,
} from "../book-round.ts";
import {
  createSignedStartParts,
  type SignedStartInputs,
  type SignedStartParts,
} from "../start-parts.ts";
import { BOOK_ROUND_ID } from "./book.ts";
import { createFakePlay, type FakePlay } from "./fake-play.ts";
import { createManualClock } from "./fake-rpc.ts";
import {
  createFakeSolanaRpc,
  type FakeSolanaRpc,
  type SolanaScript,
} from "./fake-solana-rpc.ts";
import { recordingRandom } from "./seeded.ts";
import { openTestSession } from "./session.ts";
import {
  BET,
  DEADLINE_MS,
  SESSION,
  signedStartConfig,
  startingSnapshot,
} from "./signed-start.ts";

type SignedStartOptions = NonNullable<BookRoundOptions["signedStart"]>;

export type StartedRound = {
  readonly round: BookRound;
  readonly session: SignedStartOptions["session"];
  readonly play: FakePlay;
  readonly rpc: FakeSolanaRpc;
  readonly parts: SignedStartParts;
};

export type RoundSetup = {
  readonly config?: SignedStartInputs["config"];
  readonly scripts?: Readonly<Record<string, SolanaScript>>;
  readonly modeCost?: SignedStartInputs["modeCost"];
  readonly seedRandom?: SignedStartInputs["seedRandom"];
  /** The wall time when the round reads its `start`. */
  readonly now?: number;
  readonly bet?: { readonly value: string; readonly unit: string };
  readonly roundId?: string;
  readonly parts?: SignedStartParts;
  readonly admit?: BookRoundOptions["admit"];
};

/** A book round of `BOOK_ROUND_ID`, its start sent, not yet read. */
export const signedStartRound = async (
  setup: RoundSetup = {},
): Promise<StartedRound> => {
  const config = setup.config ?? signedStartConfig();
  const session = await openTestSession();
  const play = createFakePlay();
  const rpc = createFakeSolanaRpc(setup.scripts ?? {});
  const timers = createManualClock();
  const parts =
    setup.parts ??
    createSignedStartParts(
      {
        config,
        rpc: rpc.transport,
        clock: { ...timers, now: () => setup.now ?? DEADLINE_MS - 5000 },
        seedRandom: setup.seedRandom ?? recordingRandom(9),
        ...(setup.modeCost === undefined ? {} : { modeCost: setup.modeCost }),
      },
      SESSION,
    );
  const round = createBookRound(
    {
      roundId: setup.roundId ?? BOOK_ROUND_ID,
      request: {
        actionKey: session.address(),
        bet: setup.bet ?? BET,
        idempotencyKey: "start-key-1",
      },
    },
    startingSnapshot(),
    {
      ...(setup.admit === undefined ? {} : { admit: setup.admit }),
      signedStart: {
        parts,
        config,
        session,
        transport: play.transport,
        authorization: () => "Bearer placeholder",
      },
    },
  );
  return { round, session, play, rpc, parts };
};
