// Check 10 (V-23), items 1 to 4: the round's signed actions, authenticated with
// `signing`. Item 1: action k has sequence k. Item 2: the first action's
// `previous` is `T_0`, recomputed from `created` and `seedHash` (never the
// body's `readyHash`), and each later one's is the struct hash the page
// recomputed for the one before it. Item 3: each action, hashed as its kind's
// type under the registry pair check 3 selected, recovers (strict
// `recoverAddress`) to `newRound`'s action key. Item 4: `transcriptHash` is the
// last action's struct hash. Items 5 to 9 are not built: they are listed as not
// checked, and the check's status is then never "matches" (shown with every
// comparison). Hex values compare as bytes (`sameHex`). A value `signing`
// refuses is a mismatch naming the action's sequence, never an exception. Pure:
// no clock, no fetch.
// A later increment of #292 (owner: the kit) builds items 5 to 9; V-8 then
// requires check 10 to match.

import {
  type Bytes32,
  domainSeparator,
  hashPlayerAction,
  hashPlayerCancel,
  hashPlayerCashOut,
  hashReady,
  recoverAddress,
  SigningError,
  sameHex,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import {
  type ActionRowShown,
  type CheckResult,
  notChecked,
  settled,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import type { PinPair } from "./pin-pairs.ts";
import type { RoundEvidence, SignedActionEvidence } from "./round-evidence.ts";

/** The most actions the page authenticates: each costs a signature recovery. */
export const MAX_ACTIONS = 1000;
/** The most action rows the page renders, whatever the body holds (V-23). */
export const MAX_DISPLAYED_ACTIONS = 100;

const UINT32_MAX = 0xffff_ffff;
const DOMAIN_NAME = "SuperEngine";
const DOMAIN_VERSION = "1";

const HASH_OF = {
  action: hashPlayerAction,
  cash_out: hashPlayerCashOut,
  cancel: hashPlayerCancel,
} as const;

/** What the page recomputed of one action. */
type Recomputed = {
  readonly structHash: string | undefined;
  readonly recovered: string | undefined;
  /** The refused field, when `signing` refused a value. */
  readonly refusal: string | undefined;
};

const recompute = (
  a: SignedActionEvidence,
  round: Bytes32,
  separator: Bytes32,
): Recomputed => {
  if (a.sequence > UINT32_MAX) {
    return { structHash: undefined, recovered: undefined, refusal: "sequence" };
  }
  // A lone surrogate: `signing` refuses a text that is not well formed.
  if (/\p{Surrogate}/u.test(a.action)) {
    return { structHash: undefined, recovered: undefined, refusal: "action" };
  }
  let structHash: Bytes32;
  try {
    structHash = HASH_OF[a.kind]({
      action: a.action,
      path: a.path,
      sequence: a.sequence,
      round,
      previous: a.previous as Bytes32,
    });
  } catch {
    return { structHash: undefined, recovered: undefined, refusal: "message" };
  }
  try {
    // Refuses a signature that is not canonical and the zero address.
    const recovered = recoverAddress(
      typedDataDigest(separator, structHash),
      a.signature,
    );
    return {
      structHash,
      recovered: recovered.toLowerCase(),
      refusal: undefined,
    };
  } catch (error) {
    const code = error instanceof SigningError ? error.code : "invalid";
    return {
      structHash,
      recovered: undefined,
      refusal: `signature, ${code}`,
    };
  }
};

const byBytes = (
  name: string,
  recomputed: string | undefined,
  evidence: string | undefined,
): Comparison => ({
  name,
  recomputed,
  evidence,
  matches: recomputed !== undefined && sameHex(recomputed, evidence),
});

/** The first comparison that fails, or the last one when every one matches. */
const firstFailing = (
  comparisons: readonly Comparison[],
): Comparison | undefined =>
  comparisons.find(c => !c.matches) ?? comparisons.at(-1);

const UNCHECKED_ITEMS = [
  `${M["actions.item5"]}: ${M["actions.notBuilt"]}`,
  `${M["actions.item6"]}: ${M["actions.notBuilt"]}`,
  `${M["actions.item7"]}: ${M["actions.notBuilt"]}`,
  `${M["actions.item8"]}: ${M["actions.item8Reason"]}`,
  `${M["actions.item9"]}: ${M["actions.notBuilt"]}`,
  M["actions.completeness"],
];

const rowOf = (
  a: SignedActionEvidence,
  recomputed: Recomputed | undefined,
  key: string,
): ActionRowShown => ({
  sequence: a.sequence,
  kind: a.kind,
  text: a.action,
  signedBy:
    recomputed === undefined
      ? "unchecked"
      : recomputed.recovered !== undefined && sameHex(recomputed.recovered, key)
        ? "key"
        : "other",
  recovered: recomputed?.recovered,
});

/**
 * Check 10 of a config round. `pins` is the registry pair check 3 selected;
 * `created` is check 3's recomputed `created`. A round that has not ended waits
 * for its close, whatever `actions` holds; on an ended round a missing input is
 * a mismatch naming it (as checks 2 to 4 do), and an empty list or one over
 * `MAX_ACTIONS` is "not checked".
 */
export const checkSignedActions = (
  evidence: RoundEvidence,
  pins: PinPair,
  created: Bytes32 | undefined,
  ended: boolean,
): CheckResult => {
  if (!ended) return notChecked(10, M["actions.waits"]);
  const newRound = evidence.createRoundAuth?.newRound;
  const seedHash = evidence.fairnessProof?.seedHash;
  const missing = [
    ...(newRound === undefined ? ["newRound"] : []),
    ...(seedHash === undefined ? ["seedHash"] : []),
    ...(created === undefined && newRound !== undefined
      ? ["created (check 3)"]
      : []),
  ];
  if (
    newRound === undefined ||
    seedHash === undefined ||
    created === undefined
  ) {
    return settled(
      10,
      missing.map(name => ({
        name,
        recomputed: undefined,
        evidence: undefined,
        matches: false,
      })),
      { note: `${missing.join(", ")} ${M["actions.missing"]}.` },
    );
  }
  const key = newRound.actionKey.toLowerCase();
  const { actions } = evidence;
  const shownBase = { key, total: actions.length };
  if (actions.length === 0) {
    return {
      ...notChecked(10, M["actions.none"]),
      actions: { ...shownBase, rows: [], unchecked: UNCHECKED_ITEMS },
    };
  }
  if (actions.length > MAX_ACTIONS) {
    return {
      ...notChecked(10, M["actions.overLimit"]),
      actions: {
        ...shownBase,
        rows: actions
          .slice(0, MAX_DISPLAYED_ACTIONS)
          .map(a => rowOf(a, undefined, key)),
        unchecked: UNCHECKED_ITEMS,
      },
    };
  }

  const separator = domainSeparator({
    name: DOMAIN_NAME,
    version: DOMAIN_VERSION,
    chainId: pins.registryDomain.chainId,
    verifyingContract: pins.registryDomain.verifyingContract,
  });
  const round = newRound.roundId as Bytes32;
  const t0 = hashReady({ created, seedHash: seedHash as Bytes32 });
  const done = actions.map(a => recompute(a, round, separator));

  const order = actions.map((a, i): Comparison => ({
    name: `${M["actions.order"]}, action ${String(i + 1)}`,
    recomputed: String(i + 1),
    evidence: String(a.sequence),
    matches: a.sequence === i + 1,
  }));
  const chain = actions.map((a, i) =>
    byBytes(
      `${M["actions.chain"]}, action ${String(a.sequence)}`,
      i === 0 ? t0 : done[i - 1]?.structHash,
      a.previous,
    ),
  );
  const signatures = actions.map((a, i): Comparison => ({
    ...byBytes(
      `${M["actions.signature"]}, action ${String(a.sequence)}`,
      key,
      done[i]?.recovered,
    ),
    labels: {
      recomputed: M["actions.expected"],
      evidence: M["actions.recovered"],
    },
  }));
  const last = done.at(-1);
  const transcript: Comparison = {
    ...byBytes(
      M["actions.transcript"],
      last?.structHash,
      evidence.transcriptHash,
    ),
    labels: {
      recomputed: M["actions.lastHash"],
      evidence: M["checks.evidence"],
    },
  };
  // Each list is never empty here, so `firstFailing` always finds one.
  const comparisons = [order, chain, signatures].flatMap(list => {
    const c = firstFailing(list);
    return c === undefined ? [] : [c];
  });
  comparisons.push(transcript);

  const refused = actions.flatMap((a, i) => {
    const field = done[i]?.refusal;
    return field === undefined
      ? []
      : [
          `${M["actions.refusedNote"]} (action ${String(a.sequence)}, ${field})`,
        ];
  });
  const note =
    refused.length === 0
      ? undefined
      : `${refused[0] as string}${refused.length > 1 ? `; ${String(refused.length - 1)} ${M["actions.refusedMore"]}` : ""}.`;
  const shown = {
    ...shownBase,
    rows: actions
      .slice(0, MAX_DISPLAYED_ACTIONS)
      .map((a, i) => rowOf(a, done[i], key)),
    unchecked: UNCHECKED_ITEMS,
  };
  const result = settled(10, comparisons, { note, actions: shown });
  // Items 1 to 4 matched: the check is not "matches" until 5 to 9 are built.
  return result.status === "mismatch"
    ? result
    : { ...result, status: "not-checked" };
};
