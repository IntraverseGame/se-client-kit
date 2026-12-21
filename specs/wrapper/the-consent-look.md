# The consent look (W-91 to W-96)

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

The dialog's two controls are in the order "Not now", then "Open the signing
window", so "Not now" is first in the tab order. This section styles the consent
dialog (W-65) and the menu's wallet entry (W-64) of
[The wallet delegation](./the-wallet-delegation.md), and adds no state, control,
request, or text.The signing page's half is
[The look](../signing-page/the-look.md).

**Not part of this section:** the delegation's outcomes and alerts in the
control bar ("Wallet linked", a failed attempt, a refused start and its
controls; W-69, W-71), the menu's popover and its other items, and the bar
itself. They belong to the control bar's look.

## Requirements

### The dialog's surface (W-91)

- **W-91.** The dialog stays the one native modal `<dialog>`, centered, in the
  one dark theme, on a **solid** surface with no translucency of its own and no
  backdrop blur. It is at most 32.5 rem wide with 1 rem free on each side, no
  taller than the viewport less 2 rem, and scrolls inside itself; padded 1.5
  rem, with a 0.875 rem radius (`--ds-radius-xl`) and a 0.75 rem gap between its
  blocks. Its colors are its own, so no popover and no scrim of the overlay
  changes:

  | Role                  | Value                          |
  | --------------------- | ------------------------------ |
  | the dialog's surface  | `#222831`                      |
  | the backdrop          | `#080a0db8`                    |
  | the shadow            | `0 1.875rem 3.75rem #00000080` |
  | the notice's block    | `--se-page`, edged `--se-line` |
  | text; secondary text  | `--se-fg`; `--se-muted`        |
  | the pending mark      | `#f5c77f` on `#2b2418`         |
  | the confirm; its text | `--se-fg` (paper); `--se-page` |
  | the confirm, hovered  | `#d5dae1`                      |
  | "Not now"'s edge      | `--se-muted`                   |

  Every text pair reaches 4.5:1 (W-47): on the surface, `--se-fg` 13.8:1 and
  `--se-muted` 5.8:1; the mark 9.8:1. Amber is the only problem color; none is
  red.

### The dialog's content (W-92)

- **W-92.** W-65's texts, in its order and elements, in the Wrapper's face
  (W-57). At the 16 px root: body line height 1.45; the heading 20/1.3, weight
  650; the first paragraph 15; the next three 14, `--se-fg`, each with a
  decorative "•" that is part of neither its text nor what a screen reader
  reads; the notice's label 13, `--se-muted`.
  - The two controls are 2.75 rem tall, 0.5 rem radius, 15, weight 600, at the
    right, and wrap when narrow. "Not now" comes first and "Open the signing
    window" last, in the DOM too, so the tab order matches what is seen. "Open
    the signing window" is the primary one, paper; the bar's start control stays
    the accent until the control bar's work. "Not now" is the secondary one,
    edged `--se-muted` (the signing page's).
  - The focus ring stays the Wrapper's 2 px accent ring on every control (W-47,
    RFC-005 section 9).
  - Unchanged: the focus on the heading at opening, Escape as "Not now", the
    focus back to the menu's button, the labelling and description, and the
    notice's tab stop only while it scrolls (W-65).

### The notice and its mark (W-93)

- **W-93.** The notice's block: 14/1.55, a 0.5 rem radius, at most 12 rem tall,
  scrolling inside. Its text is the list's, as one text node, with
  `white-space: pre-wrap` and no `text-transform`, `hyphens: auto`, line clamp,
  or truncation. While `pending`, "Pending legal review" is a pill at the right
  of the label's line (12, weight 650), wrapping below it when narrow, and the
  block stays labelled by both. No pill for an `approved` notice.

### The menu's wallet entry (W-94)

- **W-94.** W-64's three forms, offered exactly when W-64 says, each still at
  least 2.75 rem tall where it is a control:
  - **"Link a wallet":** bold, 15, the label at the start and a "›" at the end.
    The "›" is decorative and part of neither the button's text nor its
    accessible name.
  - **"Signing window open":** 15, no "›".
  - **"Wallet linked for this session":** still a line, not a control, now on
    two lines: the sentence (14, bold, `--se-fg`) over the shortened address
    (13, monospace, the shared `--ds-mono` stack, as the receipt's round id).
    Its text is W-64's.

### Motion (W-95)

- **W-95.** Only the dialog's arrival moves: it fades in over 200 ms and grows
  from 0.98 of its size to its size over 240 ms,
  `cubic-bezier(0.2, 0.8, 0.2, 1)`; its backdrop fades in over 200 ms. Only
  opacity and transform change. It closes at once, with no exit animation. No
  animation delays or waits for the focus move, a control's use, or W-66's
  `window.open` under the click.
  - Under `prefers-reduced-motion: reduce` the dialog and its backdrop appear at
    once. The rule names both: the universal rule does not reach `::backdrop`
    and loses to a class or attribute selector.
  - The menu's entry adds no animation: the popover's opening belongs to the
    control bar. There is no saved motion setting here and no battery check.

### What the look may use, and what it costs (W-96)

- **W-96.** CSS, installed faces, and text characters; no font file, image, new
  SVG, `url()`, `<style>`, or `style` attribute, though the Wrapper's policy
  would allow its own images and fonts. No change to the headers, and no new
  dependency. Sizes are in `rem`.
- **Size.** The Wrapper stays within its two measurements, "wrapper output" and
  "wrapper page, gzip" (limits in `tools/size-budget.ts`), checked with
  `pnpm build && pnpm check:size-budget`. A raise is the human's decision.

- **Texts.** None changes: W-64's and W-65's are the staging drafts they are,
  and the notice is the backend's (`key-delegation/v1`), never reworded,
  re-cased, or re-spaced.

## Test plan (T-91)

Row T-91 of the [test plan](../wrapper.md#test-plan); T-35, T-46, and T-50 hold
the rest.

- **Unit (stylesheet):** the dialog surface, backdrop, and pending pairs at
  4.5:1; the facts in no color of their own and the notice at 14 px; no
  `backdrop-filter`; the notice `pre-wrap` with no `text-transform`; the dialog
  and its backdrop named under reduced motion.
- **Component:** the dialog's elements, texts, and order (W-92); the mark only
  for `pending`.
- **E2E (T-50):** the audit after the animations end; at 320 by 480 it scrolls
  with nothing sideways and both controls reach by keyboard; under reduced
  motion neither dialog nor backdrop animates; the entry's accessible name is
  its text.
- **Release:** the Wrapper's two size measurements.

## Notes

- The confirm is paper (`#f5f7fa`, text `#101318`, hover `#e3e8ee`), 17.3:1.
- The first Tab from the heading reaches "Not now"; its edge is `muted` grey, as
  on the signing page ([The look](../signing-page/the-look.md#notes)).
- The three facts stay in the main text color and the notice at 14 px, so what
  the player agrees to is no fainter and no smaller.
