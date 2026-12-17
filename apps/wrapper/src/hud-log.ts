// The HUD grant's counts in the Wrapper's log (D14): per session, a running
// count of grants that took effect, of withdrawals by why, and of the game's
// commands answered `reject` by reason. Each goes through the page's logger
// (its lowest level, `warn`, the only one below `error`) as the fixed event
// `hud.<event>` with `code` "<what>:<count>", once per change of a count;
// never an amount, a stake, a key, or a token, and nothing leaves the page.

import type { Logger } from "@intraverse/se-client-shell";

/** Counts `what` under `event` and logs the new count. */
export type HudLog = (
  event: "granted" | "withdrawn" | "refused",
  what: string,
) => void;

export const createHudLog = (logger: Logger): HudLog => {
  const counts = new Map<string, number>();
  return (event, what) => {
    const key = `${event} ${what}`;
    const next = (counts.get(key) ?? 0) + 1;
    counts.set(key, next);
    logger.warn(`hud.${event}`, { code: `${what}:${String(next)}` });
  };
};
