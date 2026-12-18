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
import {
  type Fields,
  isRecord,
  overlaps,
  own,
  readApiBase,
  readOrigins,
  readRecordEndpoint,
  readOwnApiBase,
  type RecordEndpoint,
  readUrl,
} from "./config-fields.ts";
import {
  type DelegationConfigIssueCode,
  readDelegationConfig,
} from "./delegation-config.ts";
import { isGameSdkConfig } from "./game-sdk-config.ts";
import { demoPins, type PinPair, readPins } from "./pin-pairs.ts";

export type Environment = "production" | "preview" | "local";

/** A document that passed `validateEnvironmentConfig`. */
export type VerifyConfig = PinPair & {
  readonly environment: Environment;
  /**
   * The earlier pairs check 3 also accepts (V-3b), from this document only;
   * empty when the document has no such field.
   */
  readonly earlierPins: readonly PinPair[];
  /** The pinned demo signer (ADR-021), lowercase, when the document has one. */
  readonly demoSigner?: `0x${string}`;
  /** The page's own base, `<origin>/verify`. */
  readonly verifyBaseUrl: string;
  /** The verify API base on the page's own origin, ending `/verify/v1`. */
  readonly verifyApiBaseUrl: string;
  /** The contract record's endpoint and its chain (V-40); absent when unset. */
  readonly recordEndpoint?: RecordEndpoint;
};

export type ConfigIssueCode =
  | "unknown-field"
  | "invalid-environment"
  | "invalid-signer"
  | "invalid-domain"
  | "invalid-earlier-pins"
  | "invalid-play-api-base"
  | "invalid-verify-base"
  | "invalid-verify-api-base"
  | "invalid-game-origins"
  | "invalid-operator-origins"
  | "overlapping-origins"
  | "invalid-autoplay"
  | "invalid-record-endpoint"
  | "invalid-game-sdk"
  | "invalid-game-sdk-deny-origins"
  | "invalid-steps-autoplay"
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
  "demoSigner",
  "registryDomain",
  "drawRegistryDomain",
  "earlierPins",
  "recordEndpoint",
  "gameOrigins",
  "operatorOrigins",
  "autoplay",
  "signingPageOrigin",
  "acceptPendingNotices",
  "gameSdk",
  "gameSdkDenyOrigins",
  "stepsAutoplay",
]);

const ENVIRONMENTS: ReadonlySet<string> = new Set([
  "production",
  "preview",
  "local",
]);

type Issues = ConfigIssue[];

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
  const pins = readPins(fields);
  issues.push(...pins.issues);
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
  // Deprecated and ignored by the Wrapper (W-61), still validated alike (V-3).
  if (
    Object.hasOwn(fields, "autoplay") &&
    readAutoplayConfig(own(fields, "autoplay")) === undefined
  ) {
    issues.push({ code: "invalid-autoplay", field: "autoplay" });
  }
  // The SDK version gate's policy (W-110) and the deny-list of game origins
  // (S1, `gameSdkDenyOrigins`): validated alike, never used (V-3).
  if (
    Object.hasOwn(fields, "gameSdk") &&
    !isGameSdkConfig(own(fields, "gameSdk"))
  ) {
    issues.push({ code: "invalid-game-sdk", field: "gameSdk" });
  }
  const deny = own(fields, "gameSdkDenyOrigins");
  if (deny !== undefined && readOrigins(deny, 0, local) === undefined) {
    issues.push({
      code: "invalid-game-sdk-deny-origins",
      field: "gameSdkDenyOrigins",
    });
  }
  // The rollout guard of steps autoplay: validated alike, never used (V-3).
  const stepsAutoplay = own(fields, "stepsAutoplay");
  if (stepsAutoplay !== undefined && typeof stepsAutoplay !== "boolean") {
    issues.push({ code: "invalid-steps-autoplay", field: "stepsAutoplay" });
  }
  const recordEndpoint = Object.hasOwn(fields, "recordEndpoint")
    ? readRecordEndpoint(own(fields, "recordEndpoint"), local)
    : undefined;
  if (Object.hasOwn(fields, "recordEndpoint") && recordEndpoint === undefined) {
    issues.push({ code: "invalid-record-endpoint", field: "recordEndpoint" });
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
    pins.current === undefined ||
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
      ...pins.current,
      earlierPins: pins.earlierPins,
      ...(pins.demoSigner === undefined ? {} : { demoSigner: pins.demoSigner }),
      verifyBaseUrl,
      verifyApiBaseUrl,
      ...(recordEndpoint === undefined ? {} : { recordEndpoint }),
    }),
  });
};

/**
 * The configuration a round is read under. A demo round is read under the demo
 * signer and the domain derived from it, with no earlier pair (ADR-021, V-41);
 * with no `demoSigner` pinned, pins no commitment matches stand in, so a round
 * marked demo is refused at check 12 and never read under the real pins (the
 * body's `demo` flag is not signed).
 */
export const configFor = (
  config: VerifyConfig,
  demo: boolean,
): VerifyConfig => {
  if (!demo) return config;
  return { ...config, ...demoPins(config.demoSigner), earlierPins: [] };
};
