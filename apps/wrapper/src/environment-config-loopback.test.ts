// Loopback `http:` in the environment configuration document (specs/wrapper.md,
// Configuration): read only when `environment` is `local`, in every URL field.
// `preview` and `production` accept `https:` only.

import { describe, expect, it } from "vitest";

import {
  type EnvironmentConfigIssue,
  validateEnvironmentConfig,
} from "./environment-config.ts";
import { LOCAL_ORIGIN, localDocument, SOURCE } from "./fixtures/environment.ts";

const issuesIn = (
  document: Readonly<Record<string, unknown>>,
): readonly EnvironmentConfigIssue[] => {
  const result = validateEnvironmentConfig(document, LOCAL_ORIGIN);
  return result.ok ? [] : result.issues;
};

describe("loopback http", () => {
  it("is accepted in a local document, in every field that reads a URL", () => {
    expect(issuesIn(localDocument())).toEqual([]);
  });

  it.each(["preview", "production"])(
    "is refused in a %s document, in each field that reads a URL",
    environment => {
      const fields = issuesIn({ ...localDocument(), environment })
        .map(issue => issue.field)
        .filter(field => !field.startsWith("rpcEndpoints"));
      expect(fields).toEqual(
        expect.arrayContaining([
          "playApiBaseUrl",
          "verifyBaseUrl",
          "verifyApiBaseUrl",
          "gameOrigins",
        ]),
      );
    },
  );

  it("is refused in an operator origin outside local", () => {
    const document = {
      ...localDocument({ operatorOrigins: ["http://localhost:9000"] }),
    };
    expect(issuesIn(document)).toEqual([]);
    expect(
      issuesIn({ ...document, environment: "preview" }).map(i => i.field),
    ).toContain("operatorOrigins");
  });

  it("is refused in an RPC endpoint outside local", () => {
    const document = localDocument();
    expect(
      issuesIn({ ...document, environment: "preview" }).map(i => i.field),
    ).toContain(`rpcEndpoints.${SOURCE}`);
  });

  it("is not accepted when the environment is missing or unknown", () => {
    const { environment: _environment, ...rest } = localDocument();
    const fields = issuesIn(rest).map(issue => issue.field);
    expect(fields).toContain("playApiBaseUrl");
    expect(fields).toContain("verifyBaseUrl");
  });
});
