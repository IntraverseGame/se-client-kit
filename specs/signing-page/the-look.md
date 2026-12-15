# The look (SP-16 to SP-23)

Part of the [Signing page spec](../signing-page.md), section
[Contract](../signing-page.md#contract). Issue #256, from the human's design of
the signing page.

Status: **built; no behavior change** (OQ-S1 and OQ-S2 decided,
[Decisions](#decisions)). This section restyles the page the other sections
specify. It adds no state, message, request, wallet call, or wait, and changes
no text of SP-10. Where the design and the spec disagree, the spec wins and the
difference is listed ([Design versus the code](#design-versus-the-code)). The
Wrapper's half is [The consent look](../wrapper/the-consent-look.md); the two
read as one family with the control bar: solid surfaces, no glass or blur, amber
never red.

## What the design is

A 480 by 720 dark window on a darker ground than the Wrapper's, with a header
that names the page, so it never reads as the game. One column: the state's
heading, and, while a wallet is chosen, the notice and one row per wallet.

## Requirements

### Theme, tokens, and type (SP-16)

- **SP-16.** One dark theme, with no light scheme and no switch
  (`color-scheme: dark`, no `prefers-color-scheme`). The tokens are custom
  properties of the page's `--sp-` prefix and replace today's. The accent
  `#57D9B3` is not used on this page, and no token is red.

  | Token        | Value     | Used for                                         |
  | ------------ | --------- | ------------------------------------------------ |
  | `page`       | `#0c0f13` | the page                                         |
  | `raised`     | `#1c2128` | wallet rows, the waiting pill                    |
  | `chip`       | `#252c35` | a hovered wallet row, the neutral glyph's circle |
  | `line`       | `#2f3742` | the header's rule and hairlines                  |
  | `fg`         | `#f5f7fa` | text, the focus ring                             |
  | `muted`      | `#98a3b3` | secondary text, the chevron, a wallet row's edge |
  | `amber`      | `#f5c77f` | the pending mark, the amber glyph                |
  | `amber-bg`   | `#2b2418` | behind the pending mark and the amber glyph      |
  | `amber-line` | `#5a4320` | the edge of the amber glyph's circle             |

  Every text pair reaches 4.5:1 (SP-11). Computed for the pairs above, the
  lowest is `muted` on `chip` at 5.5:1. `line` is 1.6:1 on `page` and 1.35:1 on
  `raised`, so a wallet row, a control, is edged in `muted`, 6.2:1 or more
  against both (OQ-S2).

  The face stays the Wrapper's installed stack (W-57), which the page uses
  today: `"Bahnschrift", "DIN Alternate", system-ui, sans-serif`, as the shared
  token `--ds-font`. Sizes, spacing, and radii are the shared scale's tokens
  (`--ds-*`, [the design tokens](../client-kit/the-design-tokens.md)); CSS
  pixels below are at the 16 px root. Body 15/1.5; the heading (h1) 22/1.3,
  weight 650; the header's name 14/650 and its second line 13; a wallet's name
  16/600; the notice 14/1.55; the secondary lines 14; the pending mark 12/650.

### The page shell (SP-17)

- **SP-17.** In every state, `<noscript>` included, a `<header>` sits above the
  `<main>`: padded 22 above (the one off-scale value), 24 at the sides, 12
  below, with a 1 px `line` rule under it. `main` is padded 16 above, 24 at the
  sides and below, with a 12 gap between its blocks, and is centered, at most 40
  rem wide, as today. The header's rule spans the window and its words keep to
  `main`'s column. The words are "SuperEngine" over "A SuperEngine page,
  separate from the game's site" (OQ-S1), staging drafts as SP-10's are, written
  in `index.html` so they stand without scripts. The header holds no logo,
  image, link, or control, no value from a message or a wallet, and it sits
  outside the live region, so it is never announced on a state change and never
  takes the focus.

### The states (SP-18)

- **SP-18.** One look per state of SP-10. The heading stays the state's text, in
  the live region, and the focus target (SP-11).

  | State (SP-10)          | Beside or above the heading                                 |
  | ---------------------- | ----------------------------------------------------------- |
  | waiting for the game   | a spinner, left of the heading                              |
  | discovering            | a spinner, left of the heading                              |
  | finishing              | a spinner, left of the heading                              |
  | choose a wallet        | nothing; the content of SP-19                               |
  | waiting for the wallet | nothing; "Confirm in your wallet…" in a pill with a spinner |
  | timed out              | above: a 44 px circle, "!" in `amber`, `amber-bg`, ringed   |
  | configuration error    | above: the same amber circle                                |
  | lost connection        | above: a 44 px circle, "×" in `fg` on `chip`                |

  The glyphs are text characters, `aria-hidden`: the heading beside them carries
  the whole meaning, so no new word is added. A spinner is CSS only, empty, and
  `aria-hidden`: a 20 px ring of 2 px (16 px in the pill and in a wallet row).
  Glyphs and spinners add no text to the heading or the live region. The pill
  has a 12 radius (`--ds-radius-lg`, a panel) on `raised` and stays inside the
  live region (SP-11).

### The notice and the wallet rows (SP-19)

- **SP-19.** The content of "choose a wallet", in SP-10's order:
  - "Your wallet will ask you to sign this text:" (`muted`), with, while the
    notice is `pending`, "Pending legal review" at the right of the same line as
    a 24-high pill (a badge: `--ds-radius-pill`, `--ds-text-xs`; `amber` on
    `amber-bg`), not uppercased; it wraps below when narrow. No pill for an
    `approved` notice.
  - The notice: a quiet inset panel: a `chip` fill, a 0.5 rem radius, 12 px
    padding on every side, no border and no side stripe; its `fg` text on `chip`
    keeps at least 4.5:1. Its text is the list's, as text:
    `white-space: pre-wrap`, `overflow-wrap: anywhere`, and no `text-transform`,
    `hyphens: auto`, line clamp, truncation, or scroll region of its own. The
    page scrolls as a whole, so the block adds no tab stop.
  - The expiry line and the network-name line (`muted`, a 6 gap).
  - "Choose your wallet:" (bold, `fg`), the list's label as today.
  - One row per wallet: still a native button with the announced name as its
    only text, at least 48 tall, 16 at the sides, an 8 radius (`--ds-radius-md`,
    a button), `raised`, a 1 px `muted` edge, and a trailing "›" (20, `muted`).
    The "›" is decorative: it is part of neither the button's text nor its
    accessible name. A long name wraps. Hover: `chip`. Focus: a 3 px `fg` ring,
    2 px offset, never removed; the heading's focus ring is the same.

### Waiting for the wallet (SP-20)

- **SP-20.** The same content, every row `disabled` as SP-8 says. The picked row
  keeps full opacity, takes a 2 px `fg` ring, and shows a spinner in the place
  of its "›"; the others are at 0.45 opacity. The pick is shown for the eye
  only: it adds no text and no state of its own, and the view learns which
  wallet was picked (by its `uuid`, never its name).

### Motion (SP-21)

- **SP-21.** Two animations, and no other:
  - **State fade:** when a state's content arrives, `main`'s content fades in
    from transparent over 200 ms. The header does not fade. Nothing fades from
    "choose a wallet" to "waiting for the wallet", whose content stays, nor when
    a wallet is added to the list.
  - **Spinner:** a 0.8 s linear turn, only while its state shows.

  Under `prefers-reduced-motion: reduce` each spinner keeps turning, because a
  busy indicator's motion shows work is ongoing, and every state appears at once
  (decided by the human, 2026-12-11). The rule names every other animated
  selector: a bare `*` rule, which today's stylesheet has, loses to a class. No
  animation delays or waits for a focus move, an announcement, a wallet call,
  the answer, or the window's close (SP-9). There is no exit animation, no saved
  motion setting on this page, and no battery check. A wallet row sinks to 0.985
  of its size while it is held, at once, with no transition: a state of the
  press, not an animation, and so also under reduced motion (W-47; decided by
  the human, 2026-12-15).

### Layout and zoom (SP-22)

- **SP-22.** At a 480 by 720 viewport, "choose a wallet" with the vendored
  notice and two wallets does not scroll. With more wallets, a longer notice, or
  zoom, the page scrolls vertically. At 240 CSS pixels wide (200 % zoom of the
  popup) nothing scrolls sideways or is cut, and every control is reached by
  keyboard (SP-11). One column at every width.

### What the look may use, and what it costs (SP-23)

- **SP-23.** CSS, installed faces, and text characters only. The policy of SP-13
  does not change, and it already decides this:
  - `default-src 'none'` with no `font-src` and no `img-src`: **no font file and
    no image** of any origin, the page's own included, so no `@font-face`, no
    `url()`, no `data:` URI, and no wallet icon;
  - `style-src 'self'`: the external stylesheet only, with no `<style>` element
    and no `style` attribute. CSS animations, transitions, and gradients in that
    stylesheet are allowed;
  - **no SVG**: the policy would not block inline SVG elements, so this is the
    design's own rule, which this section adopts;
  - `trusted-types 'none'`: the view stays built from elements and text.
- **Size (SP-14).** Measured with `pnpm build && pnpm check:size-budget`:

  | Measurement          | Before | After | Limit |
  | -------------------- | ------ | ----- | ----- |
  | signer output, bytes | 62590  | 65568 | 78848 |
  | signer page, gzip    | 23620  | 24552 | 29696 |

  No limit changed. A raise is the human's decision.

- **Texts.** SP-10's are unchanged and stay staging drafts. The notice is the
  backend's (`key-delegation/v1`): it is never reworded, re-cased, or re-spaced.
  "Pending legal review" stays while the notice is `pending`. The only new words
  are the header's (OQ-S1), staging drafts reviewed with SP-10's.

## Design versus the code

The design's states are the code's: waiting, discovering, choose (two wallets,
one, a focused row), waiting for the wallet, finishing, timed out, lost
connection, and configuration error. None is added or missing, and the page has
no "linked" or "failed" state: it closes (SP-10). Its other texts match the
catalogue (`apps/signing-page/src/messages.ts`). `<noscript>` is not in the
design.

| Place                     | Design                                     | The page today                     | This section follows                                          |
| ------------------------- | ------------------------------------------ | ---------------------------------- | ------------------------------------------------------------- |
| Ground and accent         | `#0c0f13`, no accent                       | the Wrapper's `#101318`, mint rows | the design (SP-16)                                            |
| Header                    | "SuperEngine" and a second line            | none                               | the design (SP-17, OQ-S1)                                     |
| Faces                     | `system-ui` first                          | the W-57 stack                     | the code and W-57 (SP-16)                                     |
| Busy and error states     | spinners and glyph circles                 | the heading alone                  | the design (SP-18)                                            |
| Glyph text alternative    | every glyph has one                        | no glyph                           | hidden: the heading says it (SP-18)                           |
| Pending mark              | a pill beside the "sign this text" line    | an uppercase line of its own       | the design (SP-19)                                            |
| The notice                | an inset `chip` panel; a keyboard tab stop | a boxed block, no tab stop         | the panel; no tab stop (SP-19)                                |
| Wallet rows               | raised rows with "›"                       | filled accent buttons              | the design (SP-19)                                            |
| The picked wallet         | ringed, with a spinner                     | like every other row               | the design (SP-20)                                            |
| Motion                    | 200 ms fade, spinners                      | none                               | the design (SP-21)                                            |
| Reduced motion            | spinners stop, no fade                     | nothing moves                      | no fade; the spinners turn (decided by the human, 2026-12-11) |
| A step strip and a footer | styled, never rendered                     | none                               | left out                                                      |
| Links (terms, privacy)    | none for now                               | none                               | none                                                          |

## Test plan (T-90)

Row T-90 of the [Wrapper's test plan](../wrapper.md#test-plan). T-47 and T-50
stay and are not weakened. The tests are `styles.test.ts` and
`view-look.test.ts` in `apps/signing-page/src/`, one case in
`signing-page-wallet.test.ts`, and `e2e/tests/t50-signing-page-look.spec.ts`;
the audits of `t50-signing-page.spec.ts` and `t50-delegation-signed.spec.ts`
emulate reduced motion.

- **Unit (the stylesheet, new):** SP-16's tokens and `color-scheme: dark`; the
  face stack and no `@font-face`; no `url(`, `data:`, `@import`,
  `backdrop-filter`, or `prefers-color-scheme`; sizes in `rem`; wallet rows at
  least 3 rem; the focus ring; every animated selector but `.sp-spinner` named
  under reduced motion.
- **Component (jsdom):** the header in every state, outside the live region,
  with no link or control; each state's spinner or glyph, `aria-hidden`, leaving
  the heading's and the live region's text as T-47 asserts them; no `svg`,
  `img`, `<style>`, or `style` attribute; the pending pill only for `pending`;
  the notice's single text node; a wallet button's text is its name alone; only
  the picked row marked, two wallets of one name included; the fade not replayed
  from "choose" to "wallet".
- **E2E (T-50 extended):** under the real headers, no policy violation; axe on
  every state with reduced motion emulated, so no audit reads a half-faded page;
  one run without it that sees the fade and the spinner, and one with it that
  sees the spinner alone; no scroll at 480 by 720 and none sideways at 240 wide.
- **Release:** the two size measurements, before and after.

Older tests that also hold the look: `apps/signing-page/src/view.test.ts` (the
`.sp-mark` and `.sp-notice` classes, a button's exact text, the live region's
exact text) and `e2e/tests/t50-signing-page.spec.ts` (headings, texts, the CSP
without `img-src`). The source scan (`page-sources.test.ts`) refuses the text
`.icon`, so no class or property may be spelled that way.

## Hand-off

The change touches `apps/signing-page` only (`styles.css`, `index.html`,
`view.ts`, `signing-page.ts` to pass the picked wallet's `uuid`, and the tests
above), adds no dependency, and changes no protocol, state, wallet call, or
catalogue text. Its release note is a Wrapper changeset (SP-1).

## Decisions

- The design's animations are used, each with a reduced-motion form (decided by
  the human). The saved in-app motion switch belongs to the control bar's work,
  not to this page; low battery is not detected.
- Dark, with its own darker ground and a header, so it never reads as the game
  (the design's answer 6); names only, no wallet icon (answer 8, SP-8).
- **OQ-S1, the header's words** (decided by the human, 2026-12-04): both lines,
  "SuperEngine" over "A SuperEngine page, separate from the game's site", as
  staging drafts reviewed with SP-10's other texts. The line is no proof of
  anything: a copy of the page could show it too. Rejected: the name alone; no
  header.
- **OQ-S2, the edge of a control** (decided by the human, 2026-12-04), here and
  in the consent dialog: `muted` grey on a wallet row and on "Not now", so a
  control's shape stays visible on a dim screen. Rejected: the design's `line`
  hairline, below 3:1.
