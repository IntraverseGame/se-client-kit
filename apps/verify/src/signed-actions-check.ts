// Check 10 (V-23): the round's signed actions, authenticated with `signing`
// and read for the path they play. Item 1: action k has sequence k. Item 2: the
// first action's `previous` is `T_0`, recomputed from `created` and `seedHash`
// (never the body's `readyHash`), and each later one's is the struct hash the
// page recomputed for the one before it. Item 3: each action, hashed as its
// kind's type under the registry pair check 3 selected, recovers (strict
// `recoverAddress`) to `newRound`'s action key. Item 4: `transcriptHash` is the
// last action's struct hash (`signed-hash.ts` recomputes each action). Items 5 to
// 7 and 9 (`signed-grammar.ts`, `signed-path.ts`): the texts' grammar, the played
// path, the picks inside the terms, and the replay's agreement. Item 8, the
// closing rules (`signed-closing.ts`), reads the picks' losers, which check 7
// derived for the signed path. Item 10, the engine's signed close
// (`signed-close-authorization.ts`, and `batched-close.ts` for the record of
// one), when the body carries one, fixes the last action. The check "matches"
// when items 1 to 9 and, when present, 10 match. Hex values compare as bytes
// (`sameHex`). A value `signing` refuses is a mismatch naming the action's
// sequence, never an exception. Pure: no clock, no fetch.

import {
  type Bytes32,
  domainSeparator,
  hashReady,
  sameHex,
} from "@intraverse/se-client-signing";

import {
  type ActionRowShown,
  type CheckResult,
  notChecked,
  settled,
} from "./check-result.ts";
import { MESSAGES as M } from "./messages.ts";
import type { PinPair } from "./pin-pairs.ts";
import type {
  NewRoundEvidence,
  RoundEvidence,
  SignedActionEvidence,
} from "./round-evidence.ts";
import {
  type CloseItem,
  type SignedCloseItem,
  closeItem,
  joinedClose,
  refusedClose,
  UNREAD,
  uncheckedItems,
  ZERO_HASH,
} from "./signed-close-authorization.ts";
import { item8 } from "./signed-closing.ts";
import { firstFailing, isNotChecked } from "./signed-grammar.ts";
import {
  byBytes,
  DOMAIN_NAME,
  DOMAIN_VERSION,
  type Recomputed,
  recompute,
} from "./signed-hash.ts";
import { endOf, MAX_ACTIONS, readSignedPath } from "./signed-path.ts";

type Comparison = CheckResult["comparisons"][number];

/** The most action rows the page renders, whatever the body holds (V-23). */
export const MAX_DISPLAYED_ACTIONS = 100;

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

/** What a `player-seed` round gives check 10 in place of `createRoundAuth`. */
export type SeededOpening = {
  readonly newRound: NewRoundEvidence;
  readonly seedHash: string | undefined;
  /** The round's signed `closed` record, checked beside any authorization. */
  readonly closeItem?: SignedCloseItem | undefined;
};

/**
 * Check 10 of a config round. `pins` is the registry pair check 3 selected;
 * `created` is check 3's recomputed `created`; `losers` are the losers check 7
 * derived for each played step, when it derived them (what the actions end with
 * reads them). A round that has not ended waits for its close, whatever
 * `actions` holds; on an ended round a missing input is a mismatch naming it
 * (as checks 2 to 4 do), and an empty list or one over `MAX_ACTIONS` is "not
 * checked".
 */
export const checkSignedActions = (
  evidence: RoundEvidence,
  pins: PinPair,
  created: Bytes32 | undefined,
  ended: boolean,
  losers?: readonly (readonly number[])[],
  payout?: string,
  opening?: SeededOpening,
): CheckResult => {
  if (!ended) return notChecked(10, M["actions.waits"]);
  // A `player-seed` round's `newRound` is its opening record and its seed hash
  // the one the page derived (V-38); a `block` round's are the body's.
  const newRound = opening?.newRound ?? evidence.createRoundAuth?.newRound;
  const seedHash = opening
    ? opening.seedHash
    : evidence.fairnessProof?.seedHash;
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
  const shownBase = { key, total: actions.length, complete: false };
  const separator = domainSeparator({
    name: DOMAIN_NAME,
    version: DOMAIN_VERSION,
    chainId: pins.registryDomain.chainId,
    verifyingContract: pins.registryDomain.verifyingContract,
  });
  const round = newRound.roundId as Bytes32;
  const { closeAuthorization: auth } = evidence;
  const t0 = hashReady({ created, seedHash: seedHash as Bytes32 });
  const closeFor = (lastHash: string | undefined): CloseItem | undefined => {
    const input = {
      round,
      separator,
      signer: pins.runtimeSigner,
      lastHash,
      expired: evidence.closeReason === "expired",
      bet: evidence.bet,
      payout,
    };
    return joinedClose([
      auth && closeItem(auth, input),
      opening?.closeItem?.(t0, input),
    ]);
  };
  if (actions.length === 0) {
    const unread = {
      unchecked: UNREAD,
      actions: { ...shownBase, rows: [] },
    };
    // Nothing signed to check, but a close statement that names an action is
    // a list with every action dropped: a mismatch.
    const close = closeFor(ZERO_HASH);
    return close?.comparisons.some(c => !c.matches) === true
      ? settled(10, close.comparisons, {
          note: refusedClose(close)[0],
          ...unread,
        })
      : { ...notChecked(10, M["actions.none"]), ...unread };
  }
  if (actions.length > MAX_ACTIONS) {
    return {
      ...notChecked(10, M["actions.overLimit"]),
      unchecked: UNREAD,
      actions: {
        ...shownBase,
        rows: actions
          .slice(0, MAX_DISPLAYED_ACTIONS)
          .map(a => rowOf(a, undefined, key)),
      },
    };
  }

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

  const path = readSignedPath(evidence);
  const closing = item8(evidence, path.played, losers);
  const items = [path.grammar, path.path, path.terms, closing, path.replay];
  comparisons.push(
    ...items.flatMap(item => (isNotChecked(item) ? [] : [item])),
  );
  const reasons = items.map(item =>
    isNotChecked(item) ? item.notChecked : undefined,
  );
  const close = closeFor(last?.structHash);
  if (close !== undefined) comparisons.push(...close.comparisons);

  const refused = [
    ...actions.flatMap((a, i) => {
      const field = done[i]?.refusal;
      return field === undefined
        ? []
        : [
            `${M["actions.refusedNote"]} (action ${String(a.sequence)}, ${field})`,
          ];
    }),
    ...refusedClose(close),
  ];
  const note =
    refused.length === 0
      ? undefined
      : `${refused[0] as string}${refused.length > 1 ? ` (+${String(refused.length - 1)})` : ""}.`;
  const { played } = path;
  const end = endOf(evidence, played, losers);
  const shown = {
    ...shownBase,
    complete: close?.complete === true,
    rows: actions
      .slice(0, MAX_DISPLAYED_ACTIONS)
      .map((a, i) => rowOf(a, done[i], key)),
    ...(played === undefined
      ? {}
      : {
          played: played.slice(0, MAX_DISPLAYED_ACTIONS),
          playedTotal: played.length,
        }),
  };
  const result = settled(10, comparisons, {
    note,
    unchecked: uncheckedItems(reasons, close),
    caveats: end === undefined ? [] : [`${end} ${M["actions.endNote"]}`],
    actions: shown,
  });
  // An item that did not run (the texts, the losers, a missing replay): not "matches".
  return result.status === "matches" && reasons.some(r => r !== undefined)
    ? { ...result, status: "not-checked" }
    : result;
};
