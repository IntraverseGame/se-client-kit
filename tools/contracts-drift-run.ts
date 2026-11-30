// The request layer of the `contracts-drift` job: one public GET of each
// environment's manifest, and the comparison of each (specs/client-kit/the-contracts-drift-job.md).

import { type Finding, compare, parseManifest } from "./contracts-drift.ts";
import type { LockEntry } from "./contracts-lock.ts";

export const MANIFEST_PATH = "/swagger/contracts/manifest.json";
export const ENVIRONMENTS = [
  { label: "staging", variable: "CONTRACTS_ORIGIN_STAGING" },
  { label: "production", variable: "CONTRACTS_ORIGIN_PRODUCTION" },
] as const;

const MAX_BODY_BYTES = 1024 * 1024;
const TIMEOUT_MS = 30_000;
const RETRY_DELAY_MS = 30_000;
const ORIGIN =
  /^https:\/\/[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:[0-9]{1,5})?$/u;
export type Fetch = (
  url: string,
  init: {
    readonly headers: Readonly<Record<string, string>>;
    readonly redirect: "error";
    readonly signal: AbortSignal;
  },
) => Promise<Response>;

type Fetched = { readonly text: string } | { readonly problem: string };

// The body is read as it arrives and stops at the limit, whatever
// `Content-Length` says.
const readBounded = async (response: Response): Promise<Fetched> => {
  const reader = response.body?.getReader();
  if (reader === undefined) return { text: "" };
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- chunks are read in order, up to the limit
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      // oxlint-disable-next-line no-await-in-loop -- the loop ends here
      await reader.cancel();
      return { problem: "the manifest is over 1 MiB" };
    }
    chunks.push(value);
  }
  return { text: Buffer.concat(chunks).toString("utf8") };
};

/**
 * One public GET of the manifest: no cookie, no `Authorization`. A network
 * error, a timeout, or a 5xx is retried once; a redirect or a 4xx is not.
 */
export const fetchManifest = async (
  origin: string,
  fetchImpl: Fetch,
  sleep: (ms: number) => Promise<void>,
): Promise<Fetched> => {
  let problem = "";
  for (const attempt of [1, 2]) {
    // oxlint-disable-next-line no-await-in-loop -- the retry waits for its delay
    if (attempt === 2) await sleep(RETRY_DELAY_MS);
    try {
      // oxlint-disable-next-line no-await-in-loop -- the retry follows the first attempt
      const response = await fetchImpl(`${origin}${MANIFEST_PATH}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": "se-client-kit-contracts-drift",
        },
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // oxlint-disable-next-line no-await-in-loop -- one attempt at a time
      if (response.ok) return await readBounded(response);
      problem = `the manifest answered ${String(response.status)}`;
      if (response.status < 500) return { problem };
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError")
        problem = "the request timed out";
      else problem = "the request failed (a network error or a redirect)";
    }
  }
  return { problem };
};

export type Result =
  | {
      readonly label: string;
      readonly status: "skipped";
      readonly variable: string;
    }
  | {
      readonly label: string;
      readonly status: "unreadable";
      readonly problem: string;
    }
  | {
      readonly label: string;
      readonly status: "checked";
      readonly findings: readonly Finding[];
      readonly inSync: number;
    };

/**
 * Checks each environment whose origin is set; one failing never stops the
 * other.
 */
export const runDrift = async (
  entries: readonly LockEntry[],
  env: Readonly<Record<string, string | undefined>>,
  fetchImpl: Fetch,
  sleep: (ms: number) => Promise<void>,
): Promise<Result[]> => {
  const results: Result[] = [];
  for (const { label, variable } of ENVIRONMENTS) {
    const origin = env[variable];
    if (origin === undefined || origin === "") {
      results.push({ label, status: "skipped", variable });
      continue;
    }
    if (!ORIGIN.test(origin)) {
      results.push({
        label,
        status: "unreadable",
        problem: `${variable} is not an https origin (host and optional port, no path)`,
      });
      continue;
    }
    // oxlint-disable-next-line no-await-in-loop -- one environment at a time
    const fetched = await fetchManifest(origin, fetchImpl, sleep);
    const parsed =
      "text" in fetched
        ? parseManifest(fetched.text)
        : { problem: fetched.problem };
    if ("problem" in parsed)
      results.push({ label, status: "unreadable", problem: parsed.problem });
    else
      results.push({
        label,
        status: "checked",
        ...compare(entries, parsed.served),
      });
  }
  return results;
};
