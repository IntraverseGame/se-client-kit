// The round id with its copy control and the verify link (W-39): in the round
// receipt's popover once a round has ended (W-40; decided by the human,
// 2026-11-13), and in the round line of a state on the cover that gives them
// (out of sync, a failed check).

import {
  button,
  type Builder,
  type Child,
  externalLink,
  roundIdField,
  shortRoundId,
} from "./dom.ts";
import { glyph, type GlyphName } from "./icons.ts";
import type { Messages } from "./messages.ts";
import { downloadEvidence, verifyUrlFor } from "./verify-link.ts";
import type { ViewOptions } from "./view-options.ts";

export { shortRoundId };

/** A secondary control, as light as the verify link beside it. */
const quiet = (control: HTMLButtonElement): HTMLButtonElement => {
  control.classList.add("se-button--quiet");
  return control;
};

/** `control` led by a glyph; its text stays its name. */
const withGlyph = <T extends HTMLElement>(control: T, name: GlyphName): T => {
  control.prepend(glyph(control.ownerDocument, name));
  return control;
};

/**
 * The copy control (W-39). It says what happened in its own label, a shape and
 * words, never colour alone: "Round ID copied" with a check, or "Round ID not
 * copied" with a warning, where the full id stays shown to copy by hand; and
 * the live region says it too. The label stays until the view is rebuilt.
 */
export const copyControl = (
  el: Builder,
  m: Messages,
  roundId: string,
  copy: (text: string) => Promise<void>,
  announce: (text: string) => void,
): HTMLButtonElement => {
  const control = quiet(
    withGlyph(
      button(el, m["action.copyRoundId"], "copy-round-id", () => {
        copy(roundId).then(
          () => {
            show("yes", "check", m["notice.copied"]);
            return null;
          },
          () => {
            show("no", "warning", m["notice.notCopied"]);
            return null;
          },
        );
      }),
      "copy",
    ),
  );
  const show = (copied: string, name: GlyphName, text: string): void => {
    control.dataset["copied"] = copied;
    control.replaceChildren(glyph(control.ownerDocument, name), text);
    announce(text);
  };
  control.classList.add("se-copy");
  return control;
};

/** The copy control and the verify link of a round (W-39). */
export const roundActions = (
  el: Builder,
  m: Messages,
  roundId: string,
  options: ViewOptions,
  announce: (text: string) => void,
): HTMLElement => {
  const copy = options.intents.copyText;
  const fragment = options.evidence?.fragment(roundId);
  const save: HTMLButtonElement | undefined =
    fragment === undefined
      ? undefined
      : quiet(
          withGlyph(
            button(
              el,
              m["action.downloadEvidence"],
              "download-evidence",
              () => {
                if (save !== undefined) {
                  downloadEvidence(save.ownerDocument, roundId, fragment);
                }
              },
            ),
            "download",
          ),
        );
  return el("div", { class: "se-actions" }, [
    options.verifyBaseUrl !== undefined &&
      withGlyph(
        externalLink(
          el,
          m,
          verifyUrlFor(options.verifyBaseUrl, roundId, fragment),
          "action.verify",
          "verify",
        ),
        "shield-ok",
      ),
    copy !== undefined && copyControl(el, m, roundId, copy, announce),
    save,
  ]);
};

/** The round id shortened, the verify link, and its copy control (W-39). */
export const roundIdAndVerify = (
  el: Builder,
  m: Messages,
  roundId: string,
  options: ViewOptions,
  announce: (text: string) => void,
): Child[] => [
  roundIdField(el, m["label.roundId"], roundId),
  roundActions(el, m, roundId, options, announce),
];

/**
 * The round receipt's foot, once the round has ended (W-39, decided by the
 * human, 2026-11-13): the full round id (monospace, selectable), the verify
 * link first (the receipt's main action), then its copy control.
 */
export const receiptFoot = (
  el: Builder,
  m: Messages,
  roundId: string,
  options: ViewOptions,
  announce: (text: string) => void,
): HTMLElement =>
  el("div", { class: "se-popover__foot" }, [
    el("p", { class: "se-field se-receipt__round" }, [
      el("span", { class: "se-field__label" }, [m["label.roundId"]]),
      el("code", { class: "se-receipt__id" }, [roundId]),
    ]),
    roundActions(el, m, roundId, options, announce),
  ]);
