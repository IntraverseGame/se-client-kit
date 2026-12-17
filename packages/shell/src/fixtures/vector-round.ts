// Test-only: a vendored Cash or Crash round (`snapshot/valid/cashorcrash-*`)
// played through the shell's signing path: its `readyHash` is `T_0`, its steps
// give the legal moves, and each move is signed by the round's transcript state
// and encoded as the shell sends it. Nothing is sent.

import type { Address, Bytes32, Hex } from "@intraverse/se-client-signing";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { roundIdBytes32 } from "../bytes32-text.ts";
import { createRoundDelivery } from "../round-delivery.ts";
import { type Legality, legalCashOut, legalMove } from "../round-legality.ts";
import type { Sent } from "../round-request.ts";
import { createFakePlay } from "./fake-play.ts";
import { openTestSession, settledForTest } from "./session.ts";
import { domain, hex, record, validated, vectorInput } from "./vectors.ts";

export type VectorRound = {
  readonly roundId: string;
  /** The round's `T_0`: the vector's `readyHash`. */
  readonly readyHash: Hex;
  /** The session's action key. */
  readonly address: Address;
  /** Signs the game's pick at the shell's progress, and sees it applied. */
  readonly pick: (pick: {
    readonly step: number;
    readonly option: number;
  }) => Sent;
  /** Signs the cash-out at the shell's progress. */
  readonly cashOut: () => Sent;
};

/** The vendored round `name`, at its `T_0`, ready to sign. */
export const vectorRound = async (name: string): Promise<VectorRound> => {
  const input = vectorInput(name);
  const roundId = String(input["roundId"]);
  const fairness = record(
    record(input["proofs"], `${name}.proofs`)["fairnessProof"],
    `${name}.fairnessProof`,
  );
  const readyHash = hex(fairness, "readyHash", `${name}.fairnessProof`);
  const session = await openTestSession();
  const signer = session.openRound({
    roundId,
    round: roundIdBytes32(roundId) as Bytes32,
    initial: settledForTest(readyHash),
    domain,
  });
  const delivery = createRoundDelivery(
    {
      transport: createFakePlay().transport,
      authorization: () => "Bearer placeholder",
    },
    { roundId, observe: () => Promise.resolve(), signer: () => signer },
  );
  // The round `active` after `step` moves, with the vector's own steps.
  const at = (step: number): ValidSnapshotV2 =>
    validated({
      ...vectorInput("config-lifecycle-active"),
      roundId,
      config: input["config"],
      step,
    });
  const sign = (legality: Legality): Sent => {
    if (!legality.legal)
      throw new TypeError("fixture: the action is not legal");
    return delivery.sign(signer, legality.request);
  };
  return {
    roundId,
    readyHash,
    address: session.address(),
    pick: value => {
      const applied = signer.nextSequence() - 1;
      const sent = sign(legalMove(at(applied), applied, value));
      signer.observe(at(applied + 1));
      return sent;
    },
    cashOut: () => {
      const applied = signer.nextSequence() - 1;
      return sign(legalCashOut(at(applied), applied));
    },
  };
};
