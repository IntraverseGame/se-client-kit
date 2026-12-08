// The tab's kept evidence at boot (W-89, W-90): the rounds' verify links, the
// resend of a book start with no receipt, and a new launch's order: resend,
// delete, then open. The store and the resend are the shell's; the Wrapper
// supplies the platform parts.

import {
  type EvidenceStore,
  evidenceFragmentOf,
} from "@intraverse/se-client-shell";

import type { EnvironmentConfig } from "./environment-config.ts";
import type { EvidenceView } from "./view-options.ts";

export type KeptEvidenceOptions = {
  /** The tab's evidence store (W-85). */
  readonly evidence?: EvidenceStore;
  /**
   * Resends the kept book starts with no receipt; resolves when each has a
   * receipt or its deadline has passed (W-89, W-90).
   */
  readonly resendKept?: (config: EnvironmentConfig) => Promise<void>;
  /** The page opened with a launch code: a new launch (W-90). */
  readonly newLaunch?: boolean;
  /** Wall time in ms; `Date.now` when absent. */
  readonly now?: () => number;
};

export type KeptEvidence = {
  readonly view: EvidenceView | undefined;
  /** A new launch: finish the kept starts, then delete the old evidence. */
  readonly finishLast: (
    config: EnvironmentConfig,
    waiting: () => void,
  ) => Promise<void>;
  /** The page has no session: resend, then `shown` once it is done. */
  readonly resend: (
    config: EnvironmentConfig,
    shown: () => void,
  ) => Promise<void>;
};

export const keptEvidence = (options: KeptEvidenceOptions): KeptEvidence => {
  const store = options.evidence;
  /** A failure that is not the Play API's leaves these starts as they are. */
  const send = async (config: EnvironmentConfig): Promise<void> => {
    try {
      await options.resendKept?.(config);
    } catch {
      // Nothing more can be done for these starts from here.
    }
  };
  return {
    view:
      store === undefined
        ? undefined
        : {
            rounds: () => store.list().filter(id => !id.startsWith("pending-")),
            fragment: id => evidenceFragmentOf(store, id),
          },
    finishLast: async (config, waiting) => {
      if (store === undefined || options.newLaunch !== true) return;
      if (store.list().length === 0) return;
      waiting();
      await send(config);
      // Only finished records go (W-90): a book start with no receipt whose
      // deadline has not passed is still owed its delivery.
      const now = (options.now ?? Date.now)();
      for (const id of store.list()) {
        const record = store.get(id);
        const deadline = Number(record?.commitment?.message.startDeadline);
        const owed =
          record?.kind === "book" &&
          record.start !== undefined &&
          record.receipt === undefined &&
          now < deadline * 1000;
        if (!owed) store.drop(id);
      }
      if (store.list().length === 0) store.clear();
    },
    resend: async (config, shown) => {
      await send(config);
      shown();
    },
  };
};
