# The consent look (W-91 to W-96)

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract). Issue #256, from the human's design of the
wallet's consent flow.

Status: **built**; one change of behavior, the order of the dialog's two
controls and so its tab order: "Not now" now comes before "Open the signing
window" (OQ-C3). OQ-C1 to OQ-C3 and the signing page's OQ-S2 are decided
([Decisions](#decisions)). It restyles the consent dialog (W-65) and the menu's
wallet entry (W-64) of [The wallet delegation](./the-wallet-delegation.md), and
adds no state, control, request, or text. Where the design and the spec
disagree, the spec wins and the difference is listed
([Design versus the code](#design-versus-the-code)). The signing page's half is
[The look](../signing-page/the-look.md).

**Not part of this section:** the delegation's outcomes and alerts in the
control bar ("Wallet linked", a failed attempt, a refused start and its
controls; W-69, W-71), the menu's popover and its other items, and the bar
itself. They move with the control bar's own work, with the saved in-app motion
switch, and keep today's look until then.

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

- **W-92.** W-65's texts, in today's order and elements, in the Wrapper's face
  (W-57). At the 16 px root: body line height 1.45; the heading 20/1.3, weight
  650; the first paragraph 15; the next three 14, `--se-fg`, each with a
  decorative "•" that is part of neither its text nor what a screen reader
  reads; the notice's label 13, `--se-muted`.
  - The two controls are 2.75 rem tall, 0.5 rem radius, 15, weight 600, at the
    right, and wrap when narrow. "Not now" comes first and "Open the signing
    window" last, in the DOM too, so the tab order matches what is seen (OQ-C3).
    "Open the signing window" is the primary one, paper (OQ-C2); the bar's start
    control stays the accent until the control bar's work. "Not now" is the
    secondary one, edged `--se-muted` (the signing page's OQ-S2).
  - The focus ring stays the Wrapper's 2 px accent ring on every control (W-47,
    RFC-005 section 9).
  - Unchanged: the focus on the heading at opening, Escape as "Not now", the
    focus back to the menu's button, the labelling and description, and the
    notice's tab stop only while it scrolls (W-65).

### The notice and its mark (W-93)

- **W-93.** The notice's block: 14/1.55, a 0.5 rem radius, at most 12 rem tall
  as today, scrolling inside. Its text is the list's, as one text node, with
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
    Its text stays what it is today.

### Motion (W-95)

- **W-95.** Only the dialog's arrival moves: it fades in over 200 ms and grows
  from 0.98 of its size to its size over 240 ms,
  `cubic-bezier(0.2, 0.8, 0.2, 1)`; its backdrop fades in over 200 ms. Only
  opacity and transform change. It closes at once, with no exit animation. No
  animation delays or waits for the focus move, a control's use, or W-66's
  `window.open` under the click.
  - Under `prefers-reduced-motion: reduce` the dialog and its backdrop appear at
    once. The rule names both: today's universal rule does not reach
    `::backdrop` and loses to a class or attribute selector, and today's test of
    the animated classes would not see `.se-dialog[open]`.
  - The menu's entry adds no animation: the popover's opening belongs to the
    control bar's work. There is no saved motion setting here and no battery
    check.

### What the look may use, and what it costs (W-96)

- **W-96.** CSS, installed faces, and text characters; no font file, image, new
  SVG, `url()`, `<style>`, or `style` attribute, though the Wrapper's policy
  would allow its own images and fonts. No change to the headers, and no new
  dependency. Sizes are in `rem`.
- **Size.** Measured with `pnpm build && pnpm check:size-budget`:

  | Measurement            | Before | After  | Limit  |
  | ---------------------- | ------ | ------ | ------ |
  | wrapper output, bytes  | 291760 | 292634 | 303104 |
  | **wrapper page, gzip** | 91769  | 92060  | 92160  |

  The build fits with 100 bytes of gzip room, so the limit is unchanged: OQ-C1
  allowed 93184 only for a build measured over.

- **Texts.** None changes: W-64's and W-65's are the staging drafts they are,
  and the notice is the backend's (`key-delegation/v1`), never reworded,
  re-cased, or re-spaced.

## Design versus the code

The design's menu forms and dialog variants (a pending and an approved notice)
are the code's, and its dialog texts match the catalogue
(`apps/wrapper/src/delegation-messages.ts`). Its outcomes ("linked", the six
failures, the player's own close, the refused start with and without "Sign
again", any other refusal) all exist in the code and are not restyled here.

| Place                   | Design                                   | The Wrapper today                             | This section follows                   |
| ----------------------- | ---------------------------------------- | --------------------------------------------- | -------------------------------------- |
| Dialog surface and size | `#222831`, 520 px, 24, radius 16         | the popover's color, 512 px, 20, 12           | the design (W-91), radius on the scale |
| Backdrop                | `rgba(8,10,13,.72)`                      | the overlay's scrim                           | the design (W-91)                      |
| Three facts             | bullets                                  | paragraphs                                    | the look of bullets, same elements     |
| The facts' color        | muted                                    | the main text color                           | the code (W-92)                        |
| The notice's size       | 13.5 px                                  | 14 px                                         | the code (W-93)                        |
| Pending mark            | a pill beside the label                  | an amber line of its own                      | the design (W-93)                      |
| The notice's tab stop   | always                                   | only while it scrolls                         | W-65                                   |
| Primary control         | paper                                    | the accent                                    | the design (W-92, OQ-C2)               |
| Order of the controls   | "Not now", then the confirm              | the confirm, then "Not now"                   | the design (W-92, OQ-C3)               |
| Focus ring              | 3 px, `#f5f7fa`                          | 2 px accent                                   | W-47                                   |
| Faces                   | `system-ui` first                        | the W-57 stack                                | W-57                                   |
| Menu                    | a 300 px popover of borderless rows      | a 320 px popover of sections, borderless rows | the design, adopted 2026-12-11 (W-94)  |
| Menu motion             | fade and 4 px rise, 200 ms               | none                                          | later, with the popover (W-95)         |
| Outcomes and the bar    | mint "linked", amber rows, a two-row bar | the alert and status lines                    | out of this section                    |

## Test plan (T-91)

Row T-91 of the [test plan](../wrapper.md#test-plan). T-35, T-46, and T-50 stay;
only the assertions this section changes are rewritten.

- **Unit (the stylesheet):** the dialog's surface, backdrop, and pending pairs
  at 4.5:1; the facts in no color of their own and the notice at 14 px; no
  `backdrop-filter` on the dialog; the notice's `pre-wrap` and no
  `text-transform`; the dialog and its backdrop named under reduced motion.
- **Component (jsdom):** the dialog's elements, texts, and order (W-92); the
  mark only for `pending`; the linked line's and each entry's text unchanged.
- **E2E (T-50 extended):** the audit after the dialog's animations have ended;
  at 320 by 480 it scrolls with nothing sideways and both controls reached by
  keyboard; the animation runs, and under reduced motion neither the dialog nor
  its backdrop animates; the entry's accessible name is its text.
- **Release:** the Wrapper's two size measurements, before and after.

The tests are `consent-look.test.ts` (with the colour helpers of
`fixtures/contrast.ts`) in `apps/wrapper/src/`, cases in
`consent-dialog.test.ts` and `delegation-menu.test.ts`, and
`e2e/tests/t50-delegation.spec.ts`. Older tests that also hold the look:
`stylesheet-contrast.test.ts` (the accent's pairs, the 2 px accent ring, one
dark theme) and `accessibility.test.ts` (`rem` only, 2.75 rem targets, animated
classes named under reduced motion).

## Hand-off

The change touches `apps/wrapper/src/styles.css`, `consent-dialog.ts` (the order
and the facts' class), `bar-menu.ts` (the entry's class), and the tests above,
and no shell, protocol, or catalogue file. With a changeset; no limit of
`tools/size-budget.ts` changed.

## Decisions

- The design's animations are used, each with a reduced-motion form; the saved
  in-app switch arrives with the control bar's work; low battery is not detected
  (decided by the human).
- The delegation's outcomes and alerts in the bar move with that work too.
- **OQ-C1, the Wrapper's gzip budget** (decided by the human, 2026-12-04): build
  within 92160 bytes, and raise it to 93184 only if the real build measures
  over. It measured within (W-96), so the limit was unchanged then; the early
  unlock on the start answer measured 93164, and the human raised it to 93184 on
  2026-12-09, then to 94208 on 2026-12-10 over a measured 93448. Rejected:
  raising it beforehand; dropping parts of the look to keep it whatever happens.
- **OQ-C2, the confirm's color** (decided by the human, 2026-12-04): paper, as
  designed (`#f5f7fa`, text `#101318`, hover `#e3e8ee`), 17.3:1. The dialog and
  the bar's mint start control differ until the control bar's work. Rejected:
  the accent until the bar changes.
- **OQ-C3, the order of the two controls** (decided by the human, 2026-12-04):
  "Not now", then "Open the signing window", in the DOM too, so the first Tab
  from the heading reaches "Not now". Rejected: the confirm first.
- **The edge of "Not now"** is the signing page's OQ-S2
  ([The look](../signing-page/the-look.md#decisions)): `muted` grey.
- **The facts' color and the notice's size** (decided by the human, 2026-12-04):
  the three facts stay in the main text color and the notice the wallet signs at
  14 px, as before the restyle, so what the player agrees to is no fainter and
  no smaller. Rejected: the design's muted facts and 13.5 px notice. The signing
  page's muted lines are not part of this.
