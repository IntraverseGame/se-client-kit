// @vitest-environment node
import { join } from "node:path";

import { loadConfigFromFile } from "vite";
import { describe, expect, it } from "vitest";

import { PERMISSIONS_POLICY } from "../release-headers.ts";
import {
  PLAYGROUND_CONTENT_SECURITY_POLICY,
  PLAYGROUND_REDIRECTS,
  playgroundHeadersFile,
} from "./hosted-site.ts";

// The hosted playground (RFC-013 D3): the one build of the playground is
// `--mode hosted`, every other build is refused; its site's headers are as
// strict as the Wrapper's and let it frame only this machine's loopback games.

const CONFIG = join(import.meta.dirname, "vite.config.ts");

const directives = (): Map<string, string> =>
  new Map(
    PLAYGROUND_CONTENT_SECURITY_POLICY.split("; ").map(directive => {
      const [name = "", ...values] = directive.split(" ");
      return [name, values.join(" ")];
    }),
  );

describe("the hosted playground's build", () => {
  it.each(["production", "development", "test"])(
    "is refused in mode %s",
    async mode => {
      await expect(
        loadConfigFromFile({ command: "build", mode }, CONFIG),
      ).rejects.toThrow(/built only by `pnpm build:playground`/u);
    },
  );

  it("runs in mode hosted, into playground/dist", async () => {
    const loaded = await loadConfigFromFile(
      { command: "build", mode: "hosted" },
      CONFIG,
    );
    expect(loaded?.config.build?.outDir).toBe(
      join(import.meta.dirname, "dist"),
    );
  });
});

describe("the hosted playground's headers", () => {
  it("frames only loopback games, is framed by nobody, and connects nowhere", () => {
    const policy = directives();
    expect(policy.get("frame-src")).toBe(
      "http://localhost:* http://127.0.0.1:*",
    );
    expect(policy.get("frame-ancestors")).toBe("'none'");
    expect(policy.get("connect-src")).toBe("'none'");
    expect(policy.get("default-src")).toBe("'none'");
    expect(policy.get("script-src")).toBe("'self'");
    expect(policy.get("require-trusted-types-for")).toBe("'script'");
    expect(PLAYGROUND_CONTENT_SECURITY_POLICY).not.toContain("unsafe");
  });

  it("writes them for every path, with the Wrapper's Permissions-Policy", () => {
    const file = playgroundHeadersFile();
    expect(file.split("\n")[0]).toBe("/*");
    expect(file).toContain(
      `  Content-Security-Policy: ${PLAYGROUND_CONTENT_SECURITY_POLICY}\n`,
    );
    expect(file).toContain(`  Permissions-Policy: ${PERMISSIONS_POLICY}\n`);
  });

  it("opens the playground from the bare origin", () => {
    expect(PLAYGROUND_REDIRECTS).toBe("/ /playground/ 302\n");
  });
});
