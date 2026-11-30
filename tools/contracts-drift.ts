// The `contracts-drift` job (specs/client-kit/the-contracts-drift-job.md): it
// compares the lock's SHA-256 per file with the manifest each environment
// serves, by name. It reads one public file per environment, sends no
// credential, and never writes: re-vendoring is a human-reviewed sync.
//
// Everything here takes `fetch` and `sleep` as parameters, so the tests run
// without a network and without waiting.

import { GROUPS } from "./contracts-groups.ts";
import type { LockEntry } from "./contracts-lock.ts";

/** The `source` of the lock entries the backend publishes. */
export const BACKEND = "se-backend";

// A `name` keeps what is printed from the manifest to characters that cannot
// open an annotation command, a Markdown or HTML construct, or a new line.
const NAME = /^[A-Za-z0-9][A-Za-z0-9 ./_-]{0,199}$/u;
const SHA256 = /^[0-9a-f]{64}$/u;
// `play/v1 OpenAPI document`, `se.snapshot/1 schema`, `kernel/public/v1/seed`:
// the contract, then its version, then what follows.
const VERSIONED = /^((?:[a-z.-]+\/)*?[a-z.-]+)\/(v?\d+)(?=[ /]|$)/u;
export type Kind =
  | "drift-document"
  | "drift-vector"
  | "missing"
  | "new-version"
  | "not-vendored"
  | "not-covered";
export type Severity = "failure" | "warning" | "notice";

/** What a job can know from a hash alone is that it differs; see the spec. */
export const SEVERITY: Readonly<Record<Kind, Severity>> = {
  "drift-document": "warning",
  "drift-vector": "failure",
  missing: "failure",
  "new-version": "failure",
  "not-vendored": "warning",
  "not-covered": "notice",
};
export const KINDS = Object.keys(SEVERITY) as Kind[];

export type Finding = {
  readonly kind: Kind;
  readonly name: string;
  /** The lock's SHA-256, when the kit pins the name. */
  readonly kit?: string;
  /** The manifest's SHA-256, when the environment serves the name. */
  readonly served?: string;
};

export type Served = ReadonlyMap<string, string>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The manifest's `name` to `sha256`, or the reason it cannot be read. A
 * manifest with one bad entry is refused whole, and the reason never quotes the
 * body.
 */
export const parseManifest = (
  text: string,
): { readonly served: Served } | { readonly problem: string } => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { problem: "the manifest is not JSON" };
  }
  if (!isRecord(parsed) || parsed["manifestVersion"] !== 1)
    return { problem: "the manifest is not manifestVersion 1" };
  const files = parsed["files"];
  if (!Array.isArray(files)) return { problem: "the manifest has no files" };
  const served = new Map<string, string>();
  const paths = new Set<string>();
  for (const file of files as unknown[]) {
    if (!isRecord(file))
      return { problem: "a manifest entry is not an object" };
    const { name, path, sha256 } = file;
    if (typeof name !== "string" || !NAME.test(name))
      return { problem: "a manifest entry has a name outside the grammar" };
    if (typeof path !== "string" || !path.startsWith("/"))
      return { problem: "a manifest entry has no absolute path" };
    if (typeof sha256 !== "string" || !SHA256.test(sha256))
      return { problem: "a manifest entry has no SHA-256" };
    if (served.has(name) || paths.has(path))
      return { problem: "a manifest name or path is listed twice" };
    served.set(name, sha256);
    paths.add(path);
  }
  return { served };
};

const versionOf = (
  name: string,
): { readonly contract: string; readonly version: string } | undefined => {
  const match = VERSIONED.exec(name);
  return match === null
    ? undefined
    : { contract: match[1] ?? "", version: match[2] ?? "" };
};

// A document may change within its version, by the backend's additive rule. A
// vector (and the notices' vectors) never does, by the kit's append-only rule 1.
const isVector = (entry: LockEntry): boolean =>
  GROUPS.find(group =>
    group.kind === "file"
      ? group.destination === entry.path
      : entry.path.startsWith(`${group.destination}/`),
  )?.vectors ?? true;

/**
 * Every finding except in sync, sorted by kind then name, and the in-sync
 * count.
 */
export const compare = (
  entries: readonly LockEntry[],
  served: Served,
): { readonly findings: Finding[]; readonly inSync: number } => {
  const findings: Finding[] = [];
  const pinned = new Map<string, string>();
  let inSync = 0;
  for (const entry of entries) {
    if (entry.source !== BACKEND) {
      findings.push({
        kind: "not-covered",
        name: entry.sourceName,
        kit: entry.sha256,
      });
      continue;
    }
    pinned.set(entry.sourceName, entry.sha256);
    const theirs = served.get(entry.sourceName);
    if (theirs === undefined)
      findings.push({
        kind: "missing",
        name: entry.sourceName,
        kit: entry.sha256,
      });
    else if (theirs === entry.sha256) inSync += 1;
    else
      findings.push({
        kind: isVector(entry) ? "drift-vector" : "drift-document",
        name: entry.sourceName,
        kit: entry.sha256,
        served: theirs,
      });
  }
  const versions = new Map<string, Set<string>>();
  for (const name of pinned.keys()) {
    const found = versionOf(name);
    if (found === undefined) continue;
    const known = versions.get(found.contract) ?? new Set<string>();
    versions.set(found.contract, known.add(found.version));
  }
  for (const [name, sha256] of served) {
    if (pinned.has(name)) continue;
    const found = versionOf(name);
    const known = found && versions.get(found.contract);
    const newVersion = found && known && !known.has(found.version);
    findings.push({
      kind: newVersion ? "new-version" : "not-vendored",
      name,
      served: sha256,
    });
  }
  const order = (finding: Finding): number => KINDS.indexOf(finding.kind);
  return {
    findings: findings.toSorted(
      (a, b) =>
        order(a) - order(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    ),
    inSync,
  };
};
