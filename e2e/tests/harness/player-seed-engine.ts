// The fake Play API's player-seed engine (RFC-009, W-82 to W-90, T-67, T-68):
// the engine's side of one vendored round (player-seed-round.ts), as computed
// answers of `getSnapshot`, `rounds:start`, `rounds/{roundId}/start`
// (sessionless) and `rounds:continue`. The bet gets the vendored, signed
// commitment (`waiting`); the one start (its commitment digest, `fresh` and
// `typed` the vendored ones, else `404`; the signature is not recovered) gets
// the receipt of the scripted result, a resend the same one. A config round is
// then `starting` with its seed hash, and `active` a version later; a book
// round is `won` at once. A late or mismatching receipt leaves it `canceled`.
// The move ends the round, with the scripted reveal. Scripts: lost bet answers,
// lost start answers, the receipt's result, a tampered commitment, a wrong
// reveal. Nothing here is secret.

import type { Answer } from "./fake-play-wire.ts";
import type {
  EngineStage,
  Json,
  ReceiptMode,
  Received,
  SeededEngine,
} from "./player-seed-engine-types.ts";
import type { ReceiptWire, SeedCase } from "./player-seed-round.ts";
import { type Reveal, snapshotAt, type Stage } from "./player-seed-snapshot.ts";

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const NOT_FOUND: Answer<"submitPlayerStart"> = {
  kind: "own-problem",
  code: "NOT_FOUND",
  status: 404,
};

const SIGNATURE = /^0x[0-9a-f]{130}$/u;

export const createSeededEngine = (round: SeedCase): SeededEngine => {
  let stage: EngineStage = "idle";
  // The first idle read is the session's (a config idle vector's version).
  let version = 2;
  let reads = 0;
  let mode: ReceiptMode = "accepted";
  let reveal: Reveal = "honest";
  let outcome: Extract<Stage, "won" | "lost"> = "won";
  let commitment: Json | undefined;
  // A round no vendored receipt covers is never answered with one.
  const unanswerable = round.receipts.accepted === undefined;
  let noReceipt = unanswerable;
  let hidden = false;
  let shape:
    | ((document: Record<string, unknown>, stage: Stage) => void)
    | undefined;
  let lostBet: { readonly made: boolean; left: number } | undefined;
  let lostStarts: {
    left: number;
    how: "network-failure" | "unavailable";
    taken: boolean;
  } = { left: 0, how: "network-failure", taken: true };
  let first: Received | undefined;
  let stored: ReceiptWire | undefined;
  const bets: unknown[] = [];
  const starts: Received[] = [];
  let sends = 0;

  const bump = (): void => {
    version += 1;
  };

  const withReceipts = (): readonly ReceiptWire[] =>
    stored === undefined ? [] : [stored];

  const read = (): Answer<"getSnapshot"> => {
    const shown = commitment === undefined ? {} : { commitment };
    const options = { version, reveal, receipts: withReceipts(), ...shown };
    let at: Stage;
    switch (hidden ? "idle" : stage) {
      case "idle": {
        at = "idle";
        break;
      }
      case "cancelled": {
        at = "canceled";
        break;
      }
      case "waiting": {
        at = "waiting";
        break;
      }
      case "accepted": {
        // A config round shows its seed hash once before it is released.
        // Released on the read after: a newer version, as a real engine's.
        if (reads === 1) bump();
        at = reads === 0 ? "accepted" : "active";
        reads += 1;
        break;
      }
      default: {
        at = outcome;
      }
    }
    const document = snapshotAt(round, at, options);
    shape?.(document, at);
    return { kind: "snapshot-document", document };
  };

  const betMade = (): Answer<"startRound"> => {
    stage = "waiting";
    bump();
    return read() as Answer<"startRound">;
  };

  const startRound: SeededEngine["startRound"] = {
    kind: "computed",
    answer: () => {
      if (lostBet === undefined || lostBet.left === 0) return betMade();
      // The round is made once, by the first of the repeats.
      if (lostBet.made && stage === "idle") betMade();
      lostBet.left -= 1;
      return { kind: "network-failure" };
    },
    expect: body => {
      bets.push(body);
      const given = isRecord(body) ? body : {};
      const bet = isRecord(given["bet"]) ? given["bet"] : {};
      if (given["playerSeedHash"] !== round.playerSeedHash) {
        return "the bet's playerSeedHash is not the vendored round's";
      }
      if (
        typeof given["actionKey"] !== "string" ||
        given["actionKey"].toLowerCase() !== round.actionKey
      ) {
        return "the bet's actionKey is not the round's";
      }
      return bet["value"] === round.stake && bet["unit"] === round.currency
        ? undefined
        : "the bet is not the round's stake";
    },
  };

  const answerBody = (receipt: ReceiptWire): Answer<"submitPlayerStart"> => {
    const won = snapshotAt(round, outcome, { version });
    const config = isRecord(won["config"]) ? won["config"] : {};
    const accepted = receipt.result === 1;
    return {
      kind: "start-answer",
      body: {
        receipt,
        ...(accepted &&
        round.gameKind === "config" &&
        round.seedHash !== undefined
          ? { seedHash: round.seedHash }
          : {}),
        ...(accepted && round.gameKind === "book" && isRecord(config["draw"])
          ? { draw: config["draw"], payout: won["payout"] }
          : {}),
      },
    } as Answer<"submitPlayerStart">;
  };

  const receiptOf = (): ReceiptWire => {
    const found =
      mode === "accepted"
        ? round.receipts.accepted
        : mode === "late"
          ? round.receipts.late
          : round.receipts.seedMismatch;
    if (found === undefined) {
      throw new Error(`${round.name}: no vendored ${mode} receipt`);
    }
    return found;
  };

  const take = (received: Received): void => {
    first = received;
    stored = receiptOf();
    reads = 0;
    stage =
      stored.result === 1
        ? round.gameKind === "book"
          ? "over"
          : "accepted"
        : "cancelled";
    bump();
  };

  const submitPlayerStart: SeededEngine["submitPlayerStart"] = {
    kind: "computed",
    answer: body => {
      sends += 1;
      const given = isRecord(body) ? body : {};
      const received = { body, text: JSON.stringify(body) };
      const vendored =
        given["commitment"] === round.commitmentDigest &&
        given["fresh"] === round.fresh &&
        given["typed"] === round.typedHex &&
        typeof given["signature"] === "string" &&
        SIGNATURE.test(given["signature"]);
      if (!vendored) return NOT_FOUND;
      if (!starts.some(start => start.text === received.text)) {
        starts.push(received);
      }
      if (noReceipt)
        return { kind: "own-problem", code: "UNAVAILABLE", status: 503 };
      const lose = lostStarts.left > 0;
      if (lose) lostStarts = { ...lostStarts, left: lostStarts.left - 1 };
      if (lose && !lostStarts.taken) {
        return lostStarts.how === "network-failure"
          ? { kind: "network-failure" }
          : { kind: "own-problem", code: "UNAVAILABLE", status: 503 };
      }
      if (first === undefined) take(received);
      // The same bytes again: the stored receipt; another start gets none.
      if (first?.text !== received.text || stored === undefined) {
        return NOT_FOUND;
      }
      if (lose) {
        return lostStarts.how === "network-failure"
          ? { kind: "network-failure" }
          : { kind: "own-problem", code: "UNAVAILABLE", status: 503 };
      }
      return answerBody(stored);
    },
  };

  const continueRound: SeededEngine["continueRound"] = {
    kind: "computed",
    answer: () => {
      stage = "over";
      bump();
      return read() as Answer<"continueRound">;
    },
  };

  return {
    getSnapshot: { kind: "computed", answer: read },
    startRound,
    submitPlayerStart,
    continueRound,
    stage: () => stage,
    version: () => version,
    bets: () => [...bets],
    starts: () => [...starts],
    sends: () => sends,
    loseBetAnswer: (made, count = 8) => {
      lostBet = { made, left: count };
    },
    loseStartAnswers: (count, how, taken) => {
      lostStarts = { left: count, how, taken };
    },
    noReceipt: () => {
      noReceipt = true;
    },
    answerReceipts: () => {
      noReceipt = unanswerable;
    },
    shapeSnapshots: next => {
      shape = next;
    },
    hideRound: () => {
      hidden = true;
    },
    receipt: next => {
      mode = next;
    },
    commitmentAs: next => {
      commitment = next;
    },
    revealAs: next => {
      reveal = next;
    },
    loseTheRound: () => {
      outcome = "lost";
    },
  };
};
