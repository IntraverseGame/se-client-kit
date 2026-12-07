// The bet of the player-seed rule set (W-82 to W-84): the seed made and stored
// before the bet leaves, the bet that carries its hash, and what follows the
// answer. The engine decides the rule set, so the bet always carries the seed
// hash; the answer's Snapshot version decides the rest (W-82): a
// `se.snapshot/2` round runs the new flow (seeded-round.ts), a `se.snapshot/1`
// round is refused (`refuseOldRuleStarts`, W-97) or handed to the `block` flow
// unchanged (round-start.ts), with the seed dropped.
//
// A bet with no answer is never repeated: the shell polls the Snapshot, first
// after 0.5 s. A round with this bet's seed hash continues the flow; the engine
// saying no round was made (`idle`) drops the seed (W-84).

import {
  newIntent,
  type StartRoundRequest,
} from "@intraverse/se-client-play-client";
import { validateAmountRequest } from "@intraverse/se-client-snapshot";

import { blockRound } from "./block-round.ts";
import { ShellError } from "./errors.ts";
import { startSessionRound } from "./round-start.ts";
import { keyDelegationOf, sendBet } from "./seeded-bet.ts";
import { makeSeed } from "./seeded-checks.ts";
import { createSeededRound } from "./seeded-round.ts";
import type { PlayerSeedStartOptions } from "./seeded-start-types.ts";
import { isV1, isV2 } from "./session-snapshot.ts";

type SessionRound = Parameters<PlayerSeedStartOptions["onFlow"]>[0];

/**
 * Starts a round (W-22, W-82 to W-86): the seed, stored; the bet with its hash;
 * then the answer's rule set decides. Resolves with the round the session
 * holds, or `undefined` when the session's W-53 guard refused the answer. A
 * full evidence store is `evidence-full` and a refused old-rule round
 * `old-rule-refused`, with nothing sent for either; a Play API failure is
 * thrown for the session to read, as the `block` flow's are.
 */
export const startPlayerSeedRound = async (
  options: PlayerSeedStartOptions,
): Promise<SessionRound | undefined> => {
  const { seeded, bet: asked, grantId, delegation } = options;
  const { session, transport, authorization, config } = options.block;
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
    { ...options.block, ended: options.ended, clock: seeded.clock },
    body,
    () => {
      seeded.evidence.drop(stored);
    },
  );
  // `sendBet` gives a round to take in; an idle document is the type's other case.
  if (answered.status === "idle") throw new ShellError("snapshot-rejected");
  const snapshot = answered;

  if (isV1(snapshot)) {
    // The engine decided `block` (W-82): the seed is unused and dropped.
    seeded.evidence.drop(stored);
    if (seeded.refuseOldRuleStarts) throw new ShellError("old-rule-refused");
    let held: SessionRound | undefined;
    await startSessionRound({
      ...options.block,
      randomUuid: options.randomUuid,
      bet: asked,
      ...(grantId === undefined ? {} : { grantId }),
      ...(delegation === undefined ? {} : { delegation }),
      answered: {
        snapshot,
        request: {
          actionKey,
          bet: { value: bet.value.value, unit: bet.value.unit },
          ...(grantId === undefined ? {} : { grantId }),
          ...(delegation === undefined ? {} : { delegation }),
        },
        idempotencyKey,
      },
      onFlow: round => {
        held = blockRound(round);
        options.onFlow(held);
      },
    });
    return held;
  }
  if (!isV2(snapshot)) throw new ShellError("snapshot-rejected");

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
      onFailed: seeded.onFailed,
    },
    snapshot,
  );
  seeded.evidence.setOpen(evidenceId === "full" ? stored : evidenceId);
  options.onFlow(round);
  if (evidenceId === "full") round.abortEvidence();
  await round.begin();
  return round;
};
