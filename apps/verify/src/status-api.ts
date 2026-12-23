// The verifier status port (V-43): the only module that fetches the status. An
// error status, no answer, and a body that does not validate are one outcome,
// "unavailable": none of them says anything about a round.

import { VERIFY_ROUTES } from "@intraverse/se-client-play-client";

import { parseStatus, type VerifierStatus } from "./status-body.ts";
import { createVerifyTransport, type VerifyApiOptions } from "./verify-api.ts";

export type StatusResult =
  | { readonly kind: "answered"; readonly status: VerifierStatus }
  | { readonly kind: "unavailable" };

export type StatusApi = {
  /** Never throws. */
  readonly readStatus: () => Promise<StatusResult>;
};

const UNAVAILABLE: StatusResult = { kind: "unavailable" };

export const createStatusApi = (options: VerifyApiOptions): StatusApi => {
  const transport = createVerifyTransport(options);
  return {
    readStatus: async () => {
      try {
        const { body } = await transport.send({
          ...VERIFY_ROUTES.getVerifierStatus,
          retry: "never",
        });
        const status = parseStatus(body);
        return status === undefined
          ? UNAVAILABLE
          : { kind: "answered", status };
      } catch {
        return UNAVAILABLE;
      }
    },
  };
};
