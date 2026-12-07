// What the page shows and does not check (V-13): the payout terms, the action
// key, and the links, record, and proofs a round may carry, as text; for a
// book round (V-20), its mode, drawn row, table, cost, and package hash, a
// field the body does not carry shown as "not reported"; for a round with a
// key delegation (V-22), its `acceptedAt`, its session, and, for a notice not
// in this page's list, whether it is a published notice.

import type { CheckResult, Detail } from "./check-result.ts";
import { dateAndSeconds } from "./delegation-view.ts";
import type { Child } from "./dom.ts";
import { MESSAGES as M } from "./messages.ts";
import type {
  BookEvidence,
  DrawnRowEvidence,
  RoundEvidence,
  ZkProofEvidence,
} from "./round-evidence.ts";
import { type Parts, paragraph, rows } from "./view-parts.ts";

const zkRows = (label: string, zk: ZkProofEvidence | undefined): Detail[] =>
  zk === undefined
    ? []
    : [
        { label, value: zk.status },
        ...(zk.verifiedBy === undefined
          ? []
          : [
              {
                label: `${label}, ${M["notChecked.verifiedBy"]}`,
                value: zk.verifiedBy,
              },
            ]),
        ...(zk.proofLink === undefined
          ? []
          : [
              {
                label: `${label}, ${M["notChecked.proofLink"]}`,
                value: zk.proofLink,
              },
            ]),
      ];

const MILLI = 1000n;

/**
 * A multiplier in thousandths as a decimal multiplier with three places (`1940`
 * is `1.940×`), by `bigint` arithmetic, never a JS `number` (V-20).
 */
export const formatMultiplierMilli = (milli: string): string => {
  const value = BigInt(milli);
  const fraction = (value % MILLI).toString().padStart(3, "0");
  return `${(value / MILLI).toString()}.${fraction}×`;
};

const reportedOr = (value: string | undefined): string =>
  value ?? M["notChecked.notReported"];

const rowEntries = (
  index: string,
  multiplier: string,
  row: DrawnRowEvidence | undefined,
): Detail[] => [
  { label: index, value: reportedOr(row?.index.toString()) },
  {
    label: multiplier,
    value: reportedOr(
      row === undefined
        ? undefined
        : formatMultiplierMilli(row.multiplierMilli),
    ),
  },
];

/**
 * V-20: a book round's values, each shown and not checked. The drawn row and
 * the table's commitments are left out once check 8 compared them (they are in
 * that check's comparisons): what it did not compare stays listed.
 */
const bookRows = (
  book: BookEvidence,
  checks: readonly CheckResult[],
): Detail[] => {
  // A `player-seed` round's draw is check 17, and its binding is the commitment.
  const status = checks.find(c => c.id === 8 || c.id === 17)?.status;
  const compared = status === "matches" || status === "mismatch";
  return [
    { label: M["notChecked.mode"], value: book.mode },
    ...(compared
      ? []
      : rowEntries(
          M["notChecked.drawnIndex"],
          M["notChecked.drawnMultiplier"],
          book.drawn,
        )),
    ...rowEntries(
      M["notChecked.apiDrawIndex"],
      M["notChecked.apiDrawMultiplier"],
      book.apiDraw,
    ),
    { label: M["notChecked.cost"], value: reportedOr(book.cost) },
    ...(compared
      ? []
      : [
          {
            label: M["notChecked.merkleRoot"],
            value: reportedOr(book.merkleRoot),
          },
          {
            label: M["notChecked.entryCount"],
            value: reportedOr(book.entryCount?.toString()),
          },
          {
            label: M["notChecked.totalWeight"],
            value: reportedOr(book.totalWeight?.toString()),
          },
        ]),
    { label: M["notChecked.packageHash"], value: book.packageHash },
    ...(checks.some(c => c.id === 12)
      ? []
      : [{ label: M["notChecked.binding"], value: M["check.notChecked"] }]),
  ];
};

/** V-22's values the page shows and cannot check (V-13). */
const delegationRows = (
  evidence: RoundEvidence,
  checks: readonly CheckResult[],
): Detail[] => {
  const delegation = evidence.keyDelegation;
  if (delegation === undefined) return [];
  const listed = checks.find(c => c.id === 9)?.delegation?.listed;
  return [
    {
      label: M["notChecked.acceptedAt"],
      value: dateAndSeconds(delegation.acceptedAt),
    },
    { label: M["notChecked.session"], value: delegation.sessionId },
    ...(listed === "unlisted"
      ? [
          {
            label: M["notChecked.noticePublished"],
            value: M["check.notChecked"],
          },
        ]
      : []),
  ];
};

/** V-13: what the page shows and does not check. */
const notCheckedRows = (
  evidence: RoundEvidence,
  checks: readonly CheckResult[],
): Detail[] => {
  const { randomnessProof, fairnessProof, createRoundAuth, record } = evidence;
  const out: Detail[] =
    evidence.book === undefined ? [] : bookRows(evidence.book, checks);
  if (createRoundAuth !== undefined) {
    out.push({
      label: M["notChecked.payoutTermsHash"],
      value: createRoundAuth.newRound.payoutTermsHash,
    });
  }
  if (createRoundAuth !== undefined) {
    out.push({
      label: M["notChecked.actionKey"],
      value: createRoundAuth.newRound.actionKey,
    });
  }
  if (randomnessProof?.blockExplorerUrl !== undefined) {
    out.push({
      label: M["notChecked.blockExplorer"],
      value: randomnessProof.blockExplorerUrl,
    });
  }
  if (record !== undefined) {
    out.push(
      { label: M["notChecked.recordTx"], value: record.txHash },
      { label: M["notChecked.recordChain"], value: String(record.chainId) },
    );
    if (record.explorerUrl !== undefined) {
      out.push({
        label: M["notChecked.recordExplorer"],
        value: record.explorerUrl,
      });
    }
  }
  out.push(
    ...zkRows(M["notChecked.randomnessZk"], randomnessProof?.zkProof),
    ...zkRows(M["notChecked.fairnessZk"], fairnessProof?.zkProof),
    ...delegationRows(evidence, checks),
  );
  return out;
};

export const notCheckedSection = (
  p: Parts,
  evidence: RoundEvidence,
  checks: readonly CheckResult[],
): readonly Child[] => {
  const entries = notCheckedRows(evidence, checks);
  return entries.length === 0
    ? []
    : [
        p.el("h2", { class: "vp-subheading" }, [M["notChecked.heading"]]),
        paragraph(p, [M["notChecked.text"]]),
        rows(p, entries),
      ];
};
