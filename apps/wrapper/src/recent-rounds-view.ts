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

/** The focus key of the section's summary, where a row's focus falls back. */
const TOGGLE_KEY = "recent-toggle";

export const createRecentRounds = (el: Builder): RecentRoundsView => {
  // Whether the section is open: kept while the menu is built again (a round
  // ends while it is open), forgotten when the menu opens.
  let open = false;
  // The section on show: its own `open` flips at the click, before its
  // `toggle` event is queued, so a rebuild in between reads the flag, and the
  // late event of a row that was replaced writes nothing.
  let shown: HTMLDetailsElement | undefined;

  // Each row's ids and focus keys are the round's own, not its place in the
  // list: a round that ends shifts every place, and a rebuild puts the focus
  // back by key, so it must find the same round's control (W-100). A round id
  // is a UUID; the token keeps any other text safe as an id and in a key.
  const row = (
    { roundId, verify }: RecentRound,
    m: Messages,
    copy: ((text: string) => Promise<void>) | undefined,
    announce: ((text: string) => void) | undefined,
  ): HTMLElement => {
    const token = roundId.replaceAll(/[^\w-]/gu, "_");
    const id = `se-recent-${token}`;
    const idText = el("span", { class: "se-recent__id", id, title: roundId }, [
      shortRoundId(roundId),
    ]);
    const link =
      verify === undefined
        ? undefined
        : externalLink(el, m, verify, "action.verify", `recent-${token}`);
    link?.setAttribute("aria-describedby", id);
    // A round can leave the list (it holds the ten latest) while the player is
    // on its control: the focus then goes to the section's own summary.
    if (link !== undefined) link.dataset["focusFallback"] = TOGGLE_KEY;
    // RFC-011 section H: each row's id has its copy control.
    const copied =
      copy === undefined
        ? undefined
        : copyControl(el, m, roundId, copy, announce ?? noop);
    if (copied !== undefined) {
      copied.dataset["focusKey"] = `recent-copy-${token}`;
      copied.dataset["focusFallback"] = TOGGLE_KEY;
      copied.setAttribute("aria-describedby", id);
    }
    return el("li", {}, [idText, copied, link]);
  };

  return Object.freeze({
    item: (rounds, m, copy, announce): HTMLElement => {
      if (shown !== undefined) open = shown.open;
      const details = el("details", { class: "se-recent" }, [
        el(
          "summary",
          { class: "se-recent__summary", "data-focus-key": TOGGLE_KEY },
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
              rounds.map(round => row(round, m, copy, announce)),
            ),
      ]);
      details.open = open;
      details.addEventListener("toggle", () => {
        if (shown === details) open = details.open;
      });
      shown = details;
      return details;
    },
    close: (): void => {
      open = false;
      shown = undefined;
    },
  });
};
