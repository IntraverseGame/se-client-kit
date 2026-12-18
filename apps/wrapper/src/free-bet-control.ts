// The free-bet switch (W-74), beside the bet stepper: a switch labelled "Free
// bet" (and, while on, "Free bet · n left" with `n` the chosen grant's
// `usesRemaining`), and, with two or more usable grants, a small select to
// choose one. It is a native button and a native select, both as tall as the
// bar's other controls (2.75rem), operable by keyboard, disabled while a start
// is in flight or a run of autoplay goes, as the stepper is. While on, the
// stepper gives way to the grant's stake (`fixedBet`), which is its
// `formatted` as served, never an amount the Wrapper computed (W-34).

import { withCount } from "./bar-messages.ts";
import type { Builder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import { amountNodes, amountText } from "./round-amounts.ts";
import type { FreeBetView } from "./view-options.ts";

/**
 * The bet while the switch is on: the chosen grant's stake, in the stepper's
 * place.
 */
export const fixedBet = (
  el: Builder,
  m: Messages,
  free: FreeBetView,
): HTMLElement =>
  el("div", { class: "se-bet se-bet--free" }, [
    el("p", { class: "se-field" }, [
      el("span", { class: "se-field__label" }, [m["label.bet"]]),
      " ",
      el(
        "span",
        { class: "se-field__value" },
        amountNodes(el, free.chosen.stake),
      ),
    ]),
  ]);

/** The switch, and the select when there are two or more grants. */
export const freeBetControl = (
  el: Builder,
  m: Messages,
  free: FreeBetView,
  busy: boolean,
): HTMLElement => {
  const label = free.on
    ? withCount(m["freeBet.status"], free.chosen.usesRemaining)
    : m["freeBet.label"];
  const toggle = el(
    "button",
    {
      type: "button",
      role: "switch",
      class: "se-freebet__switch",
      "aria-checked": String(free.on),
      "data-focus-key": "free-bet",
    },
    [
      el("span", { class: "se-switch-track", "aria-hidden": "true" }, [
        el("i", { class: "se-switch-thumb" }),
      ]),
      el("span", {}, [label]),
    ],
  );
  toggle.disabled = busy;
  toggle.addEventListener("click", () => {
    free.toggle(!free.on);
  });
  if (free.grants.length < 2) {
    return el("div", { class: "se-freebet" }, [toggle]);
  }
  const select = el(
    "select",
    {
      class: "se-freebet__select",
      "aria-label": m["freeBet.choose"],
      "data-focus-key": "free-bet-grant",
    },
    free.grants.map(grant =>
      el("option", { value: grant.grantId }, [
        `${amountText(grant.stake)} · ${withCount(m["freeBet.left"], grant.usesRemaining)}`,
      ]),
    ),
  );
  select.value = free.chosen.grantId;
  select.disabled = busy;
  select.addEventListener("change", () => {
    free.choose(select.value);
  });
  return el("div", { class: "se-freebet" }, [toggle, select]);
};
