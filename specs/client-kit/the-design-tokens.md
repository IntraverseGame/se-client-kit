# The design tokens

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

The Wrapper, the verify page, and the signing page are three apps on three
origins that may not import each other (and no package holds CSS). They share
one look by contract, not by import:

- **One shared block.** Each app's stylesheet holds the same block of scale
  tokens, byte for byte, between the comments `/* ds:shared-tokens:start */` and
  `/* ds:shared-tokens:end */`, after the app's own `:root` blocks. The block is
  below. `tools/design-tokens.test.ts` fails when the three copies differ or
  when one is missing; a change edits all three together.
- **One palette.** Every colour token an app defines (`--se-*`, `--vp-*`,
  `--sp-*`, in either scheme) takes a value from the palette below, so the apps'
  colours are the same colours by name. The same test checks it. An app's
  semantic tokens (`--se-page`, `--vp-proof`, ...) stay its own: the apps' specs
  pin them and their contrast.
- **Rules use the scale.** A rule's font size, spacing (gap, padding, margin),
  and radius is a `--ds-*` token or a value built from one (`calc(...)`), not a
  raw length. An app-specific size (the bar's height, the stage's minimum, a
  focus ring's width, a glyph box) stays an app token or a literal with the
  reason beside it. `0`, `50%`, `auto`, and `em` lengths tied to the text are
  allowed.
- **Corners nest.** In the Wrapper's bar, a rounded part in the corner of a
  rounded surface (within 1.25rem of its edges) is as far from the surface's end
  as from its top or bottom, and the surface's radius is the part's radius plus
  that distance. A part lower than its neighbours therefore stands further in.
  One surface holds one ring: a part's own track or pill is not drawn again
  inside another.

## The shared block

```css
/* ds:shared-tokens:start */
:root {
  --ds-font: "Bahnschrift", "DIN Alternate", system-ui, sans-serif;
  --ds-mono: ui-monospace, "SF Mono", menlo, consolas, monospace;

  --ds-text-2xs: 0.6875rem;
  --ds-text-xs: 0.75rem;
  --ds-text-sm: 0.8125rem;
  --ds-text-md: 0.875rem;
  --ds-text-base: 0.9375rem;
  --ds-text-lg: 1rem;
  --ds-text-xl: 1.125rem;
  --ds-text-2xl: 1.25rem;
  --ds-text-3xl: 1.375rem;
  --ds-text-4xl: 1.625rem;

  --ds-space-0-5: 0.125rem;
  --ds-space-1: 0.25rem;
  --ds-space-1-5: 0.375rem;
  --ds-space-2: 0.5rem;
  --ds-space-2-5: 0.625rem;
  --ds-space-3: 0.75rem;
  --ds-space-3-5: 0.875rem;
  --ds-space-4: 1rem;
  --ds-space-5: 1.25rem;
  --ds-space-6: 1.5rem;
  --ds-space-7: 1.75rem;
  --ds-space-8: 2rem;

  --ds-radius-xs: 0.25rem;
  --ds-radius-sm: 0.375rem;
  --ds-radius-md: 0.5rem;
  --ds-radius-lg: 0.75rem;
  --ds-radius-xl: 0.875rem;
  --ds-radius-pill: 62.5rem;

  --ds-hairline: 0.0625rem;
  --ds-control-h: 2.75rem;
  --ds-control-h-sm: 2.25rem;
}
/* ds:shared-tokens:end */
```

The type scale includes 18 px (`--ds-text-xl`), 22 px (`--ds-text-3xl`), and 26
px (`--ds-text-4xl`). Two weights only, 400 and 700: DIN Alternate draws regular
and bold alone, so a weight between them would render bold on macOS and as
itself on Windows. The space scale is 2 px steps to 16 px, then 4 px steps to 32
px; a larger gap is a `calc()` of a step. `--ds-control-h` is the 44 px row of a
control; `--ds-control-h-sm` is a secondary control inside a popover or a panel
(still above W-47's 24 px).

## The palette

| Name        | Value     | Used for                                       |
| ----------- | --------- | ---------------------------------------------- |
| `ink-975`   | `#0c0f13` | the signing page's ground, the Wrapper's apron |
| `ink-950`   | `#101318` | the dark page, text on the action              |
| `ink-925`   | `#14181e` | light text, light controls                     |
| `ink-900`   | `#161a20` | the dark card                                  |
| `ink-875`   | `#1a1f26` | the Wrapper's popover                          |
| `ink-850`   | `#1c2128` | the bar, the signing page's raised surface     |
| `ink-825`   | `#222831` | the dark chip                                  |
| `ink-800`   | `#252c35` | the dark control                               |
| `ink-775`   | `#2b333d` | the dark control, hovered                      |
| `ink-750`   | `#2f3742` | the dark line, the busy action                 |
| `ink-600`   | `#4b5563` | light muted text                               |
| `ink-400`   | `#98a3b3` | dark muted text                                |
| `ink-300`   | `#b4bfcc` | muted text on the glass                        |
| `ink-200`   | `#d5dae1` | the light line, the action pressed             |
| `ink-100`   | `#eef1f4` | the light chip                                 |
| `ink-75`    | `#f3f5f7` | the light page                                 |
| `ink-50`    | `#f5f7fa` | dark text, the action (paper)                  |
| `white`     | `#ffffff` | the light card                                 |
| `mint-900`  | `#0f2a24` | the dark proof ground                          |
| `mint-700`  | `#0b6e55` | light proof text                               |
| `mint-400`  | `#57d9b3` | a checked proof, a win                         |
| `mint-300`  | `#7fe6c7` | dark proof text                                |
| `mint-50`   | `#e6f4ef` | the light proof ground                         |
| `amber-950` | `#2b2418` | the dark warning ground                        |
| `amber-800` | `#5a4320` | the dark warning line                          |
| `amber-700` | `#8a5a12` | light warning text                             |
| `amber-400` | `#f0b35b` | a problem, a loss                              |
| `amber-300` | `#e3b971` | the light warning line                         |
| `amber-200` | `#f5c77f` | dark warning text                              |
| `amber-50`  | `#fbf1e1` | the light warning ground                       |
| `red-300`   | `#ff968e` | a lost round                                   |

Translucent tokens (`rgb(r g b / a)` or `#rrggbbaa`: the Wrapper's glass, scrim,
shadows, and overlays) are not checked against the palette: the scrim is
`ink-950` at 0.72, and the glass, `rgb(22 26 33 / 0.45)`, stays as RFC-005
pinned it with its contrast.

## The elements

The three apps build the same elements to the same measures:

- **Button.** Primary (the accent or the strong colour, filled), secondary (the
  control colour, a hairline border), quiet (no border; a row in a menu).
  `--ds-radius-md`; `--ds-control-h` high, `--ds-control-h-sm` inside a popover
  or a panel; `--ds-text-md` or larger.
- **Copy control.** A secondary button at `--ds-control-h-sm` or smaller with
  its word ("Copy"); after a click its word says what happened ("Copied", "Not
  copied") and the result is announced. Never underlined, never wrapped onto the
  value's last line: it sits beside the value or under it.
- **Link.** Underlined in running text; a link that opens a new tab ends in the
  `↗` arrow (or the Wrapper's external glyph) and says so to assistive
  technology.
- **Badge.** `--ds-radius-pill`, `--ds-text-xs`, a glyph and a word, the state's
  colour on its ground.
- **Card and panel.** `--ds-radius-xl` (a card) or `--ds-radius-lg` (a panel or
  a popover), a hairline border in the line colour.
- **Field.** `--ds-control-h` high, `--ds-radius-md`, a hairline border; the
  error is tied to it and in the warning colour.
- **Section label.** `--ds-text-xs`, the muted colour, in sentence case, with no
  letter-spacing.
