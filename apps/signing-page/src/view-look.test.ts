// @vitest-environment jsdom
// T-90, the view (specs/signing-page/the-look.md, SP-17 to SP-21): the header
// of `index.html` above every state and outside the live region; each state's
// spinner or glyph, hidden and adding no text; the pending pill; the notice's
// one text node; the picked row; and the fade, not replayed over content that
// stays.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { TEXT } from "./messages.ts";
import { createView, type ViewState } from "./view.ts";
import type { AnnouncedWallet } from "./wallet-discovery.ts";

const indexHtml = readFileSync(
  join(import.meta.dirname, "../index.html"),
  "utf8",
);

const parsedIndex = (): Document =>
  new DOMParser().parseFromString(indexHtml, "text/html");

const wallet = (name: string, uuid = name): AnnouncedWallet => ({
  uuid,
  name,
  provider: { request: () => Promise.resolve(null) },
});

const chooser = {
  notice: { id: "n-1", text: "I approve.", status: "pending" },
  expiry: 1_795_000_000,
  wallets: [wallet("One"), wallet("Two")],
} as const;

const CHOOSE: ViewState = { kind: "choose", ...chooser };
const WAITING: ViewState = { kind: "wallet", ...chooser, picked: "One" };

const ARRIVING: readonly ViewState[] = [
  { kind: "lost" },
  { kind: "config-error" },
  { kind: "waiting-for-game" },
  { kind: "timed-out" },
  { kind: "discovering" },
  CHOOSE,
  { kind: "finishing" },
];

const EVERY_STATE: readonly ViewState[] = [...ARRIVING, WAITING];

/** `index.html`'s body without its script, with the view mounted into it. */
const mounted = () => {
  document.body.replaceChildren(
    ...[...parsedIndex().body.children]
      .filter(child => child.tagName !== "SCRIPT")
      .map(child => document.importNode(child, true)),
  );
  const root = document.querySelector<HTMLElement>("#signer-root");
  if (root === null) throw new Error("index.html has no #signer-root");
  return { root, view: createView(root, () => null) };
};

const texts = (root: ParentNode, selector: string): string[] =>
  [...root.querySelectorAll(selector)].map(node =>
    String(node.textContent).trim(),
  );

const fades = (root: ParentNode): boolean | undefined =>
  root.querySelector("main")?.classList.contains("sp-page--enter");

describe("the header (SP-17)", () => {
  it.each(EVERY_STATE)(
    "sits above $kind, outside the live region, with no control",
    state => {
      const { root, view } = mounted();
      view.show(state);
      const header = document.querySelector("header");
      expect(texts(document.body, "header > *")).toEqual([
        "SuperEngine",
        "A SuperEngine page, separate from the game's site",
      ]);
      expect(header?.nextElementSibling).toBe(root);
      expect(root.firstElementChild?.tagName).toBe("MAIN");
      expect(header?.closest("[aria-live]")).toBeNull();
      expect(
        header?.querySelectorAll("a, button, input, img, svg, [tabindex]"),
      ).toHaveLength(0);
    },
  );

  it("sits above the page's <main> with no script too", () => {
    const { body } = parsedIndex();
    expect(texts(body, "header ~ noscript > main")).toEqual([
      "The signing page needs JavaScript to ask your wallet.",
    ]);
  });
});

describe("the states' marks (SP-18)", () => {
  it.each<[ViewState, number, readonly string[], string]>([
    [{ kind: "waiting-for-game" }, 1, [], TEXT.waitingForGame],
    [{ kind: "discovering" }, 1, [], TEXT.discovering],
    [{ kind: "finishing" }, 1, [], TEXT.finishing],
    [CHOOSE, 0, [], TEXT.chooseHeading],
    [WAITING, 2, [], `${TEXT.chooseHeading}${TEXT.confirmInWallet}`],
    [{ kind: "timed-out" }, 0, ["!"], TEXT.timedOut],
    [{ kind: "config-error" }, 0, ["!"], TEXT.configError],
    [{ kind: "lost" }, 0, ["×"], TEXT.lost],
  ])(
    "$kind has %i spinners and the glyphs %j, adding no text",
    (state, spinners, glyphs, announced) => {
      const { root, view } = mounted();
      view.show(state);
      expect(
        root.querySelectorAll(
          ":is(.sp-spinner, .sp-glyph):not([aria-hidden='true'])",
        ),
      ).toHaveLength(0);
      expect(texts(root, ".sp-spinner")).toEqual(
        Array.from({ length: spinners }, () => ""),
      );
      expect(texts(root, ".sp-glyph")).toEqual(glyphs);
      expect(root.querySelector("[aria-live]")?.textContent).toBe(announced);
      expect(
        root.querySelectorAll("svg, img, style, link, [style]"),
      ).toHaveLength(0);
    },
  );

  it.each<[ViewState, number]>([
    [{ kind: "timed-out" }, 1],
    [{ kind: "config-error" }, 1],
    [{ kind: "lost" }, 0],
  ])("$kind has %i amber glyphs", (state, amber) => {
    const { root, view } = mounted();
    view.show(state);
    expect(root.querySelectorAll(".sp-glyph--amber")).toHaveLength(amber);
  });
});

describe("the notice and the rows (SP-19, SP-20)", () => {
  it("marks a pending notice beside the line that introduces it, as one text node", () => {
    const { root, view } = mounted();
    view.show(CHOOSE);
    const mark = root.querySelector(".sp-mark");
    expect(mark?.textContent).toBe(TEXT.pending);
    expect(mark?.previousElementSibling?.textContent).toBe(TEXT.signThis);
    const block = root.querySelector(".sp-notice");
    expect(block?.childNodes).toHaveLength(1);
    expect(block?.firstChild?.nodeType).toBe(Node.TEXT_NODE);
    expect(block?.hasAttribute("tabindex")).toBe(false);
  });

  it.each([CHOOSE, WAITING])(
    "keeps a wallet button's text its name alone in $kind",
    state => {
      const { root, view } = mounted();
      view.show(state);
      expect(
        [...root.querySelectorAll("button")].map(row => row.textContent),
      ).toEqual(["One", "Two"]);
    },
  );

  it("marks only the picked row, by its uuid, among two of one name", () => {
    const { root, view } = mounted();
    view.show({
      ...chooser,
      kind: "wallet",
      wallets: [wallet("Twin", "first"), wallet("Twin", "second")],
      picked: "second",
    });
    const rows = [...root.querySelectorAll("button")];
    expect(
      rows.map(row => row.classList.contains("sp-wallet--picked")),
    ).toEqual([false, true]);
    expect(rows.map(row => row.querySelectorAll(".sp-spinner").length)).toEqual(
      [0, 1],
    );
  });
});

describe("the state fade (SP-21)", () => {
  it.each(ARRIVING)("fades $kind in as it arrives", state => {
    const { root, view } = mounted();
    view.show(state);
    expect(fades(root)).toBe(true);
  });

  it("does not replay from the wallet list to waiting for the wallet", () => {
    const { root, view } = mounted();
    view.show(CHOOSE);
    const main = root.querySelector("main");
    view.addWallet(wallet("Late"));
    expect(root.querySelector("main")).toBe(main);
    view.show(WAITING);
    expect(fades(root)).toBe(false);
  });

  it("does not replay when the shown state is shown again", () => {
    const { root, view } = mounted();
    view.show({ kind: "finishing" });
    view.show({ kind: "finishing" });
    expect(fades(root)).toBe(false);
  });
});
