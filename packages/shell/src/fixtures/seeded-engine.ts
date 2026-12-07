// Test-only: a scripted engine of the player-seed rule set (W-82 to W-87). It
// answers a bet with a `starting` Snapshot whose commitment it signs, under the
// fixture runtime key and the pinned registry domain, for the key and the seed
// hash the bet carried; it answers a start with a signed receipt; and it gives
// the round's later Snapshots, up to the reveal of `s`. The Snapshots are the
// vendored `snapshot-v2` vectors with only the engine's own fields replaced
// (the commitment, its record, the receipt, the seed hash, the secret), and each
// is validated, so a test never reads an unvalidated document.

import {
  type Bytes32,
  domainSeparator,
  type Domain,
  hashRoundSecret,
  hashRoundSeed,
  hashStartReceipt,
  type Hex,
  mixPlayerSeed,
  playerSeedStartDigest,
  roundCommitmentDigest,
  roundSeed,
  type RoundCommitment,
  type StartResult,
  typedDataDigest,
} from "@intraverse/se-client-signing";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { roundIdBytes32 } from "../bytes32-text.ts";
import { ok, problem, type Responder } from "./fake-play.ts";
import { NOW } from "./play-session.ts";
import {
  type Bet,
  betOf,
  configDomain,
  type Json,
  type Kind,
  obj,
  TEMPLATES,
  template,
  validatedV2,
} from "./seeded-engine-base.ts";
import { drawDomain, runtime } from "./signed-start.ts";

export type EngineOptions = {
  readonly kind: Kind;
  /** The round's id (the vector's by default); another for a second round. */
  readonly roundId?: string;
  /** The game and version the record and the commitment both name. */
  readonly game?: { readonly gameId: number; readonly gameVersion: number };
  /** The secret `s`; 32 bytes. */
  readonly secret?: Bytes32;
  /** Whole seconds after the fixture clock that the start may arrive. */
  readonly deadlineIn?: number;
  /** Edits the commitment's message before it is signed (a refusal case). */
  readonly edit?: (message: Json) => Json;
  /** Signs the commitment with another key (a wrong-signer case). */
  readonly signWith?: { readonly sign: (digest: Bytes32) => Hex };
  /** The domain the commitment is signed under (the pinned one by default). */
  readonly signedUnder?: Domain;
};

export type Engine = {
  readonly kind: Kind;
  readonly domain: Domain;
  readonly secret: Bytes32;
  readonly roundId: string;
  readonly round: Bytes32;
  readonly bet: () => Bet | undefined;
  readonly commitment: () => RoundCommitment | undefined;
  readonly deadline: () => number;
  /** The bet's answer: the round `starting`, carrying its commitment. */
  readonly start: Responder;
  /** The bet's answer with no commitment yet (the reserve is not confirmed). */
  readonly startBare: Responder;
  /** A start's answer: the receipt with `result`, signed for the sent start. */
  readonly receive: (
    result?: StartResult,
    options?: { readonly receivedAt?: number },
  ) => Responder;
  /** The round's Snapshot read, at `status`. */
  readonly read: (
    status: "waiting" | "accepted" | "active" | "won" | "bare" | "canceled",
    options?: {
      readonly secret?: Bytes32;
      readonly seedHash?: Bytes32;
      readonly noSeedHash?: boolean;
    },
  ) => Responder;
  /** The Snapshot of a session with no round: the engine made none. */
  readonly idle: Responder;
  /** The receipt the engine signed for the last start it received, if any. */
  readonly receipt: () => Json | undefined;
  /** The start's digest, once a start arrived. */
  readonly startDigest: () => Bytes32 | undefined;
  /** `seedHash` of the round seed for the player seed that started it. */
  readonly seedHash: () => Bytes32 | undefined;
};

/** A scripted engine for one round of `options.kind`. */
export const createEngine = (options: EngineOptions): Engine => {
  const { kind } = options;
  const names = TEMPLATES[kind];
  const base = template(names.waiting);
  const roundId = options.roundId ?? String(base["roundId"]);
  const round = roundIdBytes32(roundId) as Bytes32;
  const secret = options.secret ?? (`0x${"44".repeat(32)}` as Bytes32);
  const domain = kind === "book" ? drawDomain : configDomain;
  const deadline = Math.floor(NOW / 1000) + (options.deadlineIn ?? 300);
  let bet: Bet | undefined;
  let commitment: RoundCommitment | undefined;
  let receipt: Json | undefined;
  let digest: Bytes32 | undefined;
  let seedHash: Bytes32 | undefined;

  const commitmentJson = (made: Bet): Json => {
    const config = obj(base["config"]);
    const record = obj(obj(base["proofs"])["openingRecord"]);
    const message: Json = {
      round,
      recordHash: `0x${"77".repeat(32)}`,
      secretHash: hashRoundSecret(secret),
      playerSeedHash: made.playerSeedHash,
      actionKey: made.actionKey,
      currency: made.unit,
      stake: made.stake,
      gameId: options.game?.gameId ?? record["gameId"],
      gameVersion: options.game?.gameVersion ?? record["gameVersion"],
      termsHash:
        kind === "book" ? config["packageHash"] : `0x${"61".repeat(32)}`,
      startDeadline: deadline,
    };
    const edited = options.edit === undefined ? message : options.edit(message);
    const typed: RoundCommitment = {
      ...(edited as unknown as RoundCommitment),
      // The signed message carries the `bytes32` form of the currency code.
      currency: `0x${[...new TextEncoder().encode(String(edited["currency"]))]
        .map(b => b.toString(16).padStart(2, "0"))
        .join("")
        .padEnd(64, "0")}`,
      startDeadline: String(edited["startDeadline"]),
    };
    commitment = typed;
    const signedUnder = options.signedUnder ?? domain;
    const hash = roundCommitmentDigest(signedUnder, typed);
    const signer = options.signWith ?? runtime;
    return {
      ...edited,
      domain: {
        name: domain.name,
        version: domain.version,
        chainId: Number(domain.chainId),
        verifyingContract: domain.verifyingContract,
      },
      signer: runtime.address.toLowerCase(),
      digest: roundCommitmentDigest(domain, typed),
      signature: signer.sign(hash),
    };
  };

  const snapshot = (
    status: "waiting" | "accepted" | "active" | "won" | "bare" | "canceled",
    extra: {
      readonly secret?: Bytes32;
      readonly seedHash?: Bytes32;
      readonly noSeedHash?: boolean;
    } = {},
  ): ValidSnapshotV2 => {
    const name =
      status === "bare"
        ? names.noCommitment
        : status === "waiting"
          ? names.waiting
          : status === "won" || status === "canceled"
            ? names.won
            : status === "active" && kind === "config"
              ? TEMPLATES.config.active
              : names.accepted;
    const input = template(name);
    input["roundId"] = roundId;
    if (status === "bare") return validatedV2(input);
    if (bet === undefined) throw new TypeError("fixture: no bet was sent");
    const proofs = obj(input["proofs"]);
    proofs["commitment"] = commitmentJson(bet);
    const record = obj(proofs["openingRecord"]);
    record["roundId"] = round;
    if (options.game !== undefined) Object.assign(record, options.game);
    record["roundSecretHash"] = hashRoundSecret(secret);
    if (kind === "config") record["randomnessTarget"] = bet.playerSeedHash;
    if (kind === "config") record["actionKey"] = bet.actionKey;
    const start = obj(input["start"]);
    start["deadline"] = new Date(deadline * 1000).toISOString();
    start["state"] = status === "waiting" ? "waiting" : "accepted";
    start["receipts"] =
      status === "waiting" || receipt === undefined ? [] : [receipt];
    if (status === "canceled") {
      input["status"] = "canceled";
      delete input["payout"];
      delete input["step"];
      start["state"] = "refused";
    }
    const randomness = obj(proofs["randomnessProof"]);
    randomness["roundSecretHash"] = hashRoundSecret(secret);
    if (status === "won") randomness["roundSecret"] = extra.secret ?? secret;
    else delete randomness["roundSecret"];
    if (kind === "config") {
      const hash = extra.seedHash ?? seedHash;
      if (
        status === "waiting" ||
        status === "canceled" ||
        extra.noSeedHash === true ||
        hash === undefined
      ) {
        delete proofs["fairnessProof"];
      } else {
        proofs["fairnessProof"] =
          status === "won"
            ? { seedHash: hash, seed: hash }
            : { seedHash: hash };
      }
    } else {
      delete proofs["fairnessProof"];
    }
    return validatedV2(input);
  };

  const answerStart: Responder = request => {
    bet = betOf(request);
    return ok(snapshot("waiting"))(request);
  };

  return {
    kind,
    domain,
    secret,
    roundId,
    round,
    bet: () => bet,
    commitment: () => commitment,
    deadline: () => deadline,
    start: answerStart,
    startBare: request => {
      bet = betOf(request);
      return ok(snapshot("bare"))(request);
    },
    receive:
      (result = 1, opts = {}) =>
      request => {
        const body = obj(request.body);
        const start = {
          round,
          commitment: String(body["commitment"]) as Bytes32,
          fresh: String(body["fresh"]) as Bytes32,
          typed: String(body["typed"]) as Hex,
        };
        digest = playerSeedStartDigest(domain, start);
        const message = {
          round,
          start: digest,
          standing: digest,
          result,
          receivedAt: String(opts.receivedAt ?? Math.floor(NOW / 1000) + 1),
        };
        const signature = runtime.sign(
          typedDataDigest(domainSeparator(domain), hashStartReceipt(message)),
        );
        receipt = {
          start: digest,
          standing: digest,
          result,
          receivedAt: Number(message.receivedAt),
          signature,
        };
        const player = mixPlayerSeed(start.fresh, start.typed);
        seedHash = hashRoundSeed(roundSeed(round, secret, player));
        return ok({
          receipt,
          ...(kind === "config" && result === 1 ? { seedHash } : {}),
        })(request);
      },
    read: (status, opts) => request => {
      if (status === "bare") {
        return ok(snapshot("bare"))(request);
      }
      return ok(snapshot(status, opts))(request);
    },
    idle: ok(validatedV2(template(names.idle))),
    receipt: () => receipt,
    startDigest: () => digest,
    seedHash: () => seedHash,
  };
};

/** A Play API problem answer for a start (an unsigned `404`, say). */
export const notFound: Responder = problem(404, "NOT_FOUND");
