// The bar's menu (RFC-005 section 8, W-49e, W-49f): a button at the bar's
// start whose popover holds "This session" (the time since the session
// opened and the rounds played, kept in memory only, no amount: Q4), then the
// lobby and the deposit, each offered exactly when W-49f offers it. In the
// session-ended state the lobby is the only way out, so there it is a visible
// control on the stage's cover (stage-view.ts), not an item of this menu. Then the wallet
// delegation's item (W-64): "Link a wallet", which closes the menu and opens
// the consent dialog (delegation-wiring.ts), "Signing window open", which
// focuses that window, or the line "Wallet linked for this session", read when
// the menu opens. Opening the menu dismisses a delegation failure's alert
// (W-69). "My seed" (W-83): the player's typed seed for the next bet, set or
// cleared, and its state; and "Round rules" (W-99), the start deadline and
// what a reload does. "Recent rounds" (W-100), for a game that overlaps book
// rounds: the page's ended rounds the tab keeps evidence of, newest first, each
// its short id, its copy control, and its verify link; no amount. The popover is not a dialog
// (popover.ts).

import { withCount } from "./bar-messages.ts";
import {
  button,
  type Builder,
  type Child,
  externalLink,
  shortRoundId,
} from "./dom.ts";
import { glyph } from "./icons.ts";
import type { Messages } from "./messages.ts";
import { type LinkPlan, linkView } from "./operator-links.ts";
import { popover } from "./popover.ts";
import { copyControl } from "./round-id-view.ts";
import type {
  DelegationView,
  SeedView,
  SessionSummary,
} from "./view-options.ts";

/** What the menu shows. */
export type MenuShown = {
  readonly m: Messages;
  readonly links: LinkPlan;
  readonly summary: (() => SessionSummary) | undefined;
  readonly delegation?: DelegationView;
  readonly seed?: SeedView;
  /**
   * The page's ended rounds, newest first, with overlapping rounds (W-100):
   * each its round id and verify link (W-98's fragment), nothing else.
   */
  readonly recent?: () => readonly RecentRound[];
  /** Copies a round id (W-39's copy control on each row of the list). */
  readonly copy?: (text: string) => Promise<void>;
  /** The polite live region, which the copy control speaks through. */
  readonly announce?: (text: string) => void;
};

/** One row of the menu's list (W-100): no amount, no result. */
export type RecentRound = {
  readonly roundId: string;
  /** Without a verify page in the environment, none. */
  readonly verify?: string;
};

export type MenuView = {
  readonly element: HTMLElement;
  /** Shows the menu (or hides it, `undefined`) with the links it offers. */
  readonly show: (shown: MenuShown | undefined) => void;
};

const minutesText = (m: Messages, minutes: number): string =>
  minutes < 1 ? m["menu.underMinute"] : withCount(m["menu.minutes"], minutes);

const noop = (): void => {};

export const createMenuView = (el: Builder, doc: Document): MenuView => {
  let current: MenuShown | undefined;
  let signature = "";
  // The seed item's field and state line, updated in place, so the bar's
  // updates keep the focus and a value being typed (W-83).
  let seedNow: string | undefined;
  let showSeed: ((seed?: string) => void) | undefined;
  const menuButton = el("button", {
    type: "button",
    class: "se-menu-button",
    "aria-haspopup": "true",
    "data-focus-key": "menu",
  });
  menuButton.append(glyph(doc, "menu"));
  const content = (): readonly Child[] => {
    if (current === undefined) return [];
    const { m, links } = current;
    const summary = current.summary?.();
    return [
      summary !== undefined &&
        el("section", { class: "se-session" }, [
          el("h2", { class: "se-popover__title" }, [m["menu.session"]]),
          el("p", { class: "se-session__stats" }, [
            el("span", {}, [
              `${m["menu.time"]}: ${minutesText(m, summary.minutes)}`,
            ]),
            el("span", {}, [`${m["menu.rounds"]}: ${summary.rounds}`]),
          ]),
        ]),
      el("div", { class: "se-links" }, linkView(el, m, links)),
      current.delegation === undefined
        ? undefined
        : walletItem(current.delegation, m),
      current.seed !== undefined && seedItem(current.seed, m),
      current.recent !== undefined && recentItem(current.recent(), m),
      rulesItem(m),
    ];
  };
  /** The page's ended rounds (W-100): ids and verify links, no amount. */
  const recentItem = (
    rounds: readonly RecentRound[],
    m: Messages,
  ): HTMLElement =>
    el("section", { class: "se-recent" }, [
      el("h2", { class: "se-popover__title" }, [m["menu.recentRounds"]]),
      rounds.length === 0
        ? el("p", {}, [m["menu.recentNone"]])
        : el(
            "ul",
            { class: "se-recent__list" },
            rounds.map(({ roundId, verify }, index) => {
              const idText = el(
                "span",
                {
                  class: "se-recent__id",
                  id: `se-recent-${index}`,
                  title: roundId,
                },
                [shortRoundId(roundId)],
              );
              const link =
                verify === undefined
                  ? undefined
                  : externalLink(
                      el,
                      m,
                      verify,
                      "action.verify",
                      `recent-${index}`,
                    );
              link?.setAttribute("aria-describedby", `se-recent-${index}`);
              // RFC-011 section H: each row's id has its copy control.
              const { copy, announce } = current ?? {};
              const copied =
                copy === undefined
                  ? undefined
                  : copyControl(el, m, roundId, copy, announce ?? noop);
              if (copied !== undefined) {
                copied.dataset["focusKey"] = `recent-copy-${index}`;
              }
              copied?.setAttribute("aria-describedby", `se-recent-${index}`);
              return el("li", {}, [idText, copied, link]);
            }),
          ),
    ]);
  /** The round rules, reachable before the first bet (W-99). */
  const rulesItem = (m: Messages): HTMLElement =>
    el("section", { class: "se-rules" }, [
      el("h2", { class: "se-popover__title" }, [m["rules.title"]]),
      el("p", {}, [m["rules.start"]]),
      el("p", {}, [m["rules.reload"]]),
      el("p", {}, [m["rules.paying"]]),
    ]);
  /** "My seed" (W-83): the shell's `setPlayerSeed`, never a value logged. */
  const seedItem = (view: SeedView, m: Messages): HTMLElement => {
    const input = el("input", {
      id: "se-seed",
      autocomplete: "off",
      autocapitalize: "none",
      autocorrect: "off",
      enterkeyhint: "done",
      spellcheck: "false",
      "aria-describedby": "se-seed-hint se-seed-note",
      "data-focus-key": "seed",
    });
    const note = el("p", { id: "se-seed-note", role: "status" });
    showSeed = (seed): void => {
      seedNow = seed;
      input.value = seed ?? "";
      input.removeAttribute("aria-invalid");
      note.textContent = m[seed === undefined ? "seed.off" : "seed.on"];
    };
    showSeed(view.pending());
    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
      const state =
        input.value === (seedNow ?? "")
          ? m[seedNow === undefined ? "seed.off" : "seed.on"]
          : m["seed.unsaved"];
      if (note.textContent !== state) note.textContent = state;
    });
    const form = el("form", { class: "se-seed" }, [
      el("label", { for: "se-seed" }, [m["seed.label"]]),
      el("p", { id: "se-seed-hint" }, [m["seed.hint"]]),
      input,
      note,
      el("div", { class: "se-seed__actions" }, [
        el(
          "button",
          {
            type: "submit",
            class: "se-button se-button--primary",
            "data-focus-key": "seed-set",
          },
          [m["seed.set"]],
        ),
        button(el, m["seed.clear"], "seed-clear", () => {
          view.set(undefined);
          showSeed?.();
        }),
      ]),
    ]);
    form.addEventListener("submit", event => {
      event.preventDefault();
      // 1 to 64 bytes of text, as typed: the shell decides (W-83).
      const seed = input.value;
      if (view.set(seed)) {
        showSeed?.(seed);
        return;
      }
      input.setAttribute("aria-invalid", "true");
      note.textContent = m["seed.invalid"];
      input.focus();
    });
    return form;
  };
  /** The delegation's item, by W-64's conditions as they hold now. */
  const walletItem = (view: DelegationView, m: Messages): Child => {
    const entry = view.entry();
    switch (entry.kind) {
      case "link": {
        const link = button(el, m["delegation.link"], "wallet-link", () => {
          pop.close();
          view.link();
        });
        link.classList.add("se-wallet-link");
        return link;
      }
      case "signing": {
        return button(el, m["delegation.signingOpen"], "wallet-open", () => {
          view.focusWindow();
        });
      }
      case "linked": {
        return el("p", { class: "se-wallet" }, [
          m["delegation.linkedLine"],
          " ",
          el("span", { class: "se-wallet__address" }, [entry.wallet]),
        ]);
      }
      default: {
        return undefined;
      }
    }
  };
  const pop = popover(el, doc, {
    className: "se-menu",
    button: menuButton,
    content,
    prefill: true,
  });
  // The menu is the player's next action: a failure's alert goes (W-69).
  menuButton.addEventListener("click", () => {
    current?.delegation?.dismiss();
  });
  return Object.freeze({
    element: pop.element,
    show: (shown): void => {
      pop.element.hidden = shown === undefined;
      current = shown;
      if (shown === undefined) {
        pop.close();
        return;
      }
      menuButton.setAttribute("aria-label", shown.m["menu.open"]);
      const next = JSON.stringify([
        shown.links,
        shown.delegation?.key ?? null,
        shown.seed !== undefined,
        shown.recent?.() ?? null,
      ]);
      if (next !== signature) {
        signature = next;
        pop.refresh();
      }
      // A signed start consumed the seed: the field reads empty again.
      const seed = shown.seed?.pending();
      if (shown.seed !== undefined && seed !== seedNow) showSeed?.(seed);
    },
  });
};
