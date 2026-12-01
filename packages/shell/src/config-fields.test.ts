// The origin that W-26b's independence rule compares: the scheme's own default
// port is dropped and no other, as `new URL().origin` reads it.

import { describe, expect, it } from "vitest";

import { shareProvider } from "./config-fields.ts";

const same = (a: string, b: string): boolean =>
  shareProvider([
    { provider: "p1", url: a },
    { provider: "p2", url: b },
  ]);

describe("shareProvider origins", () => {
  it("drops 443 for https and 80 for http only", () => {
    expect(same("https://x/a", "https://X:443/b")).toBe(true);
    expect(same("http://x/a", "http://x:80/b")).toBe(true);
    expect(same("http://x/a", "http://x:443/b")).toBe(false);
    expect(same("https://x/a", "https://x:80/b")).toBe(false);
  });

  it("keeps IPv6 hosts whole", () => {
    expect(same("https://[::1]/a", "https://[::1]:443/b")).toBe(true);
    expect(same("https://[::1]/a", "https://[::1]:8443/b")).toBe(false);
    expect(same("https://[::1]/a", "https://[::2]:443/b")).toBe(false);
  });
});
