// The verify API's `closeAuthorization` (`CloseAuthorization` of the vendored
// document, V-23): the engine's signed statement of a round's close, read by
// the closed `shape` of `verify-readers.ts`. The payout is an `Amount`, read as
// `bigint`; the expiry is a time, read as a safe integer. Carried in the
// evidence and used by no check yet (the list's completeness stays "not
// checked", the signed actions' spec). Pure; `verify-body.ts` reads the rest.

import type { CloseAuthorizationEvidence } from "./round-evidence-start.ts";
import { amount, formatAmount } from "./verify-amount.ts";
import {
  Bad,
  bool,
  int,
  nested,
  PATTERN,
  type Read,
  shape,
  text,
} from "./verify-readers.ts";

/** `CloseAuthorization`'s fields, each with its reader (held to the document). */
export const CLOSE_AUTHORIZATION_FIELDS = {
  payout: (v: unknown) => amount(v),
  expired: bool,
  resultHash: (v: unknown) => text(v, PATTERN.hex32),
  lastActionHash: (v: unknown) => text(v, PATTERN.hex32),
  expiry: (v: unknown) => int(v, 0),
  signature: (v: unknown) => text(v, PATTERN.signature),
};
export const closeAuthorization = nested(
  (s): Read<CloseAuthorizationEvidence> => {
    const read = shape(s, CLOSE_AUTHORIZATION_FIELDS);
    if (read === Bad) return Bad;
    const { payout, ...rest } = read;
    return {
      ...rest,
      payout: {
        formatted: formatAmount(
          payout.amount,
          payout.decimals,
          payout.currency,
        ),
        value: payout.amount,
        unit: payout.currency,
      },
    };
  },
);
