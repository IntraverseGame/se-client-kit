// A signed-start book round's details in the round receipt's popover (W-77,
// W-78, W-80, W-81): the client seed, the slot and its source, the engine's
// receipt, and the backend's refusal, with its code and detail as data. Public
// values only: never the action key, the play token, or a signature.

import type { BarMessageKey } from "./bar-messages.ts";
import type { Builder, Child } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { SignedStartState } from "./round-input.ts";

/** The line of the backend's answer to a start (W-81); its code is data. */
const refusalKey = ({
  code,
  detail,
}: NonNullable<SignedStartState["refusal"]>): BarMessageKey =>
  code === "SIGNED_START_FAILED"
    ? "start.refused"
    : code === "SECOND_START"
      ? "start.second"
      : code === "START_TIMEOUT" || detail === "START_TIMEOUT"
        ? "start.late"
        : "start.answered";

/**
 * The line of the backend's answer to a start (W-81): its words, then its code
 * and detail as text in a `code` element. The round's details and the failure
 * alert of a refused start (W-42) both show it.
 */
export const refusalLine = (
  el: Builder,
  m: Messages,
  refusal: NonNullable<SignedStartState["refusal"]>,
  attributes: Readonly<Record<string, string>> = {},
): HTMLElement =>
  el("p", attributes, [
    `${m[refusalKey(refusal)]} `,
    el("code", { class: "se-receipt__id" }, [
      refusal.detail === undefined
        ? refusal.code
        : `${refusal.code} ${refusal.detail}`,
    ]),
  ]);

/**
 * A signed-start book round's details (W-77, W-78, W-80, W-81): its client
 * seed, slot, receipt, and the backend's refusal, public values shown whole.
 * Nothing for a round with no signed start.
 */
export const startDetails = (
  el: Builder,
  m: Messages,
  start: SignedStartState | undefined,
): readonly Child[] => {
  if (start?.clientSeed === undefined) return [];
  const { clientSeed, slot, startHash, receipt, refusal } = start;
  const value = (text: string): HTMLElement =>
    el("code", { class: "se-receipt__id" }, [text]);
  return [
    el("h3", { class: "se-popover__title" }, [m["start.title"]]),
    el("p", {}, [
      `${m["start.seed"]}: `,
      value(clientSeed.seed),
      ` (${m[clientSeed.source === "player" ? "start.yours" : "start.generated"]})`,
    ]),
    slot !== undefined &&
      el("p", {}, [
        `${m["start.slot"]}: `,
        value(slot.slot),
        ` (${m[slot.slotSource === 1 ? "start.device" : "start.fallback"]})`,
        slot.degraded && ` · ${m["notice.chainNotIndependent"]}`,
      ]),
    startHash !== undefined &&
      el("p", {}, [
        `${m["start.receipt"]}: ${m[receipt === undefined ? "start.receiptNone" : "start.receiptChecked"]}`,
      ]),
    refusal !== undefined && refusalLine(el, m, refusal),
  ];
};
