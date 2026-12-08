// The scan's record of what a channel held, and WebKit's one excuse (secret-scan.ts).

import type { OpfsWrite } from "./secret-scan-page.ts";
import type { ScanChannel } from "./secret-scan.ts";

export type Recorded = {
  readonly channel: ScanChannel;
  readonly where: string;
  readonly text: string;
  /** For an unreadable origin private file system: the write probe. */
  readonly opfsWrite?: OpfsWrite;
};

/**
 * WebKit's OPFS excuse: WebKit, the OPFS channel, `UnknownError`, and a write
 * probe in the same frame that failed too. Anything else stays a finding.
 */
export const isExcusedOpfs = (
  browserName: string | undefined,
  entry: Readonly<Recorded>,
): boolean =>
  browserName === "webkit" &&
  entry.channel === "unreadable" &&
  entry.where === "origin-private-file-system" &&
  entry.text === "UnknownError" &&
  entry.opfsWrite === "failed";
