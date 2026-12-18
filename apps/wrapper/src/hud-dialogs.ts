// The Wrapper's dialogs over a granted game's frame (W-106, W-111): the
// confirm of a raised stake here, and the autoplay dialog a game's `autoplay`
// request opens (hud-autoplay-dialog.ts). Each is an HTML `<dialog>` opened
// with `showModal()`, so the
// rest of the page, the game's frame included, is inert while it is open; its
// buttons are the Wrapper's own presses (the activation they make is consumed,
// never lent to the game). Focus starts on Cancel, and the button that goes on
// (Confirm, Start) ignores a press whose `pointerdown` (or key) began less than
// 1 s after the dialog opened or after the last press inside it; a lone
// `click`, which a screen reader sends with no `pointerdown` or key before it,
// is measured the same way, at the click. Where the browser can tell (S9,
// visibility-watch.ts), a press counts only while that button is seen
// uncovered and untransformed; one refused for that alone shows a line above
// the buttons saying the page covers it (`covered`). Escape, a
// press outside it (on its backdrop), and `close()` end it as a cancel. Amounts
// are `formatted` text and base-unit strings; never a JavaScript `number`.

import { button, elementBuilder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { Timers } from "./timers.ts";
import { type VisibilityWatch, visibilityWatch } from "./visibility-watch.ts";

/** The pause a press needs before it counts (W-106, W-111). */
export const PRESS_GUARD_MS = 1000;

/** How long the confirm of a raised stake waits for an answer (W-106). */
export const CONFIRM_TIMEOUT_MS = 30_000;

/** A modal dialog that settles once, with `cancel` on any close. */
export type Modal<Result> = {
  readonly element: HTMLDialogElement;
  readonly isOpen: () => boolean;
  /** Closes it as a cancel; nothing when it is closed. */
  readonly close: () => void;
  /**
   * Opens it with `build`'s content: `go` settles it with a result. Answers
   * `cancel` when it closes otherwise. `covered` is the line a press refused
   * only because the button is not seen shows (S9).
   */
  readonly open: (
    build: (go: (result: Result) => void, guarded: () => boolean) => Node[],
    cancel: Result,
    focus: () => HTMLElement,
    language: string,
    covered: string,
  ) => Promise<Result>;
};

/** The attribute that marks the button a press guard holds (S9's target). */
export const GUARDED = "data-guarded";

export const createModal = <Result>(
  doc: Document,
  timers: Timers,
  className: string,
  labelledBy: string,
  // The page's IntersectionObserver v2, where the browser has one.
  watch = visibilityWatch(doc.defaultView ?? {}),
): Modal<Result> => {
  const el = elementBuilder(doc);
  const dialog = el("dialog", {
    class: `se-dialog ${className}`,
    "aria-labelledby": labelledBy,
  });
  let settle: ((result: Result) => void) | undefined;
  let cancelled: Result | undefined;
  // When the last press inside began, whether the current one counts, and
  // whether a `pointerdown` or key began the click to come.
  let lastPress = 0;
  let counts = false;
  let pressed = false;
  // The guarded button seen uncovered (S9); always, with no watch.
  let visible = true;
  let unwatch: (() => void) | undefined;
  // Shows the open dialog's `covered` line, above its buttons.
  let showCovered: (() => void) | undefined;
  const press = (): void => {
    const at = timers.now();
    counts = at - lastPress >= PRESS_GUARD_MS;
    lastPress = at;
    pressed = true;
  };
  const guarded = (): boolean => {
    if (!pressed) press();
    // Refused for being unseen alone: the page covers it (S9).
    if (counts && !visible) showCovered?.();
    return counts && visible;
  };
  dialog.addEventListener("pointerdown", press, true);
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      finish(cancelled);
      return;
    }
    press();
  });
  // The backdrop is the dialog element itself: a press there is outside it.
  dialog.addEventListener("click", event => {
    // After the button's own handler: the next click needs its own press.
    pressed = false;
    if (event.target === dialog) finish(cancelled);
  });
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    finish(cancelled);
  });
  const finish = (result: Result | undefined): void => {
    const done = settle;
    settle = undefined;
    unwatch?.();
    unwatch = undefined;
    if (dialog.open) dialog.close();
    if (done !== undefined && result !== undefined) done(result);
  };
  return {
    element: dialog,
    isOpen: () => settle !== undefined,
    close: () => {
      finish(cancelled);
    },
    open: (build, cancel, focus, language, covered) => {
      finish(cancelled);
      // The project's `lib` predates `Promise.withResolvers`.
      const promise = new Promise<Result>(resolve => {
        settle = resolve;
      });
      cancelled = cancel;
      lastPress = timers.now();
      counts = false;
      pressed = false;
      dialog.setAttribute("lang", language);
      dialog.replaceChildren(...build(finish, guarded));
      const target = dialog.querySelector(`[${GUARDED}]`);
      if (watch !== undefined && target !== null) {
        // Unseen until the observer says otherwise (fail closed).
        visible = false;
        unwatch = watch(target, seen => {
          visible = seen;
        });
        const line = el("p", { class: "se-raise__detail", role: "status" }, [
          covered,
        ]);
        showCovered = () => {
          target.parentElement?.before(line);
        };
      }
      dialog.showModal();
      focus().focus();
      return promise;
    },
  };
};

/**
 * What the confirm asks (W-106, S3, S5): to bet a raised stake, with the
 * player's last bet beside it, or, after many starts with no press of the
 * player on this page, whether to keep playing at the stake.
 */
export type ConfirmQuestion =
  | {
      readonly kind: "raise";
      /** The raised stake's `formatted`. */
      readonly stake: string;
      /** The last bet's `formatted` (W-106's baseline). */
      readonly last?: string;
    }
  | { readonly kind: "keep"; readonly stake: string };

export type RaiseConfirm = {
  readonly element: HTMLDialogElement;
  readonly isOpen: () => boolean;
  /** Closes it as Cancel (the frame turned inert for another reason). */
  readonly close: () => void;
  /** Asks the player `question`: `true` on Confirm or "Keep playing". */
  readonly ask: (
    m: Messages,
    language: string,
    question: ConfirmQuestion,
  ) => Promise<boolean>;
};

const CONFIRM_HEADING_ID = "se-raise-heading";

/**
 * W-106's confirm of a raised stake ("Bet" and the stake, Confirm or Cancel)
 * and S3's "Keep playing at X?" (Stop or "Keep playing"): one modal, the same
 * press guard, the 30 s close, the focus on the button that stops.
 */
export const createRaiseConfirm = (
  doc: Document,
  timers: Timers,
  watch?: VisibilityWatch,
): RaiseConfirm => {
  const el = elementBuilder(doc);
  const modal = createModal<boolean>(
    doc,
    timers,
    "se-raise",
    CONFIRM_HEADING_ID,
    watch,
  );
  return {
    element: modal.element,
    isOpen: modal.isOpen,
    close: modal.close,
    ask: (m, language, question) => {
      let cancel: HTMLElement | undefined;
      const keep = question.kind === "keep";
      // No answer in 30 s is a cancel (W-106).
      const timeout = timers.setTimeout(modal.close, CONFIRM_TIMEOUT_MS);
      return modal
        .open(
          (go, guarded) => {
            cancel = button(
              el,
              m[keep ? "hud.keepStop" : "hud.cancel"],
              "raise-cancel",
              () => {
                go(false);
              },
            );
            const confirm = button(
              el,
              m[keep ? "hud.keepGo" : "hud.confirm"],
              "raise-confirm",
              () => {
                if (guarded()) go(true);
              },
            );
            confirm.classList.add("se-button--primary");
            confirm.setAttribute(GUARDED, "");
            return [
              el("h2", { id: CONFIRM_HEADING_ID, class: "se-raise__heading" }, [
                el("span", { class: "se-raise__label" }, [
                  m[keep ? "hud.keepHeading" : "hud.confirmHeading"],
                ]),
                " ",
                el("span", { class: "se-raise__amount" }, [
                  keep ? `${question.stake}?` : question.stake,
                ]),
              ]),
              el("p", { class: "se-raise__detail" }, [
                m[keep ? "hud.keepDetail" : "hud.confirmDetail"],
              ]),
              // The player's last bet, once there is one (S5).
              ...(question.kind === "raise" && question.last !== undefined
                ? [
                    el("p", { class: "se-raise__detail" }, [
                      `${m["hud.lastBet"]} ${question.last}`,
                    ]),
                  ]
                : []),
              el(
                "div",
                { class: "se-dialog__actions se-dialog__actions--fill" },
                [cancel, confirm],
              ),
            ];
          },
          false,
          () => cancel ?? modal.element,
          language,
          m["hud.covered"],
        )
        .finally(() => {
          timers.clearTimeout(timeout);
        });
    },
  };
};
