// The round flows' tip check, as the session wires it (W-26, W-26b): the tip
// check over the configuration's endpoints for the round's entropy source,
// through the Wrapper's JSON-RPC transport, decided with the bind rule. `N` is
// the Snapshot's `proofs.randomnessProof.blockNumber`; the bind's mode is the
// session's provisional input (no vendored contract carries it yet). Beside
// it, the signed start's session parts, whose slot read uses the same
// transport, endpoints, and quorum (W-78).

import type { Clock } from "@intraverse/se-client-play-client";
import type { ValidSnapshot } from "@intraverse/se-client-snapshot";

import type { ChainConfig } from "./chain-config.ts";
import {
  type BindMode,
  type ChainDecision,
  decideChain,
} from "./chain-decision.ts";
import { ShellError } from "./errors.ts";
import type { RpcTransport } from "./rpc-transport.ts";
import type { SessionParts } from "./session-options.ts";
import {
  createSignedStartParts,
  type SignedStartParts,
} from "./start-parts.ts";
import { runTipCheck } from "./tip-check.ts";

export type SessionTipOptions = {
  readonly config: ChainConfig;
  readonly rpc: RpcTransport;
  readonly clock: Clock;
  readonly bindMode: BindMode;
};

/**
 * The tip check of a round's Snapshot. A Snapshot without
 * `proofs.randomnessProof` is `invalid-input` (the round flow calls it only
 * with one); a rejection leaves the verdict `checking`, so nothing is signed.
 */
export const sessionTipCheck =
  (options: SessionTipOptions) =>
  async (snapshot: ValidSnapshot): Promise<ChainDecision> => {
    const proof = snapshot.proofs?.randomnessProof;
    if (proof === undefined) throw new ShellError("invalid-input");
    const record = await runTipCheck({
      config: options.config,
      source: proof.source,
      transport: options.rpc,
      clock: options.clock,
    });
    return decideChain(record, {
      mode: options.bindMode,
      blockNumber: BigInt(proof.blockNumber),
    });
  };

/**
 * The session's signed-start parts (W-77 to W-79), made once at open: the slot
 * read over the same endpoints and quorum as the tip check, the seed store, and
 * the mode's cost lookup. Memory only.
 */
export const sessionSignedStart = (
  options: SessionTipOptions & Pick<SessionParts, "seedRandom" | "modeCost">,
  sessionId: string,
): SignedStartParts =>
  createSignedStartParts(
    {
      config: options.config,
      rpc: options.rpc,
      clock: options.clock,
      ...(options.seedRandom === undefined
        ? {}
        : { seedRandom: options.seedRandom }),
      ...(options.modeCost === undefined ? {} : { modeCost: options.modeCost }),
    },
    sessionId,
  );
