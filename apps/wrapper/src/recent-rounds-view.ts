// The menu's "Recent rounds" (W-100, RFC-011 section H), for a game that
// overlaps book rounds: the page's ended rounds the tab keeps evidence of,
// newest first, each its short id, its copy control, and its verify link; no
// amount. An accordion, closed whenever the menu opens, so a long list takes
// one row of the menu, not its room: the row shows the title and the count, and
// the list scrolls within a bounded height (styles.css). A native `details`:
// the keyboard and the assistive technology's state come with it.

import { type Builder, externalLink, shortRoundId } from "./dom.ts";
import type { Messages } from "./messages.ts";
import { copyControl } from "./round-id-view.ts";

/** One row of the menu's list (W-100): no amount, no result. */
export type RecentRound = {
  readonly roundId: string;
  /** Without a verify page in the environment, none. */
  readonly verify?: string;
};

export type RecentRoundsView = {
  /** The section for `rounds`, open as the player left it (W-100). */
  readonly item: (
    rounds: readonly RecentRound[],
    m: Messages,
    /** Copies a round id (W-39's copy control on each row of the list). */
    copy: ((text: string) => Promise<void>) | undefined,
    /** The polite live region, which the copy control speaks through. */
    announce: ((text: string) => void) | undefined,
  ) => HTMLElement;
  /** The menu is about to open: the section starts closed. */
  readonly close: () => void;
};

const noop = (): void => {};

export const createRecentRounds = (el: Builder): RecentRoundsView => {
  // Whether the section is open: kept while the menu is built again (a round
  // ends while it is open), forgotten when the menu opens.
  let open = false;

  const row = (
    { roundId, verify }: RecentRound,
    index: number,
    m: Messages,
    copy: ((text: string) => Promise<void>) | undefined,
    announce: ((text: string) => void) | undefined,
  ): HTMLElement => {
    const id = `se-recent-${String(index)}`;
    const idText = el("span", { class: "se-recent__id", id, title: roundId }, [
      shortRoundId(roundId),
    ]);
    const link =
      verify === undefined
        ? undefined
        : externalLink(el, m, verify, "action.verify", `recent-${index}`);
    link?.setAttribute("aria-describedby", id);
    // RFC-011 section H: each row's id has its copy control.
    const copied =
      copy === undefined
        ? undefined
        : copyControl(el, m, roundId, copy, announce ?? noop);
    if (copied !== undefined) {
      copied.dataset["focusKey"] = `recent-copy-${index}`;
      copied.setAttribute("aria-describedby", id);
    }
    return el("li", {}, [idText, copied, link]);
  };

  return Object.freeze({
    item: (rounds, m, copy, announce): HTMLElement => {
      const details = el("details", { class: "se-recent" }, [
        el(
          "summary",
          { class: "se-recent__summary", "data-focus-key": "recent-toggle" },
          [
            el("span", { class: "se-recent__title" }, [m["menu.recentRounds"]]),
            rounds.length > 0 &&
              el("span", { class: "se-recent__count" }, [
                String(rounds.length),
              ]),
          ],
        ),
        rounds.length === 0
          ? el("p", { class: "se-recent__none" }, [m["menu.recentNone"]])
          : el(
              "ul",
              { class: "se-recent__list" },
              rounds.map((round, index) =>
                row(round, index, m, copy, announce),
              ),
            ),
      ]);
      details.open = open;
      details.addEventListener("toggle", () => {
        open = details.open;
      });
      return details;
    },
    close: (): void => {
      open = false;
    },
  });
};
