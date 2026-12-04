// The page's states on screen (specs/signing-page.md, SP-10, SP-11, and
// specs/signing-page/the-look.md, SP-18 to SP-21). Every
// text is set as text, never as markup (the page's policy also requires
// Trusted Types, so no markup sink could run). Each state's heading is in a
// polite live region and takes the focus on each state change, since every
// change follows the player's own action or the page's own load; "Confirm in
// your wallet…" is in the live region too. Wallet buttons are native buttons,
// by their announced names, in the order announced, all disabled once one is
// picked.

import { formatExpiry, TEXT } from "./messages.ts";
import type { PageNotice } from "./notice.ts";
import type { AnnouncedWallet } from "./wallet-discovery.ts";

/** What the page shows. */
export type ViewState =
  | { readonly kind: "lost" }
  | { readonly kind: "config-error" }
  | { readonly kind: "waiting-for-game" }
  | { readonly kind: "timed-out" }
  | { readonly kind: "discovering" }
  | ({ readonly kind: "choose" } & WalletList)
  | ({
      readonly kind: "wallet";
      /** The picked wallet's `uuid`: two wallets may share a name. */
      readonly picked: string;
    } & WalletList)
  | { readonly kind: "finishing" };

type WalletList = {
  readonly notice: PageNotice;
  /** Unix seconds. */
  readonly expiry: number;
  readonly wallets: readonly AnnouncedWallet[];
};

export type View = {
  /** Shows `state` and moves the focus to its heading. */
  readonly show: (state: ViewState) => void;
  /** Adds a wallet announced while the list is shown, without moving focus. */
  readonly addWallet: (wallet: AnnouncedWallet) => void;
};

const HEADINGS = Object.freeze({
  lost: TEXT.lost,
  "config-error": TEXT.configError,
  "waiting-for-game": TEXT.waitingForGame,
  "timed-out": TEXT.timedOut,
  discovering: TEXT.discovering,
  choose: TEXT.chooseHeading,
  wallet: TEXT.chooseHeading,
  finishing: TEXT.finishing,
});

type Mark =
  | { readonly kind: "spinner" }
  | { readonly kind: "glyph"; readonly text: string; readonly amber: boolean };

const SPINNER: Mark = { kind: "spinner" };
const WARNING: Mark = { kind: "glyph", text: "!", amber: true };
const LOST: Mark = { kind: "glyph", text: "×", amber: false };

const MARKS: Readonly<Record<ViewState["kind"], Mark | undefined>> =
  Object.freeze({
    lost: LOST,
    "config-error": WARNING,
    "waiting-for-game": SPINNER,
    "timed-out": WARNING,
    discovering: SPINNER,
    choose: undefined,
    wallet: undefined,
    finishing: SPINNER,
  });

/**
 * Mounts the view into `root`. `onPick` is called once per click on an enabled
 * wallet button.
 */
export const createView = (
  root: HTMLElement,
  onPick: (wallet: AnnouncedWallet) => void,
): View => {
  const document = root.ownerDocument;
  const element = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
  ): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const decoration = (className: string, text?: string): HTMLSpanElement => {
    const node = element("span", className, text);
    node.setAttribute("aria-hidden", "true");
    return node;
  };
  let list: HTMLUListElement | undefined;
  let picking = false;
  let shown: ViewState["kind"] | undefined;

  const walletButton = (
    wallet: AnnouncedWallet,
    picked = false,
  ): HTMLLIElement => {
    const item = element("li", "sp-wallets__item");
    const button = element("button", "sp-wallet", wallet.name);
    button.type = "button";
    button.disabled = !picking;
    if (picked) {
      button.classList.add("sp-wallet--picked");
      button.append(decoration("sp-spinner"));
    }
    button.addEventListener("click", () => {
      if (!picking) return;
      picking = false;
      onPick(wallet);
    });
    item.append(button);
    return item;
  };

  const noticeLead = (notice: PageNotice): HTMLElement => {
    const lead = element("div", "sp-lead");
    lead.append(element("p", "sp-lead__text", TEXT.signThis));
    if (notice.status === "pending") {
      lead.append(element("p", "sp-mark", TEXT.pending));
    }
    return lead;
  };

  const chooseBody = (
    state: Extract<ViewState, { readonly kind: "choose" | "wallet" }>,
  ): readonly HTMLElement[] => {
    const notes = element("div", "sp-notes");
    notes.append(
      element(
        "p",
        "sp-notes__line",
        TEXT.lastsUntil(formatExpiry(state.expiry)),
      ),
      element("p", "sp-notes__line", TEXT.networkName),
    );
    const label = element("p", "sp-label", TEXT.chooseWallet);
    label.id = "sp-choose";
    list = element("ul", "sp-wallets");
    list.setAttribute("aria-labelledby", label.id);
    const picked = state.kind === "wallet" ? state.picked : undefined;
    for (const wallet of state.wallets) {
      list.append(walletButton(wallet, wallet.uuid === picked));
    }
    return [
      noticeLead(state.notice),
      element("blockquote", "sp-notice", state.notice.text),
      notes,
      label,
      list,
    ];
  };

  const waitingPill = (): HTMLElement => {
    const pill = element("p", "sp-status");
    pill.append(decoration("sp-spinner"), TEXT.confirmInWallet);
    return pill;
  };

  const titleBlock = (
    state: ViewState,
    live: HTMLElement,
  ): readonly HTMLElement[] => {
    const mark = MARKS[state.kind];
    if (mark === undefined) return [live];
    if (mark.kind === "glyph") {
      const tone = mark.amber ? " sp-glyph--amber" : "";
      return [decoration(`sp-glyph${tone}`, mark.text), live];
    }
    const busy = element("div", "sp-busy");
    busy.append(decoration("sp-spinner"), live);
    return [busy];
  };

  /** The wallet list's content stays while the wallet is asked (SP-21). */
  const arrives = (kind: ViewState["kind"]): boolean =>
    kind !== shown && kind !== "wallet";

  const show = (state: ViewState): void => {
    list = undefined;
    picking = state.kind === "choose";
    const main = element("main", "sp-page");
    if (arrives(state.kind)) main.classList.add("sp-page--enter");
    shown = state.kind;
    const live = element("div", "sp-live");
    live.setAttribute("aria-live", "polite");
    const heading = element("h1", "sp-heading", HEADINGS[state.kind]);
    heading.tabIndex = -1;
    live.append(heading);
    if (state.kind === "wallet") live.append(waitingPill());
    main.append(...titleBlock(state, live));
    if (state.kind === "choose" || state.kind === "wallet") {
      main.append(...chooseBody(state));
    }
    root.replaceChildren(main);
    heading.focus();
  };

  return Object.freeze({
    show,
    addWallet: (wallet: AnnouncedWallet) => {
      list?.append(walletButton(wallet));
    },
  });
};
