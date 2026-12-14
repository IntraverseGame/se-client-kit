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
 * `control` as its glyph and its words, the words in a span: a narrow round
 * line shows the glyph alone and keeps the words as its name (W-40a).
 */
const glyphAndWords = <T extends HTMLElement>(
  el: Builder,
  control: T,
  name: GlyphName,
  words: string,
): T => {
  control.replaceChildren(
    glyph(control.ownerDocument, name),
    el("span", { class: "se-control__text" }, [words]),
  );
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
  );
  const show = (copied: string, name: GlyphName, text: string): void => {
    control.dataset["copied"] = copied;
    glyphAndWords(el, control, name, text);
    announce(text);
  };
  control.classList.add("se-copy");
  return glyphAndWords(el, control, "copy", m["action.copyRoundId"]);
};

/**
 * The verify link, the copy control, and the download of a round (W-39), in the
 * order they show: the receipt's foot leads with the verify link, its main
 * action; a round line with the copy control, beside the id (W-40a), so the tab
 * order follows the line.
 */
export const roundActions = (
  el: Builder,
  m: Messages,
  roundId: string,
  options: ViewOptions,
  announce: (text: string) => void,
  lead: "verify" | "copy",
): HTMLElement => {
  const copy = options.intents.copyText;
  const fragment = options.evidence?.fragment(roundId);
  const save: HTMLButtonElement | undefined =
    fragment === undefined
      ? undefined
      : quiet(
          glyphAndWords(
            el,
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
            m["action.downloadEvidence"],
          ),
        );
  const verify =
    options.verifyBaseUrl !== undefined &&
    withGlyph(
      externalLink(
        el,
        m,
        verifyUrlFor(options.verifyBaseUrl, roundId, fragment),
        "action.verify",
        "verify",
        "action.verifyShort",
      ),
      "shield-ok",
    );
  const copyButton =
    copy !== undefined && copyControl(el, m, roundId, copy, announce);
  return el(
    "div",
    { class: "se-actions" },
    lead === "verify" ? [verify, copyButton, save] : [copyButton, verify, save],
  );
};

/**
 * The round id shortened, its copy control, the verify link, and the download,
 * in the order they show (W-39, W-40a).
 */
export const roundIdAndVerify = (
  el: Builder,
  m: Messages,
  roundId: string,
  options: ViewOptions,
  announce: (text: string) => void,
): Child[] => [
  roundIdField(el, m["label.roundId"], roundId),
  roundActions(el, m, roundId, options, announce, "copy"),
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
    roundActions(el, m, roundId, options, announce, "verify"),
  ]);
