// Test-only: signed-action lists for check 10 (V-23): the vendored signing
// vectors' worked round and nine `closes` rounds as the evidence the check takes,
// and lists signed here with an ephemeral `createSigner` key (OQ-SA15: no key is
// written into a file, and the vendored test key is never read).

import { signingVectors } from "@intraverse/se-client-contracts/testing";
import {
  type Bytes32,
  createSigner,
  domainSeparator,
  hashPlayerAction,
  hashPlayerCancel,
  hashPlayerCashOut,
  hashReady,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import type { PinPair } from "../pin-pairs.ts";
import type {
  NewRoundEvidence,
  RoundEvidence,
  SignedActionEvidence,
} from "../round-evidence.ts";
import { evidence } from "./page.ts";
import { playedBy } from "./signed-lists.ts";

type VectorAction = {
  readonly kind: "Action" | "CashOut" | "Cancel";
  readonly action: string;
  readonly path: readonly number[];
  readonly sequence: number;
  readonly previous: string;
  readonly structHash: string;
  readonly signature: string;
};
type VectorNewRound = Record<string, string>;
type VectorClose = {
  readonly scenario: string;
  readonly newRound: VectorNewRound;
  readonly created: string;
  readonly seedHash: string;
  readonly ready: string;
  readonly actions: readonly VectorAction[];
  readonly lastActionHash: string;
};
type SigningFile = {
  readonly domain: {
    readonly chainId: number;
    readonly verifyingContract: `0x${string}`;
  };
  readonly newRound: VectorNewRound;
  readonly created: string;
  readonly seedHash: string;
  readonly ready: string;
  readonly actions: readonly VectorAction[];
  readonly closes: readonly VectorClose[];
};

const file = signingVectors as SigningFile;

const KINDS = {
  Action: "action",
  CashOut: "cash_out",
  Cancel: "cancel",
} as const;

/** The registry pair the vectors were signed under. */
export const VECTOR_PINS: PinPair = {
  runtimeSigner: `0x${"00".repeat(20)}`,
  registryDomain: {
    chainId: BigInt(file.domain.chainId),
    verifyingContract: file.domain.verifyingContract,
  },
};

const newRoundOf = (n: VectorNewRound): NewRoundEvidence => ({
  roundId: n["roundId"] ?? "",
  playerRef: n["playerRef"] ?? "",
  currency: "USDT",
  betAmount: BigInt(n["betAmount"] ?? "0"),
  gameId: Number(n["gameId"]),
  gameVersion: Number(n["gameVersion"]),
  circuitVersion: Number(n["circuitVersion"]),
  roundSecretHash: n["roundSecretHash"] ?? "",
  randomnessTarget: n["randomnessTarget"] ?? "",
  actionKey: n["actionKey"] ?? "",
  payoutTermsHash: n["payoutTermsHash"] ?? "",
});

const actionOf = (a: VectorAction): SignedActionEvidence => ({
  sequence: a.sequence,
  kind: KINDS[a.kind],
  action: a.action,
  path: a.path,
  previous: a.previous,
  signature: a.signature,
});

/** What the check takes of one round. */
export type SignedRound = {
  readonly name: string;
  readonly pins: PinPair;
  readonly created: Bytes32;
  /** T_0, as the vector records it. */
  readonly t0: string;
  readonly evidence: RoundEvidence;
  /** The vector's struct hashes, one per action. */
  readonly structHashes: readonly string[];
};

const roundOf = (
  name: string,
  newRound: VectorNewRound,
  created: string,
  seedHash: string,
  ready: string,
  actions: readonly VectorAction[],
): SignedRound => ({
  name,
  pins: VECTOR_PINS,
  created: created as Bytes32,
  t0: ready,
  structHashes: actions.map(a => a.structHash),
  evidence: evidence({
    status: "won",
    createRoundAuth: {
      newRound: newRoundOf(newRound),
      entropyChainId: 1,
      prepareWindow: 0,
      expiry: "0",
      domain: {
        chainId: file.domain.chainId,
        verifyingContract: file.domain.verifyingContract,
      },
      signer: VECTOR_PINS.runtimeSigner,
      signature: "0x",
    },
    fairnessProof: { seedHash, readyHash: ready },
    actions: actions.map(a => actionOf(a)),
    ...playedBy(actions.map(a => actionOf(a))),
    ...(actions.length === 0
      ? {}
      : { transcriptHash: actions.at(-1)?.structHash }),
  }),
});

/** The worked round of `signing.json`, then every round of `closes`. */
export const vectorRounds = (): readonly SignedRound[] => [
  roundOf(
    "worked",
    file.newRound,
    file.created,
    file.seedHash,
    file.ready,
    file.actions,
  ),
  ...file.closes.map(c =>
    roundOf(c.scenario, c.newRound, c.created, c.seedHash, c.ready, c.actions),
  ),
];

/** A signed action a test may change. */
export type MutableAction = {
  -readonly [K in keyof SignedActionEvidence]: SignedActionEvidence[K];
};

/** A deep, mutable copy of a round's actions, for a test to change. */
export const withActions = (
  round: SignedRound,
  change: (actions: MutableAction[]) => void,
  overrides: Partial<RoundEvidence> = {},
): RoundEvidence => {
  const actions: MutableAction[] = structuredClone([...round.evidence.actions]);
  change(actions);
  return { ...round.evidence, ...overrides, actions };
};

/** The signature of a round's action at `index`. */
export const signatureOf = (round: SignedRound, index: number): string => {
  const action = round.evidence.actions[index];
  if (action === undefined) throw new RangeError(`no action ${String(index)}`);
  return action.signature;
};

/** A round's evidence with the action at `index` changed. */
export const withAction = (
  round: SignedRound,
  index: number,
  patch: Partial<MutableAction>,
  overrides: Partial<RoundEvidence> = {},
): RoundEvidence =>
  withActions(
    round,
    actions => {
      const action = actions[index];
      if (action === undefined)
        throw new RangeError(`no action ${String(index)}`);
      Object.assign(action, patch);
    },
    overrides,
  );

/** A round's evidence with `newRound`'s fields changed. */
export const withNewRound = (
  round: SignedRound,
  patch: Partial<NewRoundEvidence>,
): RoundEvidence => {
  const auth = round.evidence.createRoundAuth;
  if (auth === undefined) throw new TypeError("no createRoundAuth");
  return {
    ...round.evidence,
    createRoundAuth: { ...auth, newRound: { ...auth.newRound, ...patch } },
  };
};

/** A round's evidence with the actions at `i` and `j` exchanged. */
export const swapped = (
  round: SignedRound,
  i: number,
  j: number,
): RoundEvidence =>
  withActions(round, actions => {
    const [a, b] = [actions[i], actions[j]];
    if (a === undefined || b === undefined) throw new RangeError("no actions");
    actions[i] = b;
    actions[j] = a;
  });

const HASH_OF = {
  action: hashPlayerAction,
  cash_out: hashPlayerCashOut,
  cancel: hashPlayerCancel,
} as const;

/**
 * A round of `count` moves signed by a fresh ephemeral key, which is the
 * round's action key: the list, `T_0`, and the evidence the check takes.
 */
export const ephemeralRound = (count: number): SignedRound => {
  const signer = createSigner();
  const created = `0x${"ab".repeat(32)}` as Bytes32;
  const seedHash = `0x${"cd".repeat(32)}` as Bytes32;
  const roundId = `0x${"ef".repeat(32)}` as Bytes32;
  const t0 = hashReady({ created, seedHash });
  const separator = domainSeparator({
    name: "SuperEngine",
    version: "1",
    chainId: VECTOR_PINS.registryDomain.chainId,
    verifyingContract: VECTOR_PINS.registryDomain.verifyingContract,
  });
  const actions: SignedActionEvidence[] = [];
  const structHashes: string[] = [];
  let previous: string = t0;
  for (let sequence = 1; sequence <= count; sequence += 1) {
    const message = {
      action: `pick row ${String(sequence - 1)} tile ${String(sequence % 2)}`,
      path: Array.from({ length: sequence }, (_, node) => node),
      sequence,
      round: roundId,
      previous: previous as Bytes32,
    };
    const structHash = HASH_OF.action(message);
    actions.push({
      sequence,
      kind: "action",
      action: message.action,
      path: message.path,
      previous,
      signature: signer.sign(typedDataDigest(separator, structHash)),
    });
    structHashes.push(structHash);
    previous = structHash;
  }
  const base = vectorRounds()[0] as SignedRound;
  const auth = base.evidence.createRoundAuth;
  if (auth === undefined) throw new TypeError("no createRoundAuth");
  signer.destroy();
  return {
    name: "ephemeral",
    pins: VECTOR_PINS,
    created,
    t0,
    structHashes,
    evidence: {
      ...base.evidence,
      createRoundAuth: {
        ...auth,
        newRound: {
          ...auth.newRound,
          roundId,
          actionKey: signer.address,
        },
      },
      fairnessProof: { seedHash, readyHash: t0 },
      actions,
      ...playedBy(actions),
      ...(count === 0 ? {} : { transcriptHash: structHashes.at(-1) }),
    },
  };
};
