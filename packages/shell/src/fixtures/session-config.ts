// Test-only: environment configuration documents for the session. The
// addresses are the signing vectors' public development values.

import {
  type SessionConfig,
  type SessionConfigIssue,
  type SessionConfigIssueCode,
  validateSessionConfig,
} from "../session-config.ts";

export const SIGNER = "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e";
export const REGISTRY = "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5";

/** A production document. */
export const configDocument = (
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> => ({
  environment: "production",
  playApiBaseUrl: "https://play.example/play/v1",
  runtimeSigner: SIGNER,
  registryDomain: { chainId: 31337, verifyingContract: REGISTRY },
  ...overrides,
});

/** A document's issues; empty when it is accepted. */
export const issuesOf = (document: unknown): readonly SessionConfigIssue[] => {
  const result = validateSessionConfig(document);
  return result.ok ? [] : result.issues;
};

/** A document's issue codes; empty when it is accepted. */
export const issueCodes = (
  document: unknown,
): readonly SessionConfigIssueCode[] =>
  issuesOf(document).map(issue => issue.code);

/** A document validated, or a thrown error naming the issues. */
export const accepted = (document: unknown): SessionConfig => {
  const result = validateSessionConfig(document);
  if (!result.ok) {
    throw new Error(
      `fixture refused: ${result.issues.map(i => i.code).join(", ")}`,
    );
  }
  return result.config;
};

/** A validated configuration from the fixture document with `overrides`. */
export const sessionConfig = (
  overrides: Readonly<Record<string, unknown>> = {},
): SessionConfig => accepted(configDocument(overrides));
