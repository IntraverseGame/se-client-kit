// The bet of the player-seed rule set (W-82 to W-84): the seed made and stored
// before the bet leaves, the bet that carries its hash, and what follows the
// answer. The bet always carries the seed hash; the answer is a `se.snapshot/2`
// round, which runs the flow (seeded-round.ts). An answer of the old rule set
// (`se.snapshot/1`) is refused, with the seed dropped (W-82).
//
// A bet with no answer is never repeated: the shell polls the Snapshot, first
// after 0.5 s. A round with this bet's seed hash continues the flow; the engine
// saying no round was made (`idle`) drops the seed (W-84).

import {
  newIntent,
  type StartRoundRequest,
} from "@intraverse/se-client-play-client";
import { validateAmountRequest } from "@intraverse/se-client-snapshot";

import { ShellError } from "./errors.ts";
import { keyDelegationOf, sendBet } from "./seeded-bet.ts";
import { makeSeed } from "./seeded-checks.ts";
import { createSeededRound } from "./seeded-round.ts";
import type { PlayerSeedStartOptions } from "./seeded-start-types.ts";

type SessionRound = Parameters<PlayerSeedStartOptions["onFlow"]>[0];

/**
 * Starts a round (W-22, W-82 to W-86): the seed, stored; the bet with its hash;
 * then the answer's round is read in. Resolves with the round the session
 * holds, or `undefined` when the session's W-53 guard refused the answer. A
 * full evidence store is `evidence-full`, with nothing sent; a round of the old
 * rule set `old-rule-refused`; a Play API failure is thrown for the session to
 * read.
 */
export const startPlayerSeedRound = async (
  options: PlayerSeedStartOptions,
): Promise<SessionRound | undefined> => {
  const { seeded, bet: asked, grantId, delegation } = options;
  const { session, transport, authorization, config } = options.wire;
  const bet = validateAmountRequest(asked);
  if (!bet.ok) throw new ShellError("invalid-input");
  if (grantId !== undefined && grantId.trim() === "") {
    throw new ShellError("invalid-input");
  }
  const actionKey = session.address();
  // W-83: made and stored before the bet leaves. A full store refuses the bet.
  const seed = makeSeed(seeded.random, options.typed ?? "");
  const stored = seeded.evidence.reserve({
    fresh: seed.fresh,
    typed: seed.typed,
  });
  if (stored === "full") throw new ShellError("evidence-full");

  const { idempotencyKey } = newIntent(options.randomUuid);
  const body: StartRoundRequest = {
    idempotencyKey,
    bet: bet.value,
    actionKey,
    playerSeedHash: seed.playerSeedHash,
    ...(grantId === undefined ? {} : { grantId }),
    ...(delegation === undefined
      ? {}
      : { keyDelegation: keyDelegationOf(delegation) }),
  };
  const answered = await sendBet(
    { ...options.wire, ended: options.ended, clock: seeded.clock },
    body,
    () => {
      seeded.evidence.drop(stored);
    },
  );
  // `sendBet` gives a round to take in; an idle document is the type's other case.
  if (answered.status === "idle") throw new ShellError("snapshot-rejected");
  const snapshot = answered;

  // The answer named the round: its record moves to the round's key.
  const evidenceId = seeded.evidence.bind(stored, snapshot.roundId ?? "");
  if (options.admit?.(snapshot) === false) return undefined;
  const round = createSeededRound(
    {
      session,
      transport,
      authorization,
      config,
      clock: seeded.clock,
      store: seeded.evidence,
      evidenceId: evidenceId === "full" ? stored : evidenceId,
      seed,
      game: seeded.game,
      pinGame: seeded.pinGame,
      modeCost: seeded.modeCost,
      request: {
        actionKey,
        bet: { value: bet.value.value, unit: bet.value.unit },
        ...(grantId === undefined ? {} : { grantId }),
        ...(delegation === undefined ? {} : { delegation }),
      },
      ...(options.admit === undefined ? {} : { admit: options.admit }),
      ended: options.ended,
      ...(options.newest === undefined ? {} : { newest: options.newest }),
      ...(seeded.halted === undefined ? {} : { halted: seeded.halted }),
      onFailed: seeded.onFailed,
      onResult: () => {
        options.onResult?.(round);
      },
    },
    snapshot,
  );
  seeded.opened(evidenceId === "full" ? stored : evidenceId, round);
  options.onFlow(round);
  if (evidenceId === "full") round.abortEvidence();
  await round.begin();
  return round;
};
