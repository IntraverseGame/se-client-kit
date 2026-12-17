// The game's side of its capabilities (RFC-005, RFC-010, RFC-011, W-38): it
// declares `inset`, `turbo`, and `overlap` in its `hello`; a `layout` sets the
// band its interface stays above (the page's `--rg-inset`, read by the
// stylesheet's body padding). A Wrapper that answers nothing gets the SDK's
// fallback in tiers (RFC-013 decision 89): the `hello` without `controls`,
// then a plain one; the game plays with a band of 0 meanwhile (the
// stylesheet's default) and still takes a late `layout`. The parsing of
// `layout`, `settings`, and `rounds` is the SDK's, tested with it; the settings
// themselves are turbo.test.ts's.

import type { HelloMessage } from "@intraverse/se-client-game-sdk-ts";
import { describe, expect, it } from "vitest";

import { fakeWrapper, PARENT_ORIGIN } from "./fixtures/wrapper.ts";
import { mountGame } from "./mount.ts";

const root = document.documentElement;

const mounted = (answer: "refuse" | "silent" = "refuse") => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root.style.removeProperty("--rg-inset");
  delete root.dataset["inset"];
  const wrapper = fakeWrapper({ answer });
  const game = mountGame({
    doc: document,
    host,
    connect: wrapper.connect,
    parentOrigin: PARENT_ORIGIN,
  });
  return { wrapper, game };
};

const inset = (): string | undefined => root.dataset["inset"];

const hellos = (received: readonly { readonly type: string }[]) =>
  received.filter(
    (message): message is HelloMessage => message.type === "hello",
  );

describe("the inset capability (RFC-005)", () => {
  it("declares inset in its hello", async () => {
    const { wrapper, game } = mounted();
    await game;
    expect(hellos(wrapper.received)[0]?.capabilities).toContain("inset");
  });

  it("keeps its interface above each band layout gives", async () => {
    const { wrapper, game } = mounted();
    await game;
    wrapper.send({ type: "layout", insetBottom: 102 });
    expect(inset()).toBe("102");
    expect(root.style.getPropertyValue("--rg-inset")).toBe("102px");
    wrapper.send({ type: "layout", insetBottom: 0 });
    expect(inset()).toBe("0");
    expect(wrapper.received).toHaveLength(1);
  });

  it("falls back in tiers when the Wrapper answers nothing, and still takes a late layout", async () => {
    const { wrapper, game } = mounted("silent");
    wrapper.advance(2000);
    wrapper.advance(2000);
    wrapper.advance(2000);
    await game;
    expect(hellos(wrapper.received).map(hello => hello.capabilities)).toEqual([
      ["inset", "turbo", "overlap", "reveal", "controls"],
      ["inset", "turbo", "overlap", "reveal"],
      undefined,
    ]);
    // No band was given: the stylesheet's band of 0 holds.
    expect(inset()).toBeUndefined();
    wrapper.send({ type: "layout", insetBottom: 60 });
    wrapper.send({ type: "settings", turbo: true });
    expect(inset()).toBe("60");
    expect(root.dataset["turbo"]).toBe("true");
  });

  it("takes its first message as the end of the fallback", async () => {
    const { wrapper, game } = mounted("silent");
    wrapper.send({ type: "layout", insetBottom: 88 });
    await game;
    expect(inset()).toBe("88");
    wrapper.advance(10_000);
    expect(hellos(wrapper.received)).toHaveLength(1);
  });
});
