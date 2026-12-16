// The part of the environment configuration the session reads (W-84 and
// the Wrapper's Configuration section): the environment, the backend signer
// address, and the registry domains. It is the only trust anchor of the
// commitment check: a value a response carries is compared with it, never used
// in its place. The rest of the document (the API bases, the origin
// allow-lists) is read by the Wrapper; this module ignores it.

import type { Address } from "@intraverse/se-client-signing";

import { isCount, isRecord, own, readAddress } from "./config-fields.ts";

/** Which environment the document configures. */
export type Environment = "production" | "preview" | "local";

declare const VALIDATED: unique symbol;

/** A domain's pinned `chainId` and `verifyingContract` (lowercase). */
export type RegistryDomainPins = {
  readonly chainId: bigint;
  readonly verifyingContract: Address;
};

/** A configuration that passed `validateSessionConfig`, deeply frozen. */
export type SessionConfig = {
  readonly environment: Environment;
  /**
   * The address that signs the engine's commitment and its start receipt (W-84,
   * W-86), lowercase.
   */
  readonly runtimeSigner: Address;
  /**
   * The address that signs a demo round's evidence (Fun Mode, ADR-076),
   * lowercase, when the document pins it: without it no demo round is accepted.
   * A demo round's domain is derived from it, never read from the document.
   */
  readonly demoSigner?: Address;
  /** The registry's EIP-712 domain fields this environment pins. */
  readonly registryDomain: RegistryDomainPins;
  /**
   * The draw registry's domain fields (W-75), when the document pins them:
   * without them no real book round's commitment is accepted (a demo round's
   * domain is derived from `demoSigner`).
   */
  readonly drawRegistryDomain?: RegistryDomainPins;
  readonly [VALIDATED]: true;
};

/** Why a configuration was refused. */
export type SessionConfigIssueCode =
  /** `environment` is not `production`, `preview`, or `local`. */
  | "invalid-environment"
  /** `runtimeSigner`, or a present `demoSigner`, is not a non-zero address. */
  | "invalid-signer"
  /**
   * `registryDomain`, or a present `drawRegistryDomain`, does not hold a chain
   * id and a non-zero contract address.
   */
  | "invalid-domain";

/** One refusal: what is wrong and in which field (a dotted path). */
export type SessionConfigIssue = {
  readonly code: SessionConfigIssueCode;
  readonly field: string;
};

export type SessionConfigResult =
  | { readonly ok: true; readonly config: SessionConfig }
  | { readonly ok: false; readonly issues: readonly SessionConfigIssue[] };

const ENVIRONMENTS: ReadonlySet<string> = new Set([
  "production",
  "preview",
  "local",
]);

const readDomain = (value: unknown): RegistryDomainPins | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  const chainId = own(value, "chainId");
  const verifyingContract = readAddress(own(value, "verifyingContract"));
  if (!isCount(chainId, 1) || verifyingContract === undefined) {
    return undefined;
  }
  return Object.freeze({ chainId: BigInt(chainId), verifyingContract });
};

/**
 * Validates the session part of the environment configuration document (parsed
 * JSON) and returns it typed and frozen, or every issue found. The Wrapper
 * refuses to start (the configuration-error state, nothing signed) on any
 * issue.
 *
 * Read fields: `environment`, `runtimeSigner`, `demoSigner` (optional),
 * `registryDomain` (`chainId`, `verifyingContract`), and `drawRegistryDomain`
 * (optional, the same shape, W-75). Other fields are ignored.
 */
export const validateSessionConfig = (
  document: unknown,
): SessionConfigResult => {
  // A document that is not an object is read as an empty one: every required
  // field is then reported missing.
  const fields = isRecord(document) ? document : {};
  const issues: SessionConfigIssue[] = [];
  const environment = own(fields, "environment");
  if (typeof environment !== "string" || !ENVIRONMENTS.has(environment)) {
    issues.push({ code: "invalid-environment", field: "environment" });
  }
  const runtimeSigner = readAddress(own(fields, "runtimeSigner"));
  if (runtimeSigner === undefined) {
    issues.push({ code: "invalid-signer", field: "runtimeSigner" });
  }
  const demoSigner = Object.hasOwn(fields, "demoSigner")
    ? readAddress(fields["demoSigner"])
    : null;
  if (demoSigner === undefined) {
    issues.push({ code: "invalid-signer", field: "demoSigner" });
  }
  const registryDomain = readDomain(own(fields, "registryDomain"));
  if (registryDomain === undefined) {
    issues.push({ code: "invalid-domain", field: "registryDomain" });
  }
  const drawRegistryDomain = Object.hasOwn(fields, "drawRegistryDomain")
    ? readDomain(fields["drawRegistryDomain"])
    : null;
  if (drawRegistryDomain === undefined) {
    issues.push({ code: "invalid-domain", field: "drawRegistryDomain" });
  }
  if (
    issues.length > 0 ||
    runtimeSigner === undefined ||
    registryDomain === undefined
  ) {
    return Object.freeze({
      ok: false,
      issues: Object.freeze(issues.map(issue => Object.freeze(issue))),
    });
  }
  const config = {
    environment: environment as Environment,
    runtimeSigner,
    ...(demoSigner === null || demoSigner === undefined ? {} : { demoSigner }),
    registryDomain,
    ...(drawRegistryDomain === null || drawRegistryDomain === undefined
      ? {}
      : { drawRegistryDomain }),
  } as SessionConfig;
  return Object.freeze({ ok: true, config: Object.freeze(config) });
};
