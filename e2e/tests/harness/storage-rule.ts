// What the secret scan allows in browser storage (T-13, T-56; W-85, ADR-015):
// the tab's `sessionStorage` may hold the evidence store's named keys and
// nothing else, each value JSON of W-85's closed list; no other storage key,
// no `localStorage` entry, no cookie, and no entry at all in IndexedDB, Cache
// Storage, the origin private file system, or a service-worker registration is
// ever allowed (WebKit's unreadable-OPFS excuse stays in secret-scan-opfs.ts). A token or a key in
// an allowed value is still found by the scan's secret needles
// (secret-scan.ts); this rule decides only what may be there at all. Node-only.

import type { ScanChannel } from "./secret-scan.ts";

/** One round's key (`se.evidence.v1.` and the round id) and the index key. */
const EVIDENCE_KEY = /^se\.evidence\.(?:v1\.[\w-]+|index\.v1)$/u;

/**
 * W-85's closed list, with the round id and the game kind the shell keeps
 * beside it. Never a token, an action key, or a launch code.
 */
const EVIDENCE_FIELDS: ReadonlySet<string> = new Set([
  "roundId",
  "kind",
  "fresh",
  "typed",
  "commitment",
  "start",
  "receipt",
  "secret",
]);

const INDEX_KEY = "se.evidence.index.v1";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const valueIsListed = (key: string, value: string): boolean => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return false;
  }
  if (key === INDEX_KEY) {
    return Array.isArray(parsed) && parsed.every(id => typeof id === "string");
  }
  return (
    isRecord(parsed) &&
    Object.keys(parsed).every(field => EVIDENCE_FIELDS.has(field))
  );
};

/**
 * Why a storage entry of the scan is not allowed, or `undefined` when it is.
 * `text` is `key=value` for a web storage entry and `name=value` for a cookie.
 */
export const storageViolation = (
  channel: ScanChannel,
  text: string,
): string | undefined => {
  if (channel === "local-storage") return "a localStorage entry";
  // `document.cookie` is read as an empty string when there is none.
  if (channel === "cookie") return text === "" ? undefined : "a cookie";
  if (channel === "indexeddb") return "an IndexedDB entry";
  if (channel === "cache-storage") return "a Cache Storage entry";
  if (channel === "origin-private-file-system") return "an OPFS entry";
  if (channel === "service-worker") return "a service-worker registration";
  if (channel !== "session-storage") return undefined;
  const at = text.indexOf("=");
  const key = at === -1 ? text : text.slice(0, at);
  if (!EVIDENCE_KEY.test(key))
    return "a sessionStorage key outside the evidence list";
  return valueIsListed(key, at === -1 ? "" : text.slice(at + 1))
    ? undefined
    : "an evidence value outside W-85's closed list";
};
