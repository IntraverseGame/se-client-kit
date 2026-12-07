// Test-only: config rounds that say something was not established (V-30).

import { checkKeyDelegation } from "../key-delegation-check.ts";
import { MESSAGES as M } from "../messages.ts";
import { checkSignedActions } from "../signed-actions-check.ts";
import { MAX_ACTIONS } from "../signed-path.ts";
import { verifyRound } from "../verify-round.ts";
import { surviving } from "./check10-view.ts";
import { type Case, only } from "./not-established.ts";
import { runRecorded } from "./recorded-steps.ts";
import {
  at,
  chainDeps,
  configFor,
  evidenceOf,
  ROUND_ID,
  RPC_URLS,
  signatureVector,
  validSnapshot,
} from "./rounds.ts";
import { ephemeralRound, withActions } from "./signed-actions.ts";

const delegated = async (status: string, bound: boolean) => {
  const snapshot = validSnapshot("coinflip-active-key-delegation");
  snapshot["status"] = status;
  if (!bound) {
    Reflect.deleteProperty(at(snapshot, "proofs"), "createRoundAuth");
  }
  const config = configFor(signatureVector("create-round-auth-accept").pinned);
  const hash = `0x${"ab".repeat(32)}`;
  return verifyRound(
    chainDeps(Object.fromEntries(RPC_URLS.map(url => [url, { hash }]))),
    config,
    await evidenceOf(snapshot),
    ROUND_ID,
  );
};

const unlisted = async () => {
  const { keyDelegation, createRoundAuth } = await evidenceOf(
    validSnapshot("coinflip-active-key-delegation"),
  );
  if (keyDelegation === undefined) throw new TypeError("no delegation");
  return only(
    checkKeyDelegation(keyDelegation, createRoundAuth?.newRound, true, []),
  );
};

const actions = (count: number) => {
  const round = ephemeralRound(1);
  const evidence = withActions(round, list => {
    const [first] = list;
    if (first === undefined) throw new TypeError("no signed action");
    list.splice(
      0,
      list.length,
      ...Array.from({ length: count }, (_, i) => ({
        ...first,
        sequence: i + 1,
      })),
    );
  });
  return only(checkSignedActions(evidence, round.pins, round.created, true));
};

const survived = () => {
  const round = ephemeralRound(3);
  return only(
    checkSignedActions(
      round.evidence,
      round.pins,
      round.created,
      true,
      surviving(3),
    ),
  );
};

export const CONFIG_CASES: readonly Case[] = [
  [
    "a delegated round with signed actions",
    () => delegated("canceled", true),
    [M["delegation.means"], M["actions.completeness"]],
  ],
  [
    "a delegated round not bound yet",
    () => delegated("active", false),
    [M["delegation.waitsItem"], M["delegation.means"]],
  ],
  ["an unlisted notice", unlisted, [M["delegation.unlistedItem"]]],
  [
    "signed actions that end on a surviving pick",
    () => Promise.resolve(survived()),
    [M["actions.endNote"], M["actions.completeness"]],
  ],
  [
    "more signed actions than the page checks",
    () => Promise.resolve(actions(MAX_ACTIONS + 1)),
    [M["actions.overLimit"]],
  ],
  [
    "a close statement's result hash",
    async () => only((await runRecorded("steps-cash-out")).check10),
    [M["actions.closeResultHash"]],
  ],
];
