// One round's W-26 verification: checks 1 to 5 over the round's Snapshots, the
// tip check's decision (W-26b), and the re-issue rule, combined into what the
// shell may do. It decides; it signs nothing. The round flow (round-flow.ts)
// acts on it: it opens the transcript state with the settled `T_0`, takes
// moves only while the verdict is `ready`, signs the required `PlayerCancel`,
// and applies a re-issue to the transcript state.
//
// - `T_0` is settled only when checks 1 to 5 pass (W-26).
// - Nothing is signed for the round, and the game is not shown, until the
//   Snapshot is `active` and every check passes, the tip check included.
// - A `PlayerCancel` may be signed only when `T_0` is settled and only the tip
//   check, the delegation check (W-72), or both failed, once the round is
//   `active` (W-25, W-26). Either failing before check 5 has run waits for it;
//   if check 5 then fails, nothing is signed. After a re-issue, or a changed
//   delegation, nothing more is signed, not even a cancel.

import type { ValidSnapshot } from "@intraverse/se-client-snapshot";

import type { ChainConfig } from "./chain-config.ts";
import type { ChainDecision, FailReason } from "./chain-decision.ts";
import {
  type AuthCheck,
  type CheckReason,
  checkCreateRoundAuth,
  checkReady,
  type CreateRoundAuthProof,
  type ReadyCheck,
  type SettledInitial,
  type StartRequest,
} from "./create-round-auth.ts";
import {
  type CarriedDelegation,
  createDelegationCheck,
} from "./delegation-check.ts";
import type { DelegationFailure } from "./delegation-types.ts";
import { isReissue } from "./reissue.ts";
import type { TipCheckFailure } from "./tip-check.ts";

/** Why the tip check failed (W-26b), or `bind` for the bind rule alone. */
export type TipFailure = TipCheckFailure | "bind";

/** Why the round failed verification. */
export type VerificationFailure =
  | CheckReason
  /** A later read carried a different `proofs.createRoundAuth` (W-26). */
  | "reissued"
  /** Only the tip check (or its bind rule) failed: `T_0` is settled. */
  | "tip-check"
  /**
   * The delegation check failed (W-72; `delegationFailure` says why): with
   * `T_0` settled unless it is `changed`, which is handled as a re-issue.
   */
  | "delegation";

export type RoundVerdict =
  | {
      /**
       * Not every check has passed yet (or the round is still `starting`): the
       * game is not shown and nothing is signed.
       */
      readonly state: "checking";
    }
  | {
      /**
       * Every check passed and the round is `active`: the game may be shown,
       * the first move links to `initial`, and, `T_0` being settled, a cancel
       * the player asks for in a config round with no move made may be signed
       * (W-25, W-31).
       */
      readonly state: "ready";
      /** `T_0`, settled. */
      readonly initial: SettledInitial;
    }
  | {
      /** The round failed verification: it is never shown as ready. */
      readonly state: "failed";
      readonly failure: VerificationFailure;
      /** The tip check's failure, when `failure` is `tip-check`. */
      readonly tipFailure?: TipCheckFailure | "bind";
      /** The delegation check's failure, when `failure` is `delegation`. */
      readonly delegationFailure?: DelegationFailure;
      /**
       * What the player is shown: "this round failed verification", or "could
       * not verify the chain" for a tip check that could not read the chain
       * (W-26a). When `cancel` is set, "and was canceled" is added to the
       * former once the cancel is accepted.
       */
      readonly shown: FailReason;
      /** `T_0`, when it was settled before the failure. */
      readonly initial?: SettledInitial;
      /**
       * `true` exactly when the shell must sign `PlayerCancel` now: `T_0` is
       * settled, only the tip check, the delegation check (not `changed`), or
       * both failed, the round is `active`, and there was no re-issue.
       * Otherwise nothing is signed for the round, not even `PlayerCancel`, and
       * it ends by its game's expiry rule.
       */
      readonly cancel: boolean;
    };

/** What the round's evidence keeps of its `CreateRoundAuth` (W-26, W-27). */
export type AuthEvidence = {
  /** The first `proofs.createRoundAuth` received for the round. */
  readonly first: CreateRoundAuthProof | undefined;
  /** Every different one received later, in order (re-issues). */
  readonly reissues: readonly CreateRoundAuthProof[];
};

export type RoundVerification = {
  /** Reads a validated Snapshot of the round; another round's is ignored. */
  readonly observe: (snapshot: ValidSnapshot) => RoundVerdict;
  /** Takes the tip check's decision for the round (W-26b). */
  readonly observeTip: (decision: ChainDecision) => RoundVerdict;
  readonly verdict: () => RoundVerdict;
  readonly evidence: () => AuthEvidence;
  /** Each distinct `proofs.keyDelegation` read for the round (W-72). */
  readonly delegationEvidence: () => readonly CarriedDelegation[];
};

export type RoundVerificationOptions = {
  readonly config: ChainConfig;
  /** The Snapshot `roundId` the `start` response named. */
  readonly roundId: string;
  /** What the shell sent in `start`. */
  readonly request: StartRequest;
};

const CHECKING: RoundVerdict = Object.freeze({ state: "checking" });

/**
 * Whether the round was re-issued, or its delegation changed, which is handled
 * as a re-issue (W-26, W-72): nothing more is signed for it, not even a
 * cancel.
 */
export const isReissued = (verdict: RoundVerdict): boolean =>
  verdict.state === "failed" &&
  (verdict.failure === "reissued" || verdict.delegationFailure === "changed");

const failed = (
  failure: VerificationFailure,
  extra: {
    readonly initial?: SettledInitial;
    readonly delegationFailure?: DelegationFailure;
  } = {},
): RoundVerdict =>
  Object.freeze({
    state: "failed",
    failure,
    shown: "verification-failed",
    cancel: false,
    ...extra,
  });

export const createRoundVerification = (
  options: RoundVerificationOptions,
): RoundVerification => {
  const { config, roundId, request } = options;
  let first: CreateRoundAuthProof | undefined;
  const reissues: CreateRoundAuthProof[] = [];
  let auth: AuthCheck | undefined;
  let ready: ReadyCheck | undefined;
  let tip: ChainDecision | undefined;
  let status: ValidSnapshot["status"] | undefined;
  const delegation = createDelegationCheck(request.delegation);
  // Which of the tip check and the delegation check failed first: the one the
  // round's failure names (a cancel is signed once, whichever it is).
  let firstFailed: "tip" | "delegation" | undefined;

  const decide = (): RoundVerdict => {
    const initial = ready?.status === "settled" ? ready.initial : undefined;
    const settled = initial === undefined ? {} : { initial };
    if (reissues.length > 0) return failed("reissued", settled);
    const delegationFailure = delegation.failure();
    // A changed delegation is handled as a re-issue (W-72).
    if (delegationFailure === "changed") {
      return failed("delegation", { ...settled, delegationFailure });
    }
    if (auth === undefined || auth.status === "waiting") return CHECKING;
    if (auth.status === "refused") return failed(auth.reason);
    if (ready === undefined || ready.status === "waiting") return CHECKING;
    if (ready.status === "refused") return failed(ready.reason);
    const cancel = status === "active";
    if (firstFailed === "delegation" && delegationFailure !== undefined) {
      return Object.freeze({
        state: "failed",
        failure: "delegation",
        delegationFailure,
        shown: "verification-failed",
        initial: ready.initial,
        cancel,
      });
    }
    if (tip === undefined) return CHECKING;
    if (tip.verdict === "fail") {
      return Object.freeze({
        state: "failed",
        failure: "tip-check",
        tipFailure: tip.failure,
        shown: tip.reason,
        initial: ready.initial,
        cancel,
      });
    }
    return status === "starting" || status === undefined
      ? CHECKING
      : Object.freeze({ state: "ready", initial: ready.initial });
  };

  let current: RoundVerdict = CHECKING;

  const observe = (snapshot: ValidSnapshot): RoundVerdict => {
    if (snapshot.status === "idle" || snapshot.roundId !== roundId) {
      return current;
    }
    status = snapshot.status;
    const carried = snapshot.proofs?.createRoundAuth;
    if (first === undefined) {
      first = carried;
    } else if (carried !== undefined) {
      // Kept once per distinct object: the same re-issue read twice is one.
      const known = [first, ...reissues].some(k => !isReissue(k, snapshot));
      if (!known) reissues.push(carried);
    }
    // Checks 1 to 4 run once, on the first Snapshot that carries the object
    // (or fail `missing` once the round is past `starting` without it).
    if (auth === undefined || auth.status === "waiting") {
      auth = checkCreateRoundAuth(config, request, snapshot);
    }
    // Check 5 runs once `readyHash` arrives (or fails `missing` by `active`).
    if (
      auth.status === "passed" &&
      (ready === undefined || ready.status === "waiting")
    ) {
      ready = checkReady(auth.created, snapshot);
    }
    delegation.observe(snapshot);
    if (delegation.failure() !== undefined) firstFailed ??= "delegation";
    current = decide();
    return current;
  };

  const observeTip = (decision: ChainDecision): RoundVerdict => {
    // The round has one tip check; a second decision does not replace it.
    tip ??= decision;
    if (tip.verdict === "fail") firstFailed ??= "tip";
    current = decide();
    return current;
  };

  return Object.freeze({
    observe,
    observeTip,
    verdict: () => current,
    evidence: (): AuthEvidence =>
      Object.freeze({ first, reissues: Object.freeze([...reissues]) }),
    delegationEvidence: delegation.evidence,
  });
};

/**
 * Which check refused a round (a machine code; the Wrapper gives each a player
 * label, W-48, RFC-005): one of W-26's five check reasons (`missing`,
 * `pinned-mismatch`, `cross-field`, `recover-mismatch`, `ready-mismatch`),
 * `reissued` (a re-issue, W-26), `tip-check` (W-26a, W-26b; `tipFailure` says
 * why), `delegation` (W-72; `delegationFailure` says why), or `changed` (a book
 * round whose record changed, W-52).
 */
export type RoundFailure = VerificationFailure | "changed";

/** Why the tip check failed (W-26a, W-26b), or `bind` for the bind rule alone. */
export type RoundTipFailure = TipFailure;
