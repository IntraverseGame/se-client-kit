// Checks 5 and 7 of a book round (specs/verify-page.md, V-19), keyed on the
// round's kernel version (V-12a) through the same kernel code as a config
// round's: check 5 is the round secret's commitment, and the seed's only when
// the body carries a `seedHash`; check 7 is the seed alone (a book round's
// outcome is its draw, check 8, recomputed by `checkBookDraw` below).

import {
  type Comparison,
  compare,
  decode,
  recompute,
  type KernelCheck,
} from "./fairness-checks.ts";
import { type Hash32, hashFromBytes } from "./hex.ts";
import { KernelError } from "./kernel-error.ts";
import type { Kernel } from "./kernels.ts";
import type {
  BetEvidence,
  DrawnRowEvidence,
  TableRowEvidence,
} from "./round-evidence.ts";
import { roundIdBytes32 } from "./round-id.ts";
import { formatAmount } from "./verify-amount.ts";

/** A book round's check 5 evidence (V-19): `seedHash` only when it has one. */
export type BookCommitmentEvidence = {
  /** `commitment.roundSecretHash`. */
  readonly roundSecretHash: Hash32;
  /** `reveal.roundSecret`. */
  readonly roundSecret: Hash32;
  /** `seedHash`, which a book round carries only by exception, with its seed. */
  readonly seedCommitment?:
    | { readonly seedHash: Hash32; readonly seed: Hash32 }
    | undefined;
};

/**
 * Check 5 of a book round (V-19): `roundSecretHash = SHA-256(roundSecret)`, the
 * same rule and code as a config round's, and `seedHash = SHA-256(seed)` only
 * when the body carries a `seedHash`.
 */
export const checkBookCommitments = (
  kernelVersion: number,
  evidence: BookCommitmentEvidence,
): Promise<KernelCheck> =>
  recompute(kernelVersion, async kernel => {
    const secret = decode("roundSecret", evidence.roundSecret);
    const values: Record<string, string> = {
      roundSecretHash: hashFromBytes(await kernel.roundSecretHash(secret)),
    };
    const comparisons = [
      compare(
        "roundSecretHash",
        values["roundSecretHash"],
        evidence.roundSecretHash,
      ),
    ];
    const { seedCommitment } = evidence;
    if (seedCommitment !== undefined) {
      const seed = decode("seed", seedCommitment.seed);
      values["seedHash"] = hashFromBytes(await kernel.seedHash(seed));
      comparisons.push(
        compare("seedHash", values["seedHash"], seedCommitment.seedHash),
      );
    }
    return { comparisons, values };
  });

/** A book round's check 7 evidence (V-19): block N, the secret, the seed. */
export type SeedEvidence = {
  /** Block N's hash, the one check 6 agreed on, never the API's. */
  readonly blockValue: Hash32;
  readonly roundSecret: Hash32;
  /** `reveal.seed`, the revealed seed. */
  readonly seed: Hash32;
  /**
   * A signed-start book round's id and signed client seed (V-24): the seed is
   * then the book seed over the id's registry `bytes32`, and `blockValue` the
   * signed slot's.
   */
  readonly start?: { readonly roundId: string; readonly clientSeed: string };
};

/**
 * Check 7 of a book round (V-19): the seed is Seed(blockValue, roundSecret), or
 * a signed-start round's book seed (V-24), and equals the revealed seed. The
 * outcome half of a config round's check 7 (StepsDerive and the pick) does not
 * apply: a book round's outcome is its draw (check 8).
 */
export const checkSeed = (
  kernelVersion: number,
  evidence: SeedEvidence,
): Promise<KernelCheck> =>
  recompute(kernelVersion, async kernel => {
    const blockValue = decode("blockValue", evidence.blockValue);
    const secret = decode("roundSecret", evidence.roundSecret);
    const { start } = evidence;
    const seed = hashFromBytes(
      await (start === undefined
        ? kernel.seed(blockValue, secret)
        : kernel.bookSeed(
            decode("round", roundIdBytes32(start.roundId)),
            blockValue,
            secret,
            decode("clientSeed", start.clientSeed),
          )),
    );
    return {
      comparisons: [compare("seed", seed, evidence.seed)],
      values: { seed },
    };
  });

/**
 * A book round's check 8 evidence (V-19): the seed, the table, and what the API
 * says of them.
 */
export type DrawEvidence = {
  /** `reveal.seed`. */
  readonly seed: Hash32;
  /** `book.table`: every row in table order; a row's position is its index. */
  readonly table: readonly TableRowEvidence[];
  /** `book.drawn`, the API's record of the drawn row. */
  readonly drawn: DrawnRowEvidence;
  /** `book.merkleRoot`, `book.entryCount`, and `book.totalWeight`. */
  readonly merkleRoot: string;
  readonly entryCount: bigint;
  readonly totalWeight: bigint;
  /** What the round settled with: its payout and its label (V-19, #291). */
  readonly settlement: {
    /** `bet`. */
    readonly bet: BetEvidence;
    /** `book.cost`, as the document's text. */
    readonly cost: string;
    /** `payout`, as the page writes it (V-6). */
    readonly payout: string;
    /** The round's status, `won` or `lost` (a canceled round drew no row). */
    readonly status: string;
  };
};

/** What the page says of the refusals a book payout can meet (V-19). */
const REFUSED: Readonly<Partial<Record<string, string>>> = {
  "cost-invalid": "the mode's cost must be a whole number or a fraction",
  "bet-not-multiple-of-cost":
    "the bet must be a whole number of the mode's base bets",
  "bet-out-of-range": "the base bet must be from 1 to 2^128 - 1 base units",
  "payout-too-large": "the payout must be at most 2^128 - 1 base units",
};

const COST = /^([1-9][0-9]*)(?:\/([1-9][0-9]*))?$/u;

/** `bet / cost`, a whole number of base bets, in `bigint`. */
export const baseBetOf = (bet: bigint, cost: string): bigint => {
  const match = COST.exec(cost);
  if (match === null) throw new KernelError("cost-invalid");
  const num = BigInt(match[1] as string);
  const scaled = bet * BigInt(match[2] ?? "1");
  if (scaled % num !== 0n) throw new KernelError("bet-not-multiple-of-cost");
  return scaled / num;
};

/**
 * The label and the payout the redrawn multiplier gives, against the round's:
 * `won` for a multiplier above 0 (also when the payout floors to 0), `lost`
 * only at 0 (the vendored `book-draw` vectors `payout-zero-multiplier`,
 * `payout-floor-to-zero`, `payout-bet-max` and `payout-multiplier-max` pin
 * those multipliers and payouts), and `floor(baseBet x multiplierMilli / 1000)`
 * for the base bet `bet / cost`. A refused input (a bet that is not a whole
 * number of base bets, a payout the kernel refuses) is a mismatch that says
 * why.
 */
export const settle = (
  kernel: Kernel,
  multiplierMilli: bigint,
  { bet, cost, payout, status }: DrawEvidence["settlement"],
): {
  comparisons: Comparison[];
  values: Record<string, string>;
  note?: string;
} => {
  const label = multiplierMilli > 0n ? "won" : "lost";
  const labelMatch = compare("status", label, status);
  try {
    const baseBet = baseBetOf(bet.value, cost);
    const written = formatAmount(
      kernel.bookPayout(baseBet, multiplierMilli),
      bet.decimals,
      bet.currency,
    );
    return {
      comparisons: [labelMatch, compare("payout", written, payout)],
      values: { baseBet: baseBet.toString(), status: label, payout: written },
    };
  } catch (error) {
    if (!(error instanceof KernelError)) throw error;
    return {
      comparisons: [labelMatch, compare("payout", undefined, payout)],
      values: { status: label },
      note: `The payout was refused: ${REFUSED[error.code] ?? error.code}.`,
    };
  }
};

/**
 * Check 8 of a book round (V-19): the table's commitment (`merkleRoot`,
 * `entryCount`, `totalWeight`) and the drawn row (`index`, `multiplierMilli`)
 * are recomputed from the rows and the seed and compared with the API's. A row
 * whose `multiplierMilli` is not whole hundredths cannot have been committed
 * (`multiplier-not-hundredths`), and the kernel's refusals are the table's:
 * both are refused, a mismatch. The label and the payout follow from the
 * redrawn row's multiplier (`settle`), never from the API's `book.drawn` or
 * `recomputed.draw`, which are never inputs.
 */
export const checkBookDraw = (
  kernelVersion: number,
  evidence: DrawEvidence,
  signal?: AbortSignal,
): Promise<KernelCheck> =>
  recompute(kernelVersion, async kernel => {
    const seed = decode("seed", evidence.seed);
    const rows = evidence.table.map(row => ({
      id: BigInt(row.id),
      weight: BigInt(row.weight),
      multiplierMilli: BigInt(row.multiplierMilli),
    }));
    // The table commits hundredths; milli = hundredths x 10, so a row that is
    // not a multiple of 10 is not from a committed table.
    if (rows.some(row => row.multiplierMilli % 10n !== 0n)) {
      throw new KernelError("multiplier-not-hundredths");
    }
    const commitment = await kernel.tableCommitment(
      rows.map(({ id, weight, multiplierMilli }) => ({
        id,
        weight,
        payoutMultiplier: multiplierMilli / 10n,
      })),
      signal,
    );
    const drawn = kernel.bookDraw(seed, rows);
    const values: Record<string, string> = {
      "drawn row index": drawn.index.toString(),
      "drawn row multiplierMilli": drawn.multiplierMilli.toString(),
      merkleRoot: hashFromBytes(commitment.merkleRoot),
      entryCount: commitment.entryCount.toString(),
      totalWeight: commitment.totalWeight.toString(),
    };
    const settled = settle(kernel, drawn.multiplierMilli, evidence.settlement);
    const against: Record<string, string> = {
      "drawn row index": evidence.drawn.index.toString(),
      "drawn row multiplierMilli": BigInt(
        evidence.drawn.multiplierMilli,
      ).toString(),
      merkleRoot: evidence.merkleRoot,
      entryCount: evidence.entryCount.toString(),
      totalWeight: evidence.totalWeight.toString(),
    };
    return {
      comparisons: [
        ...Object.entries(values).map(([name, value]) =>
          compare(name, value, against[name]),
        ),
        ...settled.comparisons,
      ],
      values: {
        ...values,
        r: drawn.r.toString(),
        ctr: drawn.ctr.toString(),
        ...settled.values,
      },
      note: settled.note,
    };
  });
