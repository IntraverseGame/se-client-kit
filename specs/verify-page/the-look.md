# The look (V-25 to V-35)

Part of the [Verify page spec](../verify-page.md), section
[Contract](../verify-page.md#contract). Issue #256, from the human's design of
the verify page.

Status: **specified from the design; built on 2026-12-04, in the first slice of
se-client-kit#256.** This section restyles the page the other sections specify.
It adds no state, no check, and no request, and changes no verdict. It adds two
controls: each check's disclosure toggle (V-30) and a Copy control for the round
id (V-29). Where the design and the spec disagree, the spec wins and the
difference is listed ([Design versus the code](#design-versus-the-code)). The
design's open points are all [decided](#decisions-on-the-designs-open-points).
The design's other surfaces (the wallet signing page, the Wrapper's consent
dialog, the Wrapper's bar) are not part of this section.

## What the design is

A receipt: the verdict first, then the round's summary with its fingerprint,
then every check as one row that opens to show what was compared. Light by
default, dark when the reader's system asks for it. Every word comes from the
page's message catalogue (`apps/verify/src/messages.ts`) except the few texts
[listed below](#the-texts-v-35).

## Requirements

### Theme and tokens (V-25)

- **V-25. Light by default, dark from the system.** The page has two color
  schemes and no switch: light, and dark on a screen under
  `prefers-color-scheme: dark`; print is always light (OQ-L6). It is CSS only:
  no script reads the preference, no attribute or class carries it, and nothing
  is stored (the page writes to no storage, Security).
  `color-scheme: light dark` stays so native controls follow. A mismatch and a
  check that could not be verified are **amber, never red**: a mismatch is a
  finding, not a fault in the page. The one green is for "matches". The tokens
  are custom properties of the page's `--vp-` prefix and replace today's
  (`--vp-accent`, `--vp-match`, `--vp-mismatch`, `--vp-error-bg`):

  | Token       | Light     | Dark      | Used for                                            |
  | ----------- | --------- | --------- | --------------------------------------------------- |
  | `bg`        | `#f3f5f7` | `#101318` | the page                                            |
  | `card`      | `#ffffff` | `#161a20` | verdict, summary, and checks cards                  |
  | `fg`        | `#14181e` | `#f5f7fa` | text                                                |
  | `muted`     | `#4b5563` | `#98a3b3` | labels, hints, reasons, the border of controls      |
  | `line`      | `#d5dae1` | `#2f3742` | hairlines and dividers of cards (not controls)      |
  | `chip`      | `#eef1f4` | `#222831` | number chips, neutral badges, the info icon         |
  | `proof`     | `#0b6e55` | `#7fe6c7` | "matches" text, glyph, and the verdict's outline    |
  | `proof-bg`  | `#e6f4ef` | `#0f2a24` | "matches" badge and icon background                 |
  | `warn`      | `#8a5a12` | `#f5c77f` | mismatch and error text, glyph, and verdict outline |
  | `warn-bg`   | `#fbf1e1` | `#2b2418` | mismatch rows, the bad verdict                      |
  | `warn-line` | `#e3b971` | `#5a4320` | the amber ring of a mismatch badge                  |
  | `act`       | `#14181e` | `#f5f7fa` | the primary button                                  |
  | `on-act`    | `#ffffff` | `#101318` | the primary button's text                           |
  | `focus`     | `#14181e` | `#f5f7fa` | the focus ring                                      |

  Every text and its background reach 4.5:1 (V-14). Measured for the pairs the
  design uses, the lowest is 5.28:1 in light (`warn` on `warn-bg`) and 5.81:1 in
  dark (`muted` on `chip`); the build measures again, with axe in both schemes
  (VT-22). `line` is 1.4:1 on `card`, so it only draws cards and dividers, never
  the edge of a control: an input's and a secondary button's border is `muted`
  (in light 7.6:1 on `card`, 6.9:1 on `bg`, and 6.8:1 on `warn-bg`; in dark
  6.8:1, 7.3:1, and 6.0:1), above the 3:1 of WCAG 1.4.11 (OQ-L5). The field's
  error border is `warn` (V-32).

### Type, size, controls, focus, motion (V-26)

- **V-26.** Installed faces only, no font file. The UI face is the Wrapper's
  (W-57): `"Bahnschrift", "DIN Alternate", system-ui, sans-serif`; the
  monospaced face is `ui-monospace, "SF Mono", Menlo, Consolas, monospace`, for
  round ids, hashes, addresses, and signatures: shown in full, wrapped, never
  cut (`overflow-wrap: anywhere`). Numbers use tabular figures. Every size is in
  `rem` (the values below are CSS pixels at the 16 px root; the stylesheet test
  keeps `px` out of the rules apart from the visually hidden helper). The sizes
  come from the kit's shared scale
  ([the design tokens](../client-kit/the-design-tokens.md)): the stylesheet
  holds its `--ds-*` block, the faces are `--ds-font` and `--ds-mono`, and a
  rule's font size, spacing, and radius is a `--ds-*` token or a `calc()` of
  one. The pixel values below are the scale's steps (a value the scale lacks
  moved to the nearest step: the verdict card's 22 padding is 20, a summary
  row's 18 side padding 16, the list indent 18 is 20, the notice's 10 radius is
  8, the button's 18 side padding 16).
  - **Type.** Two weights only, 400 and 700 (the faces draw no more: a middle
    weight collapses to bold on one platform and renders on another), no upper
    case and no letter-spacing on any label. Body 15/1.5; the heading (h1)
    26/1.2, 700, balanced lines (22 narrow); the section label (h2) 12, 700,
    sentence case, `muted`; a field label 14/700; a mono value 13; the hint 13;
    a check's title 700; the badge 12/700 (a plain match is 12/400); a raw field
    name 12 in the mono face, `muted`; the header and footer 13 (the wordmark
    14).
  - **Controls** are 44 tall with an 8 radius (button padding 0 18, 0 14 narrow;
    the input 44 tall, padding 0 12). The submit is the one primary button
    (`act`); "Check again" and "Try again" are secondary (a `muted` border,
    V-25). A check row is at least 48 tall. **Copy** is a small secondary
    button: a hairline `line` border, a 6 radius, 12/700, no underline, at least
    24 by 24 CSS pixels (V-14's own floor), and it never wraps into the value's
    text. A value and its Copy sit in two columns: the value takes the rest of
    the row (and wraps within it), Copy sits at the end, level with the value's
    first line. After a click its word says "Copied" (`proof`) or "Not copied"
    (`warn`) and the polite region says it too; its accessible name stays led by
    its word (WCAG 2.5.3).
  - **Radii:** cards (verdict, summary, checks) 14 (the checks list's first and
    last rows round their outer corners to 13, the card's radius less its 1 px
    border, so they sit flush); the notice block 8; the badge a 26-tall pill;
    the number chip and Copy 6.
  - **Focus:** every focusable element, the field included, shows a 3 px ring in
    `focus` with a 2 px offset (outline, never removed). The field's error adds
    a 2 px amber border; it replaces nothing of the ring.
  - **Motion:** the verdict's spinner (a 0.8 s linear turn, 38 px with a 3 px
    ring), and the press of a button: while it is held it sinks to 0.97 of its
    size (0.985 for a check row), easing over 90 ms, and not while it is
    disabled or busy (W-47; decided by the human, 2026-12-15). Nothing else
    moves, no fade included. Under `prefers-reduced-motion: reduce` the spinner
    keeps turning, because a busy indicator's motion shows work is ongoing,
    states appear at once (V-14), and the press keeps its size change without
    the ease (decided by the human, 2026-12-11).

### The page shell (V-27)

- **V-27. A header, a footer, one column.** In every state, `<noscript>`
  included, the page has a `<header>`, a `<main>`, and a `<footer>`:
  - **Header:** the text wordmark, no logo or image: "**SuperEngine**" (bold,
    700, 14) then "verifier", and on the right "open source" (13, `muted`,
    underlined, a "↗" hidden from assistive technology after it), hidden when
    narrow (V-33): the header's one link, to the kit's public repository,
    `https://github.com/IntraverseGame/se-client-kit`, in a new tab (its text
    says so to assistive technology) with `rel="noopener noreferrer"` and
    `referrerpolicy="no-referrer"`, so the page's address never leaves with it
    (decided by the human, 2026-12-11). There is no "How it works".
  - **Footer:** one line (13, `muted`), exactly: "This page recomputes what it
    can in your browser and asks no one, SuperEngine included, whether the round
    was fair."
  - **Column:** `main` is at most 760 px wide (47.5 rem), centered, with 32
    above and below and 28 at the sides, and a 20 gap between its blocks (20 and
    16 narrow, V-33). The header and footer are padded 28 at the sides (16
    narrow).
  - The header and footer carry no value from the network, no script-set text,
    and no state. They may be static HTML in `index.html` (present with scripts
    off) or built with the page; either way V-14's live regions stay in `main`.

### The verdict (V-28)

- **V-28. One card at the top of every state.** The card holds, in order: the
  icon, the heading (the h1, the focus target, `tabindex="-1"`, as V-14 says),
  the state's text, a failed-check list where V-7 has one, and the state's one
  control, 14 below the text. The page's two live regions (V-14: one polite, one
  `role="alert"`, both present from the start) are not recreated per state: the
  card is composed around them, and the alert region's text sits inside the card
  of a bad verdict. The verdict is the loudest thing on the page: the icon is a
  56 px circle with a 3 px ring in the verdict's color, holding a text glyph 26
  high, and the card of a verdict that is a proof, a qualification, or a failure
  is outlined 2 px in that color (`proof`, or `warn`); a qualification is
  neutral, between a proof and a failure: its glyph is `fg` on `chip` as the
  information icon's, and its card has a hairline `line` outline, no amber:

  | Kind      | States                                  | Glyph (label)           | Look                                                                    |
  | --------- | --------------------------------------- | ----------------------- | ----------------------------------------------------------------------- |
  | ok        | V-6 with every applicable check run     | ✓ Matches               | `proof` on `proof-bg`, 3 px `proof` ring, 2 px `proof` card outline     |
  | qualified | V-6 with a check not run, V-6a          | ! Matches, qualified    | `fg` on `chip`, 3 px `line` ring, card `card`, hairline `line` outline  |
  | bad       | V-7 mismatch                            | ✕ Does not match        | `warn` on `card`, 3 px `warn` ring, card `warn-bg`, 2 px `warn` outline |
  | bad       | V-10; V-11; V-3 (both)                  | ! Error                 | the same                                                                |
  | info      | V-8 (every reason); V-9                 | i Information           | `fg` on `chip`                                                          |
  | busy      | V-5; the start (the configuration read) | a spinner (In progress) | 3 px ring, 38 px, `muted` on `chip`                                     |

  The glyph is the page's existing icon for the state (the labels are the
  catalogue's `icon.*`); the design does not say which glyph a service error
  takes, and the page's own mapping stays (V-7's chain case "!", the errors
  "!"). A bad verdict is `role="alert"`; V-6, V-8, and V-9 are announced
  politely, as today. The failed list is bulleted (18 left padding, weight 500).
  The card is 22 padded, an icon column and a text column with a 16 gap; narrow,
  one column with a 10 gap and 18 padding (V-33).

- Only the state's one control sits in the card. The disclosure toggles (V-30)
  and the Copy controls (V-26) belong to the report, not to the state's one
  control (V-4 to V-11).

### The summary and the fingerprint (V-29)

- **V-29. The summary.** A definition list with no card of its own (the verdict
  is the one outlined box): a 180 px label column and the value, rows padded 12
  vertically, 1 px `line` rules between them. It carries the rows V-6 and V-8
  give, with the labels the page has today: the round id, the round's shape
  (`round.shape`), the result, the reason of a canceled round, and the payout
  labeled as the game's full payout (V-6), or the result and payout labeled "as
  the verify API reports it" (V-20). It adds two things from the design (OQ-L9):
  the round id as a monospaced value with a Copy control, and a "Kernel version"
  row. It adds nothing else: a voided round has no reason row (V-8), a round of
  another shape no shape row, and the payout keeps its full-payout label (V-6).
  The round id's row begins with the fingerprint.
- **The fingerprint** is a decoration. It is 16 bars in a 44 by 18 px box, 1.5
  px apart. The bars are the last 16 hexadecimal digits of the round id, hyphens
  skipped, in order, one digit each: 0 to 3 is 25 % of the box's height, 4 to 7
  is 50 %, 8 to b is 75 %, and c to f is 100 %. The 100 % bars are at full
  contrast (`fg`), the others `muted`. (A UUIDv7's first digits are a timestamp,
  so they are not used.) It is built from elements and classes alone (four
  height classes, `vp-h1` to `vp-h4`, the last also giving full contrast, so no
  inline style, V-34): no image, no SVG, no canvas, no font. It is
  `aria-hidden`, says nothing a reader can use, and is made from the round id
  alone, never from a check or the verdict, so it can never read as a stamp of
  verification.

### The checks (V-30)

- **V-30. A receipt of rows.** The "Checks" label (h2, `checks.heading`) heads
  one ordered list in a 14-radius card, one row per check the report holds. The
  numbers keep their gaps: a round without a delegation has no row 9 (V-22), a
  book round no check 10 (V-19), a config round no 8 or 11, so "9" always means
  the wallet link. A row is a 48-high grid of a 24 by 24 number chip (12/700,
  tabular), the title, the status badge (V-31), and the disclosure, with 16 at
  the sides and a 12 gap.
  - **The title stays a heading** (h3, as today) and the number and the title
    stay in its text, so the page is still navigable by heading and a row's name
    reads "9. Wallet link" with its status. The titles are the page's own
    (OQ-L11).
  - **Detail behind a toggle.** What a check compared (every comparison with its
    two values, its detail rows, and the body of checks 9 and 10) is its
    **detail**. Nothing that says what the check did not establish is detail
    (below). A check with detail has its row as a `<button>` inside the heading,
    with `aria-expanded` and `aria-controls` naming the detail's panel; the
    disclosure is a 24 px square holding an SVG chevron (16 px, stroke 1.5,
    `currentColor`, `aria-hidden`), pointing down closed and up open (turned by
    CSS on `aria-expanded`); the button keeps its accessible name (the number,
    the title, and the status). A check without detail has no button and no
    chevron. Enter and Space toggle it; toggling moves no focus.
  - **Open by themselves:** a check that does not match (V-7) and a check that
    could not be verified. Every other check is closed, but its panel is **in
    the DOM** (the `hidden` attribute), so tests and assistive technology reach
    it once opened; a reader opens a passing check to see what was compared.
    V-6's "each with what was compared" is that panel.
  - **The reason is never hidden.** A check's note ("not checked: ...", "does
    not apply: ...", "Signed under an earlier registry...") is shown under the
    title in the row, open or closed, so a check that was not checked or does
    not apply is never read as a pass (V-19).
  - **What was not established is never hidden.** Whatever a check says it did
    not check, compare, read, or recompute, takes as given, or does not show is
    in the row, outside the panel, open or closed, so a row that reads "matches"
    says beside it what that does not cover. A check's result carries these
    apart from what it compared, so the view cannot put one in a panel:
    - **items not run**, above the panel, each with its "not checked" badge: the
      items of checks 9 and 10 (V-13, V-22, V-23) and check 11's
      `book.resultHash: not checked` (V-24);
    - **caveats**, below the panel, in the reason's style: check 6's note that
      the block value was not compared with the chain (V-12); check 9's "This
      means ..." paragraph (V-22); and what check 10's actions end with, with
      "not that the ending was legal" (V-23).

    A panel may repeat a word of these beside the value it labels ("as given" on
    `acceptedAt`, "not in this page's list yet" in the notice's rows, "not
    authenticated" on an action of a list over the limit), only while the row
    says the same outside the panel.

  - **The panel** is indented 56 px (16 narrow), with 6 px above it so that the
    row's focus ring never covers its first line: **one plain sentence for the
    player** saying what was compared (`check-plain.ts`; it never says what was
    not established, which stays outside the panel), then the comparisons, the
    detail rows, and the body. A **comparison** keeps its own name, the raw
    field name (`newRound.randomnessTarget`, `roundSecretHash`), set in the mono
    face at 12, `muted`, under the sentence, with its status at the end, then a
    list: a 120 px label column ("recomputed", "evidence", or the comparison's
    own labels) and the value, in the mono face with its Copy control where V-14
    asks for one. The detail rows and the body's rows share that column, so a
    panel's values start in one line. The differing value is set in `warn` at
    weight 700, and the comparison's word says it too, so color never carries it
    alone. A value from the network is escaped for display as today (Security).
  - **A mismatching row** has the `warn-bg` row background.
  - A closed panel is plain `hidden`, never `hidden="until-found"`, so the
    browser's find skips it; a print rule (`@media print`) shows every panel
    (OQ-L6). Print always uses the light tokens, a dark preference included
    (V-25).
- The "Not checked by this page" section (V-13) is an h2 and a muted paragraph
  above a summary-style list (V-29's look), each value with a Copy control where
  V-14 asks for one; its texts, and "links from the service are shown as text,
  not followed", are unchanged.

### The status badge (V-31)

- **V-31. Glyph, word, and a text alternative.** Only an exception is a pill:
  "does not match" and "not checked" are pills, 26 tall, 12/700, the glyph (12)
  then the word. A "matches" and a "does not apply" are the glyph and the word
  in `muted` at 12/400, with no pill and no ground (the verdict carries the one
  proof mark). The glyph is a text character with `role="img"` and an
  `aria-label`; the word is always visible, so no status rests on a glyph or a
  color alone (W-47, V-14). The same pill marks a comparison, an item of check 9
  or 10, and the indicator of V-30.

  | Status         | Glyph | Word           | `aria-label`   | Look                                    |
  | -------------- | ----- | -------------- | -------------- | --------------------------------------- |
  | matches        | ✓     | matches        | Matches        | `muted`, no pill                        |
  | mismatch       | ✕     | does not match | Does not match | `warn` on `card`, 1 px `warn-line` ring |
  | not checked    | –     | not checked    | Not checked    | `muted` on `chip`                       |
  | does not apply | –     | does not apply | Does not apply | `muted`, no pill                        |

  "Not checked" and "does not apply" never take the "matches" mark or colors
  (V-19). The catalogue's words are the page's own (`check.*`); the label "Does
  not apply" is a new catalogue entry, since the page labels that glyph "Not
  checked" today. A running check ("checking", a spinner) is not used: V-5's
  loading state shows no check rows (OQ-L11). The glyphs are text characters
  only (✓ ✕ ! – i, ↔ and · where a comparison's caption or a separator needs
  them) and must render as text, never as a color emoji.

### The states with a form, and without a report (V-32)

- **V-32.** Restyled, with the texts and behavior of V-3 to V-11:
  - **The form (V-4):** the h1 "Verify a round" (`form.heading`), the lede
    (`form.intro`), the label "Round id" (14/700), a 44-tall field in the mono
    face, the primary "Verify" button, and the hint (13, `muted`) that shows a
    whole round id. The error state: a 2 px `warn` border on the field and the
    error line (14/400, `warn`) with an 18 px amber "!" circle and "This is not
    a round id.", tied to the field by `aria-describedby` and announced as today
    (V-14); the field keeps what was typed. As today (OQ-L8): the hint stays
    beside the error and both describe the field, the field has no placeholder,
    and it does not take the focus on load.
  - **Not found (V-9):** the info verdict, the round id row, and the form with
    an empty field.
  - **Errors (V-10, V-11, V-3):** the bad verdict with its secondary "Try
    again", or none (V-3, a document that was read and is invalid).
  - **`<noscript>`:** an info card, the "i" glyph in the neutral circle, the
    heading "Verify a round" and the line the page has ("The verify page needs
    JavaScript to recompute a round."), in the page's header and footer. It is
    static markup styled by the same stylesheet.
  - **The start (the configuration read):** the busy verdict, with its text.

### The narrow layout (V-33)

- **V-33.** The page has one narrow layout, a pure CSS reflow with no script. At
  a 390 px wide window, and at 640 by 360 CSS pixels (200 % zoom, V-14), and at
  320 px wide (WCAG 1.4.10), no state scrolls horizontally and no value is cut
  (a mono value wraps). The narrow rules are:
  - `main` has 20 above and below and 16 at the sides, with a 16 gap; the header
    and footer 16 at the sides; the header's "open source" is hidden; the h1
    is 22.
  - The verdict is one column (a 10 gap, 18 padding), the icon above the text.
  - The summary's, the comparisons', and the delegation's rows collapse to one
    column (a 2 gap): the label above the value.
  - A check row is a grid of two rows: the number chip, the title, and the
    chevron on the first, the badge under the title (a 4 row gap, 10 above and
    below, a 16 chevron column); the panel and the reason are indented 16.
  - The primary button's padding is 0 14. The width at which the narrow rules
    start is the implementer's, chosen so that no width from 320 px up scrolls;
    it is not a design value.

### What the look may use, and what it costs (V-34)

- **V-34.** The page uses installed faces, CSS, and text glyphs, and nothing
  else: **no font file, no image, and no SVG but the disclosure chevron** (V-30;
  the inline SVG icons of `dom.ts` are replaced by text glyphs), no `url()` and
  no `data:` in the stylesheet, no `<style>` and no `style` attribute, no style
  set by script (a fingerprint bar's height is a class, not a value), and no
  remote resource. The page's policy does not change: `headers.json` keeps its
  `/verify/*` entry and the `<meta>` policy its string (V-16, Security); the
  response header's `img-src 'self'` and `font-src 'self'` stay unused. The
  stylesheet keeps its SRI, and stylelint's rules hold (no remote `url()`, no
  `!important`, no `@import`, no vendor prefix).
- **Size (V-16).** The restyle adds CSS and DOM code and removes the SVG path
  table; whether it fits is a measurement, not an estimate. The pull request
  records, before and after, the two measurements of `pnpm check:size-budget`
  ("verify output" and "verify page, gzip") against their limits
  (`tools/size-budget.ts` is the source). Measured on 2026-12-04: 201192 and
  64141 bytes before, 206976 and 65874 after, over the limits of the time
  (204800 and 64512); the human raised them that day to 208896 and 66560 (D-3).
  A raise is a recorded decision, never made to go green.

### The texts (V-35)

- **V-35.** Every string is the page's own catalogue's, unchanged, apart from
  these, which are new and reviewed with this section:
  - the header: "SuperEngine verifier" and "open source";
  - the footer line of V-27;
  - one catalogue entry for the badge's text alternative, "Does not apply".

  The design's sample reasons (for example "This provider does not serve slot
  312 446 901.") and its sample values (digit grouping included) are not the
  page's: each check gives its own reason and its own values.

## Design versus the code

The state-by-state texts of the design agree with the catalogue. These are the
places where the design and the page differ, and what this section follows.

| Place                                   | Design                                                                             | The page today                                                           | This section follows                        |
| --------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------- |
| Colors and mismatch                     | tokens of V-25; mismatch amber                                                     | white and `#121212` pages, a blue accent, mismatch red                   | the design                                  |
| Icons                                   | text glyphs, and one SVG chevron                                                   | inline SVG paths in `dom.ts`                                             | the design (V-34)                           |
| Header                                  | "SuperEngine verifier", "open source · How it works"                               | none                                                                     | the design without "How it works" (decided) |
| Footer                                  | "This page recomputes in your browser and asks no one, ..."                        | none                                                                     | "recomputes what it can" (decided, V-27)    |
| The checks                              | rows that open; passing ones closed                                                | every comparison always shown                                            | the design (V-30)                           |
| A check's title                         | chip, title, badge                                                                 | one heading "9. Wallet link: matches"                                    | the design, the heading's text kept (V-30)  |
| Titles of checks 10 and 11              | "The signed actions", "The signed start"                                           | "Signed actions", "Signed start" (V-24 says "Signed start")              | the code (OQ-L11)                           |
| Badge label of "does not apply"         | "Does not apply"                                                                   | "Not checked" (the glyph is shared)                                      | the design (V-31)                           |
| A running check                         | a "checking" badge, rows ticking 1 to 9                                            | V-5 shows no check rows                                                  | the code (OQ-L11)                           |
| Copy                                    | a 24 px secondary button beside the value; also on the round id                    | 44 px button; hashes and addresses only                                  | the design (V-26, OQ-L9)                    |
| Buttons                                 | primary (Verify), secondary (retry)                                                | one filled style                                                         | the design                                  |
| The field's focus                       | 2 px inset ring (gallery); 3 px ring with 2 px offset (build notes)                | 3 px, 2 px offset                                                        | the 3 px ring (V-26)                        |
| The hint beside an error                | the error replaces the hint                                                        | both, both in `aria-describedby`                                         | the code (OQ-L8)                            |
| A placeholder; focus on load            | `01927c5e-…`; the field has the focus                                              | none; focus moves only after an action (V-14)                            | the code (OQ-L8)                            |
| The field error                         | `role="alert"` on the line                                                         | announced by the polite region (V-14)                                    | the code                                    |
| The verdict's alert                     | `role="alert"` on the card                                                         | one persistent alert region (V-14)                                       | the code (V-28)                             |
| The loading text                        | "Checking this round." shown under the heading                                     | announced, not shown                                                     | the code                                    |
| The payout's label                      | "Payout"                                                                           | "Payout (the game's full payout, not the credit)" (V-6)                  | the code                                    |
| A voided round's summary                | a "Reason: voided" row                                                             | no reason row; the heading says it (V-8)                                 | the code                                    |
| A round of another shape                | "Round: three steps, five options"                                                 | no shape row (V-6 names only one step, two options)                      | the code (OQ-L9)                            |
| A book round's payout                   | "1.940×" under "Payout (as the verify API reports it)"                             | the payout amount; the multiplier is in the "Drawn row's multiplier" row | the code (V-20)                             |
| A book round's checks                   | 1, 5, 6, 8, 11                                                                     | also 2 to 4 "does not apply", and 7 (V-19)                               | the code                                    |
| V-6's statement on the signed actions   | absent from the sample                                                             | shown for a config round (V-6)                                           | the code                                    |
| "Payout and status not recomputed" text | one sentence shorter                                                               | V-8's full text                                                          | the code                                    |
| Not found                               | the id inside the sentence                                                         | the sentence, then the id row                                            | the code                                    |
| Check 9's dates                         | "date · 1796236860 unix seconds" (the signing page's rule is "never unix seconds") | the date and "(N unix seconds)" (V-22)                                   | the code: seconds kept (OQ-L3)              |
| Check 9's body                          | a five-item panel with badges                                                      | the comparisons of V-22                                                  | out of scope (a later slice)                |
| The type stack                          | system faces                                                                       | `system-ui, sans-serif`                                                  | the Wrapper's W-57 stack (decided)          |
| "No img-src in the policy"              | stated for every page                                                              | the verify page's header policy allows `'self'` images and fonts         | the policy unchanged (V-34)                 |
| "Present in the DOM for search"         | collapsed detail is searchable                                                     | `hidden` content is not found by the browser's find                      | plain `hidden` and a print rule (OQ-L6)     |

## Check 9, the wallet link

Check 9's own display (the five-item panel of the design, the notice block, the
dates) is a later slice of #256 and is not specified here. This section styles
the row it sits in (V-30, V-31) and nothing inside its panel beyond V-30's
comparisons. Until that slice, check 9 shows what V-22 says, and its dates keep
the unix seconds beside them, in that slice too (OQ-L3).

## Test plan (VT-22)

Built on the existing rows; none weakened. The stylesheet test and the component
tests change with this section, in the same pull request, as the spec's rules
change (Copy's 24 px, the tokens, the glyphs).

- **Unit (the stylesheet, `tools/verify-page-styles.test.ts`):** the tokens of
  V-25 in both schemes; V-26's two face stacks (as `--ds-font` and `--ds-mono`)
  and no `@font-face`; `prefers-color-scheme: dark`, on screens only, and
  `prefers-reduced-motion: reduce`; the 3 px ring; no `px` outside the helper;
  every control at least 2.75 rem, Copy at least 1.5 rem, hairline-bordered,
  unwrapped, and in a two-column grid with its value; controls bordered with
  `muted`; the print rule; no `url(`, no `@import`.
- **Component (jsdom):** each state renders the verdict card, its glyph and
  label (V-28); the header, the footer, the `<main>` landmark; a passing check's
  panel is `hidden` and present, a mismatching one is open, with `aria-expanded`
  and `aria-controls` agreeing; a check without detail has no button; the
  badge's glyph has `role="img"` and its label, and its word is text; "not
  checked" and "does not apply" never carry the "matches" class; no `svg` but
  the disclosure chevron's, no `img`, `style` attribute, or `<style>` anywhere;
  the plain sentence opens every panel; a match with a check not run has the
  warning mark and names the check in its heading; the header's two texts with
  no link, and the footer's line word for word; the fingerprint is
  `aria-hidden`, built from classes, and its 16 heights follow the id's last 16
  digits at each boundary (3 and 4, 7 and 8, b and c); a reason is outside the
  panel; over reports the page's checks produce, whatever a check did not
  establish is outside every panel (the items not run of checks 9, 10, and 11,
  on a matching row too, and the caveats of checks 9 and 10), and a panel that
  holds such a line is found; the round id has its Copy control and the summary
  its "Kernel version" row, and no row OQ-L9 left out; a refused submit shows
  the hint and the error, and the field has no placeholder and no focus on load;
  the titles are the page's and no running badge exists.
- **E2E (VT-7 extended):** axe, with its color-contrast rule, in both schemes
  (`colorScheme` emulated) on every state VT-7 lists; keyboard toggling of a
  check; no horizontal scroll at 390 px, at 320 px, and at 640 by 360, on a
  matching, a mismatching, and a book round; under print media every panel is
  visible and, under a dark preference, the light tokens are used; a matching
  check 9, 10, or 11 shows what it did not establish while closed; VT-8's policy
  run shows no violation.
- **Release (VT-9):** the two size measurements, before and after, recorded.

## Hand-off

The implementer builds V-25 to V-35. The change touches `styles.css`,
`index.html`, `dom.ts` (the icons become glyphs), `render.ts`, `report-view.ts`,
`summary-view.ts`, `view-parts.ts`, `messages.ts`, and the tests above; it adds
no dependency and changes no check or verdict text; the only behavior it adds is
each check's disclosure toggle and the round id's Copy control. It updates, in
the same pull request, the knowledge this changes (`.ai/memories/testing.md`,
the architecture memory's view paragraph, this spec's status) and the verify
page's accessibility e2e files where a selector names an old class or heading
text.

## Decisions taken from the design

- **Both schemes, light by default** (design answer 1): a receipt that is
  printed, shared, and read in daylight; the Wrapper is dark because it frames a
  game.
- **Passing checks behind a disclosure, present in the DOM** (answer 2); failing
  ones open by themselves.
- **A text wordmark only, no logo file** (answer 3).
- **No delegation row on a round without one** (answer 4; V-22 already says so).
- **WCAG 2.2 AA, 44 px controls, 24 px for inline ones, a 3 px focus ring, no
  motion beyond the spinners and a button's press** (answer 14).

## Decisions on the design's open points

Decided by the human on 2026-12-04; none is open.

- **OQ-L1. No "How it works" link**: the header is the text wordmark alone,
  since no page exists to point at. Rejected: a link to documentation on another
  origin, and a new static page on the page's own origin.
- **OQ-L2. The footer** reads "This page recomputes what it can in your browser
  and asks no one, SuperEngine included, whether the round was fair." Rejected:
  the design's "This page recomputes in your browser ...", which would claim a
  recomputation for rounds the page does not recompute.
- **OQ-L3. Check 9's dates keep the unix seconds** beside them (V-22): the page
  shows the engine's integer as given, and a reader compares it with the raw
  evidence. The design's "never unix seconds" is the signing page's rule
  (SP-10).
- **OQ-L4. The fingerprint** follows the round id's last 16 hexadecimal digits
  (V-29). Rejected: one fixed ornament, and none.
- **OQ-L5. Controls are bordered with `muted`** (V-25). Rejected: the design's
  hairline (1.4:1) and a new token.
- **OQ-L6. Plain `hidden` and a print rule** that shows every panel (V-30); the
  browser's find skips closed rows. Rejected: `hidden="until-found"`, which
  needs a script to keep `aria-expanded` in step, and a printout without the
  compared values.
- **OQ-L7. Withdrawn.** The development indicator went with the chain read
  (V-12, D-1); the page has no environment value (V-17).
- **OQ-L8. The form behaves as today** (V-32): the hint stays beside the error,
  no placeholder, no focus on load. Rejected: the design's three.
- **OQ-L9. The summary takes the monospaced round id with Copy and the "Kernel
  version" row only** (V-29). Rejected: "Reason: voided", a shape row for other
  shapes, and "Payout" without the full-payout label.
- **OQ-L10. The UI face** is the Wrapper's W-57 stack, so the page looks like
  the Wrapper. Rejected: the design's system faces.
- **OQ-L11. The page's check titles stay, with no running badge** (V-30, V-31).
  Rejected: "The signed actions" and "The signed start", and per-check rows
  while loading (V-5).
