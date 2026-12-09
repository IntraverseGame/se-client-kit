// The stop rule a session's read holds for a run of autoplay (RFC-005 section
// 6, W-61): the session's end or change, a refusal, a typed error, a
// connection problem, or a Snapshot that failed validation. autoplay-run.ts
// applies it to every read it sees.

import type { AutoplayStop } from "./autoplay-types.ts";
import type { SessionRead } from "./session-types.ts";

/** The stop rule a read holds, if any (RFC-005 section 6). */
export const stopOfRead = (read: SessionRead): AutoplayStop | undefined => {
  switch (read.kind) {
    case "session-ended": {
      return "session-ended";
    }
    case "session-changed": {
      return "session-changed";
    }
    case "refused": {
      return read.reason === "lock-not-held" ? "lock-lost" : "error";
    }
    case "problem": {
      return "error";
    }
    case "network": {
      return "connection";
    }
    case "rejected": {
      return "rejected";
    }
    default: {
      return undefined;
    }
  }
};
