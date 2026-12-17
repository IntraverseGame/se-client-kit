// Four behaviours of the bar's slots (W-57, RFC-005): a slot whose text
// overflows takes a tab stop while it does, and Space starts a round while the
// focus is on the bar itself (Q5), never on one of its controls, a field, or
// the game frame, and never cashes out; the status region's label; and, while
// a game is granted the HUD (W-108), the bar's own controls hidden and inert
// and the bar taking no focus, so no key reaches them.

/**
 * A slot whose text does not fit scrolls inside the bar and is reachable by
 * keyboard while it overflows (W-57): `tabindex="0"` then, none otherwise. The
 * status slot and the alert line's own box are such slots. Checked on every
 * update and on every size change of the bar (height-observer.ts), since a
 * width, zoom, or text-size change can make it overflow with no state change.
 */
export const markOverflow = (slot: Element): void => {
  if (
    slot.scrollHeight > slot.clientHeight ||
    slot.scrollWidth > slot.clientWidth
  ) {
    slot.setAttribute("tabindex", "0");
  } else {
    slot.removeAttribute("tabindex");
  }
};

/**
 * Space starts a round while the focus is on the bar itself (Q5); answers how
 * the bar is granted (`grantBar`).
 */
export const barKeys = (
  bar: HTMLElement,
): ((hidden: readonly HTMLElement[], granted: boolean) => void) => {
  bar.addEventListener("keydown", event => {
    if (event.target !== bar || event.key !== " " || event.repeat) return;
    const start = bar.querySelector<HTMLButtonElement>(
      'button.se-start[data-focus-key="start"]',
    );
    if (
      start === null ||
      start.disabled ||
      start.getAttribute("aria-disabled") === "true" ||
      start.closest("[inert]") !== null
    ) {
      return;
    }
    event.preventDefault();
    start.click();
  });
  return (hidden, granted) => {
    grantBar(bar, hidden, granted);
  };
};

/**
 * A granted game's bar (W-108): the slots it hides (the balance, the bet, the
 * start) are inert, and the bar itself takes no focus, so a press on the chip
 * or the glass beside it leaves the focus where it was and Space starts
 * nothing. A bar that held the focus gives it up.
 */
const grantBar = (
  bar: HTMLElement,
  hidden: readonly HTMLElement[],
  granted: boolean,
): void => {
  for (const slot of hidden) slot.toggleAttribute("inert", granted);
  if (!granted) {
    bar.setAttribute("tabindex", "-1");
    return;
  }
  bar.removeAttribute("tabindex");
  if (bar.ownerDocument.activeElement === bar) bar.blur();
};

/**
 * The status heading the status region is labelled by, with the note line as
 * its description (W-57); none while the status slot is hidden (a granted
 * game's status that is not a toast, W-108).
 */
export const labelStatus = (
  status: HTMLElement,
  note: HTMLElement,
  ids: { readonly heading: string; readonly note: string },
  shown: boolean,
): HTMLElement | undefined => {
  const heading = shown
    ? (status.querySelector<HTMLElement>(`#${ids.heading}`) ?? undefined)
    : undefined;
  if (heading === undefined) {
    status.removeAttribute("aria-labelledby");
    return undefined;
  }
  status.setAttribute("aria-labelledby", ids.heading);
  const described = heading.getAttribute("aria-describedby");
  if (
    note.hasChildNodes() &&
    described?.split(" ").includes(ids.note) !== true
  ) {
    heading.setAttribute(
      "aria-describedby",
      described === null ? ids.note : `${described} ${ids.note}`,
    );
  }
  return heading;
};
