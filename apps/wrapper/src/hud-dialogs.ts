// The Wrapper's dialogs over a granted game's frame (W-106, W-111): the
// confirm of a raised stake here, and the autoplay dialog a game's `autoplay`
// request opens (hud-autoplay-dialog.ts). Each is an HTML `<dialog>` opened
// with `showModal()`, so the
// rest of the page, the game's frame included, is inert while it is open; its
// buttons are the Wrapper's own presses (the activation they make is consumed,
// never lent to the game). Focus starts on Cancel, and the button that goes on
// (Confirm, Start) ignores a press whose `pointerdown` (or key) began less than
// 1 s after the dialog opened or after the last press inside it. Escape, a
// press outside it (on its backdrop), and `close()` end it as a cancel. Amounts
// are `formatted` text and base-unit strings; never a JavaScript `number`.

import { button, elementBuilder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { Timers } from "./timers.ts";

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
   * `cancel` when it closes otherwise.
   */
  readonly open: (
    build: (go: (result: Result) => void, guarded: () => boolean) => Node[],
    cancel: Result,
    focus: () => HTMLElement,
    language: string,
  ) => Promise<Result>;
};

export const createModal = <Result>(
  doc: Document,
  timers: Timers,
  className: string,
  labelledBy: string,
): Modal<Result> => {
  const el = elementBuilder(doc);
  const dialog = el("dialog", {
    class: `se-dialog ${className}`,
    "aria-labelledby": labelledBy,
  });
  let settle: ((result: Result) => void) | undefined;
  let cancelled: Result | undefined;
  // When the last press inside began, and whether the current one counts.
  let lastPress = 0;
  let counts = false;
  const press = (): void => {
    const at = timers.now();
    counts = at - lastPress >= PRESS_GUARD_MS;
    lastPress = at;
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
    if (event.target === dialog) finish(cancelled);
  });
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    finish(cancelled);
  });
  const finish = (result: Result | undefined): void => {
    const done = settle;
    settle = undefined;
    if (dialog.open) dialog.close();
    if (done !== undefined && result !== undefined) done(result);
  };
  return {
    element: dialog,
    isOpen: () => settle !== undefined,
    close: () => {
      finish(cancelled);
    },
    open: (build, cancel, focus, language) => {
      finish(cancelled);
      // The project's `lib` predates `Promise.withResolvers`.
      const promise = new Promise<Result>(resolve => {
        settle = resolve;
      });
      cancelled = cancel;
      lastPress = timers.now();
      counts = false;
      dialog.setAttribute("lang", language);
      dialog.replaceChildren(...build(finish, () => counts));
      dialog.showModal();
      focus().focus();
      return promise;
    },
  };
};

export type RaiseConfirm = {
  readonly element: HTMLDialogElement;
  readonly isOpen: () => boolean;
  /** Closes it as Cancel (the frame turned inert for another reason). */
  readonly close: () => void;
  /** Asks the player to confirm `stake` (its `formatted`): `true` on Confirm. */
  readonly ask: (
    m: Messages,
    language: string,
    stake: string,
  ) => Promise<boolean>;
};

const CONFIRM_HEADING_ID = "se-raise-heading";

/** W-106's confirm of a raised stake: "Bet" and the stake, Confirm or Cancel. */
export const createRaiseConfirm = (
  doc: Document,
  timers: Timers,
): RaiseConfirm => {
  const el = elementBuilder(doc);
  const modal = createModal<boolean>(
    doc,
    timers,
    "se-raise",
    CONFIRM_HEADING_ID,
  );
  return {
    element: modal.element,
    isOpen: modal.isOpen,
    close: modal.close,
    ask: (m, language, stake) => {
      let cancel: HTMLElement | undefined;
      // No answer in 30 s is a cancel (W-106).
      const timeout = timers.setTimeout(modal.close, CONFIRM_TIMEOUT_MS);
      return modal
        .open(
          (go, guarded) => {
            cancel = button(el, m["hud.cancel"], "raise-cancel", () => {
              go(false);
            });
            const confirm = button(
              el,
              m["hud.confirm"],
              "raise-confirm",
              () => {
                if (guarded()) go(true);
              },
            );
            confirm.classList.add("se-button--primary");
            return [
              el("h2", { id: CONFIRM_HEADING_ID, class: "se-raise__heading" }, [
                el("span", { class: "se-raise__label" }, [
                  m["hud.confirmHeading"],
                ]),
                " ",
                el("span", { class: "se-raise__amount" }, [stake]),
              ]),
              el("p", { class: "se-raise__detail" }, [m["hud.confirmDetail"]]),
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
        )
        .finally(() => {
          timers.clearTimeout(timeout);
        });
    },
  };
};
