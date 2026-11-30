// The environment configuration document, as the verify page reads it (V-3):
// the same document as the Wrapper's, validated by the same rules before
// anything else is read. The page cannot take the Wrapper's validator (it never
// imports `shell` or an app), so the rules are spelled here; a field the page
// does not use is still validated, so a document one refuses the other refuses
// too. The one exception is `earlierPins` (V-3b), which only the verifier site's
// document carries: the page reads it and the Wrapper refuses it as an unknown
// field. The wallet delegation's two fields are delegation-config.ts's: read,
// never used. An issue names a field, never a value.

import { readAutoplayConfig } from "./autoplay-config.ts";
import type { RpcEndpoint } from "./chain-read.ts";
import {
  type Fields,
  isCount,
  isRecord,
  NAME,
  overlaps,
  own,
  readAddress,
  readApiBase,
  readEndpoint,
  readOrigins,
  readOwnApiBase,
  readUrl,
  shareProvider,
} from "./config-fields.ts";
import {
  type DelegationConfigIssueCode,
  readDelegationConfig,
} from "./delegation-config.ts";
import { type PinPair, readDomain, readEarlierPins } from "./pin-pairs.ts";
import { readSources, type SourceConfig } from "./source-config.ts";

export type Environment = "production" | "preview" | "local";

/** A document that passed `validateEnvironmentConfig`. */
export type VerifyConfig = PinPair & {
  readonly environment: Environment;
  /**
   * The earlier pairs check 3 also accepts (V-3b), from this document only;
   * empty when the document has no such field.
   */
  readonly earlierPins: readonly PinPair[];
  readonly minRpcQuorum: number;
  /** Per entropy source, by its `source` identifier. */
  readonly sources: Readonly<Record<string, SourceConfig>>;
  /** The page's own base, `<origin>/verify`. */
  readonly verifyBaseUrl: string;
  /** The verify API base on the page's own origin, ending `/verify/v1`. */
  readonly verifyApiBaseUrl: string;
};

export type ConfigIssueCode =
  | "unknown-field"
  | "invalid-environment"
  | "invalid-signer"
  | "invalid-domain"
  | "invalid-earlier-pins"
  | "invalid-quorum"
  | "production-quorum"
  | "invalid-endpoints"
  | "shared-provider"
  | "quorum-unreachable"
  | "invalid-entropy-chain-id"
  | "invalid-lag-margin"
  | "invalid-entropy-chain-kind"
  | "entropy-chain-kind-mismatch"
  | "production-cluster"
  | "invalid-play-api-base"
  | "invalid-verify-base"
  | "invalid-verify-api-base"
  | "invalid-game-origins"
  | "invalid-operator-origins"
  | "overlapping-origins"
  | "invalid-autoplay"
  | DelegationConfigIssueCode;

export type ConfigIssue = {
  readonly code: ConfigIssueCode;
  /** The field, as a dotted path. */
  readonly field: string;
};

export type ConfigResult =
  | { readonly ok: true; readonly config: VerifyConfig }
  | { readonly ok: false; readonly issues: readonly ConfigIssue[] };

/** Every top-level field of the document; any other is refused. */
export const CONFIG_FIELDS: readonly string[] = Object.freeze([
  "environment",
  "playApiBaseUrl",
  "verifyBaseUrl",
  "verifyApiBaseUrl",
  "runtimeSigner",
  "registryDomain",
  "earlierPins",
  "rpcEndpoints",
  "entropyChainKind",
  "entropyChainId",
  "minRpcQuorum",
  "tipLagMargin",
  "gameOrigins",
  "operatorOrigins",
  "autoplay",
  "signingPageOrigin",
  "acceptPendingNotices",
]);

const ENVIRONMENTS: ReadonlySet<string> = new Set([
  "production",
  "preview",
  "local",
]);
const DEFAULT_MIN_RPC_QUORUM = 2;

type Issues = ConfigIssue[];

const readEndpoints = (
  value: unknown,
  local: boolean,
  issues: Issues,
): Map<string, readonly RpcEndpoint[]> | undefined => {
  if (!isRecord(value) || Object.keys(value).length === 0) {
    issues.push({ code: "invalid-endpoints", field: "rpcEndpoints" });
    return undefined;
  }
  const sources = new Map<string, readonly RpcEndpoint[]>();
  for (const [source, list] of Object.entries(value)) {
    const field = `rpcEndpoints.${source}`;
    if (!NAME.test(source) || !Array.isArray(list) || list.length === 0) {
      issues.push({ code: "invalid-endpoints", field });
      continue;
    }
    const endpoints = (list as readonly unknown[]).map(e =>
      readEndpoint(e, local),
    );
    if (endpoints.some(e => e === undefined)) {
      issues.push({ code: "invalid-endpoints", field });
      continue;
    }
    const valid = Object.freeze(endpoints as RpcEndpoint[]);
    if (shareProvider(valid)) issues.push({ code: "shared-provider", field });
    sources.set(source, valid);
  }
  return sources;
};

const readQuorum = (
  value: unknown,
  environment: unknown,
  issues: Issues,
): number | undefined => {
  const quorum = value === undefined ? DEFAULT_MIN_RPC_QUORUM : value;
  if (!isCount(quorum, 1)) {
    issues.push({ code: "invalid-quorum", field: "minRpcQuorum" });
    return undefined;
  }
  if (environment === "production" && quorum < DEFAULT_MIN_RPC_QUORUM) {
    issues.push({ code: "production-quorum", field: "minRpcQuorum" });
  }
  return quorum;
};

const unknownFields = (fields: Fields): ConfigIssue[] =>
  Object.keys(fields)
    .filter(field => !CONFIG_FIELDS.includes(field))
    .map(field => ({ code: "unknown-field" as const, field }));

/**
 * Validates the parsed document for the page served at `ownOrigin` and returns
 * it typed and frozen, or every issue found (the configuration-error state).
 */
export const validateEnvironmentConfig = (
  document: unknown,
  ownOrigin: string,
): ConfigResult => {
  const fields = isRecord(document) ? document : {};
  const issues: Issues = unknownFields(fields);
  const environment = own(fields, "environment");
  if (typeof environment !== "string" || !ENVIRONMENTS.has(environment)) {
    issues.push({ code: "invalid-environment", field: "environment" });
  }
  const runtimeSigner = readAddress(own(fields, "runtimeSigner"));
  if (runtimeSigner === undefined) {
    issues.push({ code: "invalid-signer", field: "runtimeSigner" });
  }
  const registryDomain = readDomain(own(fields, "registryDomain"));
  if (registryDomain === undefined) {
    issues.push({ code: "invalid-domain", field: "registryDomain" });
  }
  const earlierPins = readEarlierPins(
    own(fields, "earlierPins"),
    runtimeSigner === undefined || registryDomain === undefined
      ? undefined
      : { runtimeSigner, registryDomain },
  );
  issues.push(
    ...earlierPins.refused.map(field => ({
      code: "invalid-earlier-pins" as const,
      field,
    })),
  );
  const quorum = readQuorum(own(fields, "minRpcQuorum"), environment, issues);
  const endpoints = readEndpoints(
    own(fields, "rpcEndpoints"),
    environment === "local",
    issues,
  );
  const pinned = readSources(
    fields,
    endpoints ?? new Map(),
    environment === "production",
  );
  issues.push(...pinned.issues);
  for (const [source, list] of endpoints ?? []) {
    if (quorum !== undefined && list.length < quorum) {
      issues.push({
        code: "quorum-unreachable",
        field: `rpcEndpoints.${source}`,
      });
    }
  }
  // Loopback `http:` is read in a `local` document only, as the Wrapper does.
  const local = environment === "local";
  if (
    readApiBase(own(fields, "playApiBaseUrl"), "/play/v1", local) === undefined
  ) {
    issues.push({ code: "invalid-play-api-base", field: "playApiBaseUrl" });
  }
  const verifyBase = own(fields, "verifyBaseUrl");
  const verifyBaseUrl =
    readUrl(verifyBase, local) === undefined
      ? undefined
      : (verifyBase as string);
  if (verifyBaseUrl === undefined) {
    issues.push({ code: "invalid-verify-base", field: "verifyBaseUrl" });
  }
  const verifyApiBaseUrl = readOwnApiBase(
    own(fields, "verifyApiBaseUrl"),
    "/verify/v1",
    ownOrigin,
    local,
  );
  if (verifyApiBaseUrl === undefined) {
    issues.push({ code: "invalid-verify-api-base", field: "verifyApiBaseUrl" });
  }
  const gameOrigins = readOrigins(own(fields, "gameOrigins"), 1, local);
  if (gameOrigins === undefined) {
    issues.push({ code: "invalid-game-origins", field: "gameOrigins" });
  }
  const operatorOrigins = readOrigins(own(fields, "operatorOrigins"), 0, local);
  if (operatorOrigins === undefined) {
    issues.push({ code: "invalid-operator-origins", field: "operatorOrigins" });
  }
  issues.push(...overlaps(ownOrigin, gameOrigins, operatorOrigins));
  if (
    Object.hasOwn(fields, "autoplay") &&
    readAutoplayConfig(own(fields, "autoplay")) === undefined
  ) {
    issues.push({ code: "invalid-autoplay", field: "autoplay" });
  }
  issues.push(
    ...readDelegationConfig(fields, {
      ownOrigin,
      environment,
      verifyBaseUrl,
      gameOrigins,
      operatorOrigins,
    }).issues,
  );
  if (
    issues.length > 0 ||
    runtimeSigner === undefined ||
    registryDomain === undefined ||
    quorum === undefined ||
    endpoints === undefined ||
    verifyBaseUrl === undefined ||
    verifyApiBaseUrl === undefined
  ) {
    return Object.freeze({
      ok: false,
      issues: Object.freeze(issues.map(issue => Object.freeze(issue))),
    });
  }
  return Object.freeze({
    ok: true,
    config: Object.freeze({
      environment: environment as Environment,
      runtimeSigner,
      registryDomain,
      earlierPins: earlierPins.pairs,
      minRpcQuorum: quorum,
      sources: pinned.sources,
      verifyBaseUrl,
      verifyApiBaseUrl,
    }),
  });
};
